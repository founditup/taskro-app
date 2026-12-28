import rpcSpec from '@/lib/documentation/openapi-rpc.json';
export function GET(){return Response.json(rpcSpec,{headers:{'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*'}});}
