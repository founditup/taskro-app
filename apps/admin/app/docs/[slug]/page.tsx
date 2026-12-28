import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { guides } from '@/lib/documentation/guides';
import styles from '../docs.module.css';
export const dynamicParams=false;
export function generateStaticParams(){return guides.map(guide=>({slug:guide.slug}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const guide=guides.find(item=>item.slug===slug);return {title:guide?.title||'Guide not found',description:guide?.summary};}
export default async function Guide({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const guide=guides.find(item=>item.slug===slug);if(!guide)notFound();return <div className={styles.reader}>
 <nav className={styles.sidebar} aria-label="Guides"><p className={styles.sideHeading}>Handbook</p>{guides.map(item=><Link href={`/docs/${item.slug}`} key={item.slug} aria-current={item.slug===slug?'page':undefined}>{item.title}</Link>)}<p className={styles.sideHeading}>Developer reference</p><a href="/docs/api">HTTP API ↗</a><a href="/docs/rpc">Supabase RPCs ↗</a></nav>
 <article className={styles.article}><div className={styles.breadcrumbs}><Link href="/docs">Documentation</Link> / {guide.title}</div><p className={styles.eyebrow}>{String(guide.audience)}</p><h1>{guide.title}</h1><p className={styles.lead}>{guide.summary}</p><div className={styles.prose}><ReactMarkdown remarkPlugins={[remarkGfm]}>{guide.body.replace(/^# [^\n]+\n/,'')}</ReactMarkdown></div><div className={styles.bottomLinks}><Link href="/docs">← All guides</Link><a href="/docs/api">HTTP reference →</a><a href="/docs/rpc">Database reference →</a></div></article>
 </div>}
