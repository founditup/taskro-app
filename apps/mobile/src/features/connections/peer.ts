import type { RealtimeChannel } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase';
import { captureCallMedia, directRtcConfiguration, DIRECT_NETWORK_ERROR } from '../calls/directRtc';
import { answerConnectionCall, createConnectionCall, finishConnectionCall, pendingConnectionCalls, readConnectionCall, type ConnectionCall } from '../calls/connectionSignaling';

export type PeerCall = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active';
type CallKind = 'voice' | 'video';
type Wire = { from: string; session: string; to: string; kind: string; id: string; data: unknown };
type Callbacks = {
  status: (value: string) => void; ready: (value: boolean) => void; error: (value: string) => void;
  call: (state: PeerCall, kind: CallKind, id?: string) => void;
  streams: (local: MediaStream | null, remote: MediaStream | null) => void;
};

/** Supabase carries invitations and signaling; WebRTC carries direct media only. */
export class ConnectionPeer {
  private room: RealtimeChannel | undefined;
  private session = crypto.randomUUID();
  private joined = false;
  private record: ConnectionCall | null = null;
  private media: RTCPeerConnection | undefined;
  private local: MediaStream | null = null;
  private remote: MediaStream | null = null;
  private candidates: RTCIceCandidateInit[] = [];
  private state: PeerCall = 'idle';
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private disconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private poll: ReturnType<typeof setInterval> | undefined;
  private serial: Promise<void> = Promise.resolve();
  private offerBusy = false;
  private tickBusy = false;
  private starting = false;
  private startAttempt = 0;
  private disposed = false;
  private restarts = 0;
  private pendingOffer: RTCSessionDescriptionInit | undefined;
  private closed = new Set<string>();
  constructor(private connectionId: string, private me: string, private partner: string, private callbacks: Callbacks) {}

  async join() {
    const db = requireSupabase(), auth = await db.auth.getSession();
    if (auth.error || !auth.data.session) throw new Error('Sign in to make calls.');
    if (typeof RTCPeerConnection === 'undefined') throw new Error('This browser does not support WebRTC calls.');
    await db.realtime.setAuth(auth.data.session.access_token);
    if (this.disposed) return;
    this.room = db.channel(`connection-room:${this.connectionId}`, { config: { private: true, broadcast: { self: false, ack: true }, presence: { key: this.session } } });
    this.room.on('broadcast', { event: 'signal' }, ({ payload }) => {
      const wire = payload as Wire;
      if (!wire || wire.from !== this.partner || wire.to !== this.session) return;
      this.serial = this.serial.then(() => this.signal(wire)).catch(error => this.fail(error));
    }).on('presence', { event: 'sync' }, () => {
      if (this.disposed || !this.room) return;
      const online = Object.values(this.room.presenceState<{ user: string }>()).flat().some(peer => peer.user === this.partner);
      this.callbacks.status(online ? 'Online · available for calls' : 'Ready · ring them anywhere in the app');
    }).on('postgres_changes', { event: '*', schema: 'public', table: 'connection_calls', filter: `connection_id=eq.${this.connectionId}` }, () => { void this.tick(); })
      .subscribe(status => {
        if (this.disposed) return;
        this.joined = status === 'SUBSCRIBED'; this.callbacks.ready(this.joined);
        if (this.joined) { void this.room!.track({ user: this.me, session: this.session }); void this.tick(); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') this.callbacks.status('Call signaling interrupted · reconnecting');
      });
    this.poll = setInterval(() => { void this.tick(); }, 1500);
    await this.tick();
  }
  private fail(cause: unknown) { if (!this.disposed) this.callbacks.error(cause instanceof Error ? cause.message : 'The call could not continue.'); }
  private remoteSession() { return this.record?.caller_id === this.me ? this.record.answer_session : this.record?.caller_session; }
  private async send(kind: string, data: unknown) {
    const record = this.record, to = this.remoteSession();
    if (this.disposed || !this.room || !record || !to) return;
    const result = await this.room.send({ type: 'broadcast', event: 'signal', payload: { from: this.me, session: this.session, to, id: record.id, kind, data } });
    if (result !== 'ok') throw new Error('Call signaling was interrupted. Reconnecting…');
  }
  private setCall(state: PeerCall) {
    this.state = state; this.callbacks.call(state, this.record?.kind || 'voice', this.record?.id);
    if (state === 'active') { clearTimeout(this.timeout); clearTimeout(this.disconnectTimer); }
  }
  private armTimeout(network = false) {
    clearTimeout(this.timeout);
    if (this.state === 'active') return;
    this.timeout = setTimeout(() => { this.fail(new Error(network ? DIRECT_NETWORK_ERROR : 'No answer. The other person must have Taskro open to receive a call.')); this.stopCall(); }, network ? 30000 : 60000);
  }
  private async tick() {
    if (this.disposed || this.tickBusy) return;
    this.tickBusy = true;
    try {
      if (!this.record) {
        if (this.starting) return;
        const incoming = (await pendingConnectionCalls(this.me, this.connectionId)).find(call => !this.closed.has(call.id));
        if (this.disposed || this.record || !incoming || incoming.caller_id !== this.partner) return;
        this.record = incoming; this.setCall('incoming'); this.armTimeout();
      } else {
        const id = this.record.id, next = await readConnectionCall(id);
        if (this.disposed || this.record?.id !== id) return;
        if (!next || ['ended', 'declined'].includes(next.status)) {
          if (next?.status === 'declined') this.fail(new Error('The call was declined.'));
          this.stopCall(false); return;
        }
        if (next.status === 'ringing' && Date.parse(next.created_at) < Date.now() - 60000) { this.stopCall(); return; }
        if (next.status === 'active' && next.caller_id !== this.me && next.answer_session !== this.session) { this.stopCall(false); return; }
        this.record = next;
        if (next.status === 'active' && next.caller_id === this.me && this.local) {
          if (!this.media) await this.offer();
          else if (this.media.signalingState === 'have-local-offer' && this.pendingOffer) await this.send('offer', this.pendingOffer);
        }
      }
    } catch (cause) { this.fail(cause); }
    finally { this.tickBusy = false; }
  }
  private createMedia() {
    const peer = new RTCPeerConnection(directRtcConfiguration());
    this.media = peer;
    this.local?.getTracks().forEach(track => peer.addTrack(track, this.local!));
    peer.onicecandidate = event => { if (this.media === peer && event.candidate) void this.send('candidate', event.candidate.toJSON()).catch(error => this.fail(error)); };
    peer.ontrack = event => {
      if (this.media !== peer) return;
      if (event.streams[0]) this.remote = event.streams[0];
      else { this.remote ??= new MediaStream(); if (!this.remote.getTracks().some(track => track.id === event.track.id)) this.remote.addTrack(event.track); }
      this.callbacks.streams(this.local, this.remote);
    };
    peer.onconnectionstatechange = () => {
      if (this.disposed || this.media !== peer) return;
      if (peer.connectionState === 'connected') this.setCall('active');
      else if (peer.connectionState === 'failed') void this.restart();
      else if (peer.connectionState === 'disconnected') {
        this.setCall('connecting'); clearTimeout(this.disconnectTimer);
        this.disconnectTimer = setTimeout(() => { if (this.media === peer && peer.connectionState === 'disconnected') void this.restart(); }, 8000);
      }
    };
    return peer;
  }
  private async restart() {
    if (!this.record || !this.media || this.disposed) return;
    if (this.restarts > 0 && this.state === 'connecting') return;
    if (this.restarts++ >= 1) { this.fail(new Error(DIRECT_NETWORK_ERROR)); this.stopCall(); return; }
    this.setCall('connecting'); this.armTimeout(true);
    try { if (this.record.caller_id === this.me) await this.offer(true); else await this.send('restart', null); }
    catch (cause) { this.fail(cause); this.stopCall(); }
  }
  private async offer(restart = false) {
    if (this.offerBusy || !this.record || !this.local || this.disposed) return;
    this.offerBusy = true;
    const id = this.record.id;
    try {
      const peer = this.media || this.createMedia();
      if (peer.signalingState !== 'stable') return;
      this.setCall('connecting'); this.armTimeout(true);
      await peer.setLocalDescription(await peer.createOffer({ iceRestart: restart }));
      if (this.disposed || this.record?.id !== id || this.media !== peer) return;
      this.pendingOffer = peer.localDescription?.toJSON(); await this.send('offer', this.pendingOffer);
    } finally { this.offerBusy = false; }
  }
  private async description(peer: RTCPeerConnection, value: unknown, type: 'offer' | 'answer') {
    const data = value as RTCSessionDescriptionInit;
    if (!data || data.type !== type || typeof data.sdp !== 'string' || data.sdp.length > 100000) throw new Error('Invalid WebRTC description.');
    await peer.setRemoteDescription(data);
    for (const candidate of this.candidates.splice(0)) {
      if (!candidate.usernameFragment || data.sdp.includes(`a=ice-ufrag:${candidate.usernameFragment}`)) await peer.addIceCandidate(candidate);
    }
  }
  private async signal(wire: Wire) {
    if (this.disposed || !this.record || wire.id !== this.record.id) return;
    if (wire.session !== this.remoteSession()) {
      const next = await readConnectionCall(this.record.id);
      if (!next || next.status !== 'active') return;
      this.record = next;
      if (wire.session !== this.remoteSession()) return;
    }
    if (wire.kind === 'hangup') { this.stopCall(false); return; }
    if (wire.kind === 'candidate') {
      const candidate = wire.data as RTCIceCandidateInit;
      if (!candidate || typeof candidate.candidate !== 'string' || candidate.candidate.length > 4000) return;
      if (this.media?.remoteDescription && (!candidate.usernameFragment || this.media.remoteDescription.sdp.includes(`a=ice-ufrag:${candidate.usernameFragment}`))) await this.media.addIceCandidate(candidate);
      else if (this.candidates.length < 256) this.candidates.push(candidate);
    } else if (wire.kind === 'offer' && this.record.caller_id !== this.me && this.local && ['connecting', 'active'].includes(this.state)) {
      const peer = this.media || this.createMedia();
      if (peer.remoteDescription?.sdp === (wire.data as RTCSessionDescriptionInit)?.sdp && peer.localDescription?.type === 'answer') { await this.send('answer', peer.localDescription.toJSON()); return; }
      await this.description(peer, wire.data, 'offer');
      await peer.setLocalDescription(await peer.createAnswer()); await this.send('answer', peer.localDescription?.toJSON());
    } else if (wire.kind === 'answer' && this.record.caller_id === this.me && this.media?.signalingState === 'have-local-offer') {
      await this.description(this.media, wire.data, 'answer'); this.pendingOffer = undefined;
      if (this.media.connectionState === 'connected') this.setCall('active');
    } else if (wire.kind === 'restart' && this.record.caller_id === this.me) await this.restart();
  }
  private async capture() {
    const id = this.record?.id, stream = await captureCallMedia(this.record?.kind === 'video');
    if (this.disposed || !id || this.record?.id !== id) { stream.getTracks().forEach(track => track.stop()); throw new Error('The call ended before media access was granted.'); }
    this.local = stream; this.callbacks.streams(stream, null);
  }
  async startCall(kind: CallKind) {
    if (this.record || this.starting) throw new Error('A call is already in progress.');
    if (!this.joined) throw new Error('Call signaling is reconnecting. Try again in a moment.');
    this.starting = true;
    const attempt = ++this.startAttempt;
    let startedId: string | undefined;
    try {
      const created = await createConnectionCall(this.connectionId, kind, this.session);
      startedId = created.id;
      if (this.disposed) { await finishConnectionCall(created.id); return; }
      this.record = created; this.restarts = 0; this.setCall('outgoing'); this.armTimeout();
      await this.capture(); await this.tick();
    } catch (cause) { if (startedId && this.record?.id === startedId) this.stopCall(); throw cause; }
    finally { if (this.startAttempt === attempt) this.starting = false; }
  }
  async answerCall() {
    if (!this.record || this.state !== 'incoming') return;
    const answeringId = this.record.id;
    this.setCall('connecting');
    try {
      await this.capture();
      if (!this.record) return;
      await answerConnectionCall(this.record.id, this.session);
      if (!this.record) return;
      this.record.answer_session = this.session; this.record.status = 'active'; this.armTimeout(true);
    } catch (cause) { if (this.record?.id === answeringId) this.stopCall(); throw cause; }
  }
  stopCall(notify = true) {
    this.starting = false;
    this.startAttempt++;
    const record = this.record;
    if (record) {
      this.closed.add(record.id); if (this.closed.size > 32) this.closed.delete(this.closed.values().next().value!);
      if (notify) { void this.send('hangup', null).catch(() => {}); void finishConnectionCall(record.id).catch(cause => this.fail(cause)); }
    }
    this.record = null; clearTimeout(this.timeout); clearTimeout(this.disconnectTimer);
    if (this.media) { this.media.onconnectionstatechange = null; this.media.ontrack = null; this.media.onicecandidate = null; this.media.close(); }
    this.media = undefined; this.candidates = []; this.pendingOffer = undefined;
    this.local?.getTracks().forEach(track => track.stop()); this.local = null; this.remote = null;
    this.callbacks.streams(null, null); this.setCall('idle');
  }
  mute(muted: boolean) { this.local?.getAudioTracks().forEach(track => { track.enabled = !muted; }); }
  camera(enabled: boolean) { this.local?.getVideoTracks().forEach(track => { track.enabled = enabled; }); }
  dispose() {
    this.stopCall(); this.disposed = true; this.joined = false; clearInterval(this.poll); this.callbacks.ready(false);
    if (this.room) void requireSupabase().removeChannel(this.room);
  }
}
