import Link from 'next/link';
import type { Metadata } from 'next';
import styles from './docs.module.css';
export const metadata: Metadata = { title: {default:'Taskro documentation',template:'%s · Taskro Docs'},description:'Product guides and API reference for Get Help, TaskHero and Taskro operations.' };
export default function DocsLayout({children}:{children:React.ReactNode}) {
 return <div className={styles.site}>
  <a className={styles.skip} href="#docs-content">Skip to documentation</a>
  <header className={styles.header}><Link href="/docs" className={styles.brand}>taskro<span>.</span><small>DOCUMENTATION</small></Link>
   <nav className={styles.nav} aria-label="Documentation navigation"><Link href="/docs">Guides</Link><a href="/docs/api">HTTP API</a><a href="/docs/rpc">Database API</a><Link className={styles.appLink} href="/">Admin workspace ↗</Link></nav>
  </header>
  <main id="docs-content" className={styles.main}>{children}</main>
  <footer className={styles.footer}><span>Taskro · Get Help, TaskHero & operations</span><span>Implementation guides · OpenAPI 3.1 · Scalar reference</span></footer>
 </div>;
}
