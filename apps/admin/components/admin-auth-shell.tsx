import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, BriefcaseBusiness, LockKeyhole, ShieldCheck, UsersRound, Zap } from 'lucide-react';

/** Presentation only: membership and session checks remain in AdminDashboard. */
export function AdminAuthShell({ children, view }: { children: ReactNode; view: 'login' | 'forgot' | 'recovery' }) {
  const [appOrigin, setAppOrigin] = useState(process.env.NEXT_PUBLIC_TASKRO_APP_URL || 'https://taskro-app.vercel.app');
  const workerOrigin = (process.env.NEXT_PUBLIC_TASKHERO_APP_URL?.trim() || "https://taskro-taskheroes.vercel.app").replace(/\/+$/, "");
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_TASKRO_APP_URL && ['localhost', '127.0.0.1'].includes(window.location.hostname)) setAppOrigin('http://localhost:8086');
  }, []);
  return <main className="control-auth">
    <section className="control-auth-story" aria-label="Taskro operations workspace">
<a className="control-auth-brand" href="/" aria-label="Taskro Control home"><span><Zap size={25}/></span><strong>taskro<span>.</span></strong><small>CONTROL</small></a>
      <div className="control-auth-story-copy"><span className="control-auth-eyebrow"><span/> TASKRO · ADMIN WORKSPACE</span><h1>Your people.<br/><em>Your workspace.</em></h1><p>A clear view of the work, the people and the details that matter.</p></div>
      <div className="control-auth-modules">{[{Icon:UsersRound,title:'People & profiles',detail:'Customers, TaskHeroes and your team'},{Icon:BriefcaseBusiness,title:'Bookings & operations',detail:'Tasks, assignments and daily activity'},{Icon:ShieldCheck,title:'Support & account care',detail:'Requests, reviews and follow-through'}].map(({Icon,title,detail})=><div key={title}><span><Icon size={20}/></span><div><strong>{title}</strong><p>{detail}</p></div><ArrowRight size={16}/></div>)}</div>
      <div className="control-auth-story-footer"><span>LOCAL PEOPLE. REAL POSSIBILITIES.</span><span>COIMBATORE, INDIA ↗</span></div>
    </section>
    <section className="control-auth-panel">
      <div className="control-auth-panel-top"><span><LockKeyhole size={14}/> ADMINISTRATOR ACCESS</span><a href="mailto:taskroofficial@gmail.com">Need access? <ArrowRight size={14}/></a></div>
      <div className="control-auth-form-area">
        <div className="control-auth-section-icon"><LayoutMark/></div>
        <p className="control-auth-eyebrow">TASKRO CONTROL CENTRE</p>
        <h2>{view === 'login' ? 'Welcome back.' : view === 'recovery' ? 'A fresh start.' : 'Let’s get you back in.'}</h2>
        <p className="control-auth-intro">{view === 'login' ? 'Sign in to manage your people, bookings and everyday operations.' : 'Recover access to your Taskro operations workspace.'}</p>
        <div className="control-auth-form">{children}</div>
        <div className="control-auth-security"><ShieldCheck size={17}/><p>Access is limited to authorised team members.<br/>Your account permissions apply across the workspace.</p></div>
        <div className="control-auth-apps">
          <p>LOOKING FOR THE TASKRO APP?</p>
          <div>
            <a href="/demo"><ShieldCheck size={19}/><span>Admin demo<small>Review shared sample tasks</small></span><ArrowRight size={16}/></a>
            <a href={`${appOrigin}/demo/get-help`}><UsersRound size={19}/><span>Get Help demo<small>No sign-in needed</small></span><ArrowRight size={16}/></a>
            <a href={`${workerOrigin}/demo/taskhero`}><BriefcaseBusiness size={19}/><span>TaskHero demo<small>No sign-in needed</small></span><ArrowRight size={16}/></a>
            <a href={`${workerOrigin}/taskhero`}><LockKeyhole size={19}/><span>TaskHero sign in</span><ArrowRight size={16}/></a>
          </div>
        </div>
      </div>
      <footer className="control-auth-footer"><span>© {new Date().getFullYear()} Taskro</span><span>Built for a little more peace of mind.</span></footer>
    </section>
  </main>;
}
function LayoutMark() { return <div className="control-auth-layout-mark"><i/><i/><i/></div>; }
