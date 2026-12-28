import { referenceResponse } from '@/lib/documentation/reference';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(){return referenceResponse('/docs/rpc.openapi.json','Taskro Supabase RPC reference');}
