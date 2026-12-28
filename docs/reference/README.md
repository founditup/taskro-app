# Maintaining the live documentation

The admin app serves the public portal at `/docs`, HTTP reference at `/docs/api`, and Supabase RPC reference at `/docs/rpc`. These pages publish contracts and curated guides, never operational records or credentials. API authorization continues to be enforced by the services themselves. Request execution is disabled in the reference UI.

- Edit product guides in `apps/admin/lib/documentation/guides.ts` and keep the corresponding `docs/handbook/*.md` files identical. The admin tests check parity.
- Update `apps/admin/lib/documentation/openapi-http.ts` when changing an explicit Next.js API handler. The coverage test detects undocumented handlers.
- Run `node scripts/generate-rpc-reference.mjs` after changing migrations or application RPC calls. Run with `--check` to detect drift and `--self-test` to verify the migration parser. The output documents inferred source contracts, not proof that every migration has been applied to a particular database.
- Run `npm test -w taskro-admin` and `npm run build -w taskro-admin` before publishing. The build copies the pinned Scalar browser bundle and its license into `public/docs-assets` using `scripts/prepare-scalar-assets.mjs`.

The reference uses local assets, a request nonce and Content Security Policy, with no Scalar proxy, telemetry, persisted authorization, or external font dependency. Both OpenAPI documents are available as JSON, each guide has a `/raw` Markdown export, and `/llms.txt` lists the public documentation entry points.

After deploying, check both reference pages render, downloads return valid documents, the eight guides open on mobile and desktop, and the admin and app support links reach the portal. A successful documentation deployment does not replace product acceptance testing, live migration verification, or native-device release testing.

## Detailed endpoint handbook

The GitHub handbook in `docs/api` adds handwritten HTTP/managed-service guides and generated per-RPC pages. Run `npm run docs:generate` to refresh both the migration-derived spec and endpoint guides. `npm run docs:check` checks relative file links and both generators for drift. The per-RPC generator verifies synthetic request examples against required-key/type/enum constraints; it does not execute business operations.

Keep the handwritten workflow, error, and result-interpretation guides in sync with actual callers. Detailed Markdown changes in GitHub do not automatically publish a new live portal deployment.

The managed-service reference sheets live in `docs/api/resources`. They are generated last by `npm run docs:generate`, after the operational catalog. Their source-extraction tests are included in `npm run docs:check`. Operational investigation procedures are maintained separately in `docs/playbooks`; they are not generated or presented as completed live tests.
