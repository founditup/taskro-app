import { guides } from '@/lib/documentation/guides';
export const dynamicParams=false;
export function generateStaticParams(){return guides.map(g=>({slug:g.slug}));}
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){const {slug}=await params;const guide=guides.find(g=>g.slug===slug);if(!guide)return new Response('Guide not found',{status:404});return new Response(guide.body,{headers:{'Content-Type':'text/markdown; charset=utf-8','X-Content-Type-Options':'nosniff'}});}
