import Link from 'next/link';
import { ArrowRight, BookOpen, Braces } from 'lucide-react';
import { guides } from '@/lib/documentation/guides';
import styles from './docs.module.css';
export default function DocumentationHome(){return <>
 <section className={styles.hero}><p className={styles.eyebrow}>One marketplace. Three workspaces.</p><h1>Everything you need<br/>to work with Taskro.</h1><p className={styles.lead}>Understand the booking journey, run daily operations, and build against the interfaces used by Get Help and TaskHero.</p><div className={styles.actions}><a className={styles.primary} href="/docs/api">Explore the HTTP API <ArrowRight size={16} aria-hidden/></a><a className={styles.secondary} href="/docs/rpc">Browse Supabase RPCs <Braces size={16} aria-hidden/></a></div></section>
 <h2 className={styles.sectionTitle}>Start with your workspace</h2><div className={styles.grid}>{guides.map(guide=><Link key={guide.slug} href={`/docs/${guide.slug}`} className={styles.card}><span className={styles.tag}>{String(guide.audience)}</span><BookOpen size={22} color="#306d38" aria-hidden/><h3>{guide.title}</h3><p>{guide.summary}</p><span className={styles.cardLink}>Read guide →</span></Link>)}</div>
 <h2 className={styles.sectionTitle}>API references</h2><div className={styles.refGrid}>
 <a className={styles.card} href="/docs/api"><span className={styles.tag}>Next.js · HTTP</span><h3>Platform endpoints</h3><p>Google address search, Firebase identity exchange and the authenticated email-delivery worker. Request shapes, responses and access requirements.</p><span className={styles.cardLink}>Open Scalar reference →</span></a>
 <a className={styles.card} href="/docs/rpc"><span className={styles.tag}>Supabase · PostgreSQL</span><h3>Database commands</h3><p>Source-derived RPC signatures for bookings, approval, pricing, payments, TaskHero work and account operations. Includes role boundaries and source references.</p><span className={styles.cardLink}>Open Scalar reference →</span></a></div>
 <aside className={styles.notice}><strong>These are the application’s existing interfaces.</strong> Product guides describe the implemented workflow and its limits. The API references are read-only; use a separate test project and your own authorised credentials for integration testing. No credentials or customer records are included.</aside>
 <div className={styles.bottomLinks}><a href="/docs/openapi.json">Download HTTP OpenAPI JSON ↓</a><a href="/docs/rpc.openapi.json">Download RPC OpenAPI JSON ↓</a><a href="/llms.txt">Machine-readable documentation index ↗</a></div>
 </>}
