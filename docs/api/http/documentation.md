# Public documentation delivery endpoints

These endpoints deliver static contracts or reference HTML, not marketplace commands. They do not require an account or expose operational records. The source registry includes eight guide slugs: `customer`, `taskhero`, `admin`, `architecture`, `authentication`, `payments`, `maps-and-communication`, and `releases-testing`.

| Explicit operation | Response | Headers / behavior |
| --- | --- | --- |
| `GET /docs/openapi.json` | JSON OpenAPI 3.1 HTTP contract | Public max-age 300, nosniff, CORS `*` |
| `GET /docs/rpc.openapi.json` | JSON OpenAPI 3.1 RPC contract | Same cache/security headers |
| `GET /docs/api` | Scalar HTTP reference HTML | No-store, per-request nonce and restrictive CSP |
| `GET /docs/rpc` | Scalar RPC reference HTML | Same reference policy |
| `GET /docs/{slug}/raw` | `text/markdown; charset=utf-8` | Known guide body, nosniff; unknown guide returns 404 |
| `GET /llms.txt` | `text/plain; charset=utf-8` | Links to raw guides and both contracts, nosniff |

The `/docs` index and `/docs/{slug}` reader are pages, not additional API handlers. Framework-generated HEAD/OPTIONS behavior is not counted as an explicit route operation. Unknown dynamic slugs can receive a framework-level 404; do not depend on a universal JSON error envelope for documentation responses.

```sh
curl 'https://taskro-admin.vercel.app/docs/openapi.json'
curl 'https://taskro-admin.vercel.app/docs/rpc.openapi.json'
curl 'https://taskro-admin.vercel.app/docs/customer/raw'
curl 'https://taskro-admin.vercel.app/llms.txt'
```

Scalar uses a locally prepared pinned bundle, no persisted authorization, no external proxy/telemetry, no AI controls, and hidden request-execution controls. Public contract availability does not grant access to protected endpoints. Keep downloads separated from live customer data and do not add credentials or real media URLs to examples.

Source directory: [documentation routes](../../../apps/admin/app/docs). Reference response policy: [reference.ts](../../../apps/admin/lib/documentation/reference.ts).
