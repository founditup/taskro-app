import { randomBytes } from 'node:crypto';
import { ApiReference } from '@scalar/nextjs-api-reference';

/** Public contracts only: no tokens, live user data, proxy, or request execution. */
export function referenceResponse(url: string, title: string) {
 const nonce = randomBytes(18).toString('base64');
 return ApiReference({
  url, pageTitle:title, theme:'default', layout:'modern',
  cdn:'/docs-assets/scalar-1.89.0.js', bundle:false, nonce,
  hideClientButton:true, hideTestRequestButton:true, persistAuth:false,
  telemetry:false, proxyUrl:'', withDefaultFonts:false, favicon:'/favicon.ico',
  showDeveloperTools:'never', agent:{disabled:true},
  customCss:`:root{--scalar-font:Arial,Helvetica,sans-serif;--scalar-font-code:ui-monospace,SFMono-Regular,monospace}.light-mode{--scalar-color-accent:#306d38;--scalar-background-accent:#edf4e8;--scalar-background-1:#fbfcf9;--scalar-border-color:#dfe6dc} .dark-mode{--scalar-color-accent:#cbff00} .section-header{letter-spacing:-.6px}`,
 }, {headers:{
  'Content-Security-Policy':`default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'same-origin',
 }})();
}
