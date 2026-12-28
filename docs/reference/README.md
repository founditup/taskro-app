# Maintaining the live documentation

The admin app serves the public portal at `/docs`, HTTP reference at `/docs/api`, and Supabase RPC reference at `/docs/rpc`. These pages publish contracts and curated guides, never operational records or credentials. API authorization continues to be enforced by the services themselves. Request execution is disabled in the reference UI.

- Edit product guides in `apps/admin/lib/documentation/guides.ts` and keep the corresponding `docs/handbook/*.md` files identical. The admin tests check parity.
- Update `apps/admin/lib/documentation/openapi-http.ts` when changing an explicit Next.js API handler. The coverage test detects undocumented handlers.
- Run `node scripts/generate-rpc-reference.mjs` after changing migrations or application RPC calls. Run with `--check` to detect drift and `--self-test` to verify the migration parser. The output documents inferred source contracts, not proof that every migration has been applied to a particular database.
- Run `npm test -w taskro-admin` and `npm run build -w taskro-admin` before publishing. The build copies the pinned Scalar browser bundle and its license into `public/docs-assets` using `scripts/prepare-scalar-assets.mjs`.

The reference uses local assets, a request nonce and Content Security Policy, with no Scalar proxy, telemetry, persisted authorization, or external font dependency. Both OpenAPI documents are available as JSON, each guide has a `/raw` Markdown export, and `/llms.txt` lists the public documentation entry points.

After deploying, check both reference pages render, downloads return valid documents, the eight guides open on mobile and desktop, and the admin and app support links reach the portal. A successful documentation deployment does not replace product acceptance testing, live migration verification, or native-device release testing.
