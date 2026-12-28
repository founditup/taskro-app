import { referenceResponse } from '@/lib/documentation/reference';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(){return referenceResponse('/docs/openapi.json','Taskro HTTP API reference');}
