import { httpSpec } from '@/lib/documentation/openapi-http';
export function GET(){return Response.json(httpSpec,{headers:{'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*'}});}
