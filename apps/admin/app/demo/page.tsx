'use client';
import { useEffect, useRef, useState } from 'react';
export default function DemoReviewPage() {
  const [session, setSession] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const origin = (process.env.NEXT_PUBLIC_TASKRO_DEMO_URL || 'https://taskroapp-eta.vercel.app').replace(/\/+$/, '');
  const worker = 'https://taskro-taskheroes.vercel.app';
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let remembered = '';
    try { remembered = localStorage.getItem('taskro-admin-demo-session') || ''; } catch {}
    const value = new URLSearchParams(window.location.search).get('session') || remembered;
    if (value && /^[0-9a-f-]{36}$/i.test(value)) setSession(value);
    setLoaded(true);
    const receive = (event: MessageEvent) => {
      if (event.origin !== new URL(origin).origin || event.source !== frame.current?.contentWindow || event.data?.channel !== 'taskro-demo-session' || !/^[0-9a-f-]{36}$/i.test(event.data.session)) return;
      setSession(event.data.session);
      try { localStorage.setItem('taskro-admin-demo-session', event.data.session); } catch {}
      const url = new URL(window.location.href);
      url.searchParams.set('session', event.data.session);
      window.history.replaceState(window.history.state, '', url);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [origin]);
  const query = session ? `?session=${session}` : '';
  return <main style={{minHeight:'100dvh',background:'#f3f6f0',padding:16}}>
    <nav style={{display:'flex',flexWrap:'wrap',gap:16,padding:16,color:'#276b39'}} aria-label="Demo applications">
      <strong>Taskro Control · Demo</strong>
      {session && <><a href={`${origin}/demo/get-help${query}`} target="_blank" rel="noreferrer">Open Get Help demo ↗</a>
      <a href={`${worker}/demo/taskhero${query}`} target="_blank" rel="noreferrer">Open TaskHero demo ↗</a></>}
      <a href="/">Admin sign in</a>
    </nav>
    {loaded && <iframe ref={frame} title="Shared demo task approval" src={`${origin}/demo/admin${query}`} style={{display:'block',width:'100%',height:'calc(100dvh - 110px)',minHeight:600,border:0,borderRadius:20,background:'white'}}/>}
  </main>;
}
