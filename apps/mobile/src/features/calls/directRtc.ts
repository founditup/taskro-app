import { requestNativeMedia } from '../connections/mediaAccess';

// Product requirement: direct WebRTC only; no TURN URLs or relay credentials.
export function directRtcConfiguration(): RTCConfiguration {
  return { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }], iceTransportPolicy: 'all', bundlePolicy: 'max-bundle' };
}
export async function captureCallMedia(video: boolean): Promise<MediaStream> {
  if (typeof window === 'undefined' || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Calls need HTTPS and an available microphone.');
  await requestNativeMedia(video);
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: video ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } : false }); }
  catch (cause) {
    if (cause instanceof DOMException && cause.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ audio: true, video });
    if (cause instanceof DOMException && cause.name === 'NotAllowedError') throw new Error('Allow microphone access, and camera access for video, in your app or browser settings.');
    throw cause;
  }
}
export const DIRECT_NETWORK_ERROR = 'A direct connection could not be established on this network. Try another Wi-Fi or mobile network. Media relays are disabled for this app.';
