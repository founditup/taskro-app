'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '../lib/supabase';

type SampleTask = { id: string; title: string; description: string; approval?: string; status: string; createdAt: number; points?: { label: string }[]; pricing?: {status:string;entries:unknown[]} };
type Room = {id:string;state:{tasks:SampleTask[];[key:string]:unknown};version:number;expires_at:string};
export function DemoRequests() {
  const [rooms,setRooms]=useState<Room[]>([]);
  const [queue,setQueue]=useState('all');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState('');
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true, refreshing=false;
    const load=async()=>{
      if(refreshing)return;
      refreshing=true;
      try {
        const result=await getSupabase().rpc('admin_demo_requests');
        if(result.error)throw result.error;
        if(active){setRooms(result.data||[]);setError('');}
      }catch(e){if(active)setError(e instanceof Error?e.message:'Could not load demo requests.');}
      finally{refreshing=false;if(active)setLoading(false);}
    };
    void load();const timer=setInterval(()=>void load(),5000);
    return()=>{active=false;clearInterval(timer);};
  },[]);
  async function approve(room:Room,task:SampleTask){
    if(busy)return;
    setBusy(task.id);setError('');
    try{
      const latest=await getSupabase().rpc('read_demo_room',{p_room_id:room.id});
      if(latest.error)throw latest.error;
      const current=latest.data as Room;
      const found=current.state.tasks.find(t=>t.id===task.id);
      if(!found||found.status!=='draft'||found.approval!=='pending')throw Error('This request has changed. Refresh and check its status.');
      const state={...current.state,tasks:current.state.tasks.map(t=>t.id===task.id?{...t,approval:'approved',status:'requested',...(t.pricing?{pricing:{...t.pricing,status:'accepted'}}:{})}:t)};
      const result=await getSupabase().rpc('update_demo_room',{p_room_id:room.id,p_expected_version:current.version,p_state:state});
      if(result.error)throw result.error;
      setRooms(previous=>previous.map(r=>r.id===room.id?{...r,...result.data}:r));
    }catch(e){setError(e instanceof Error?e.message:'Could not approve request.');}
    finally{setBusy('');}
  }
  const requests=rooms.flatMap(room=>room.state.tasks.map(task=>({room,task}))).filter(({task})=>queue==='all'||(queue==='pending'?task.approval==='pending'&&task.status==='draft':task.pricing?.status==='offered'||task.pricing?.status==='question')).sort((a,b)=>b.task.createdAt-a.task.createdAt);
  return <section className="rounded-2xl border border-slate-200 bg-white" aria-label="Get Help demo requests">
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
      <div><h2 className="font-semibold">Get Help demo requests</h2><p className="mt-1 text-sm text-slate-500">Shared sample bookings · available for 24 hours</p></div>
      <label className="text-sm">Demo task queue <select className="ml-2 rounded-lg border p-2" value={queue} onChange={e=>setQueue(e.target.value)}>
        <option value="pending">Needs admin approval</option><option value="customer">Awaiting customer</option><option value="all">All demo tasks</option>
      </select></label>
    </div>
    {error&&<p role="alert" className="p-5 text-red-700">{error}</p>}
    {loading?<p className="p-5 text-slate-500">Loading requests…</p>:requests.length?requests.map(({room,task})=><article key={room.id+task.id} className="space-y-3 border-t border-slate-100 p-5">
      <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">{task.title}</h3><span className="rounded-full bg-lime px-3 py-1 text-xs">Demo · {task.approval==='pending'?'Needs admin approval':task.status.replaceAll('_',' ')}</span></div>
      <p className="text-sm">{task.description}</p>
      {task.points?.map((point,index)=><p key={index} className="text-sm text-slate-500">{index===0?'Pickup':index===task.points!.length-1?'Drop-off':'Stop '+(index+1)} · {point.label}</p>)}
      <div className="flex flex-wrap gap-3">
        {task.approval==='pending'&&task.status==='draft'&&<button disabled={!!busy} onClick={()=>void approve(room,task)} className="rounded-xl bg-[#306D38] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy===task.id?'Approving…':'Approve and send to TaskHeroes'}</button>}
        <a className="rounded-xl border px-4 py-3 text-sm text-green-800" href={'https://taskroapp-eta.vercel.app/demo/get-help?session='+room.id} target="_blank" rel="noreferrer">Open customer demo</a>
        <a className="rounded-xl border px-4 py-3 text-sm text-green-800" href={'https://taskro-taskheroes.vercel.app/demo/taskhero?session='+room.id} target="_blank" rel="noreferrer">Open TaskHero demo</a>
      </div>
    </article>):<p className="p-5 text-sm text-slate-500">No sample requests in this queue. Choose All demo tasks to see approved requests.</p>}
  </section>;
}
