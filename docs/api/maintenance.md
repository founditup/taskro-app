# API documentation maintenance

## Source of truth

HTTP contracts come from explicit Next.js handlers. Database commands come from ordered migrations and literal application call sites. Documentation pages are generated from those contracts where possible; application ownership/RLS, called helpers, external provider settings, and deployed migration state still require review.

## Update procedure

1. Change the handler/migration and its relevant tests.
2. Update HTTP OpenAPI when explicit handler parameters, responses, or methods change.
3. Run `node scripts/generate-rpc-reference.mjs` after migration or app RPC usage changes.
4. Run `node scripts/generate-api-guides.mjs` to refresh per-RPC guides and examples.
5. Run `node scripts/generate-operational-catalog.mjs` for the source-traced 120-operation catalog, run `node scripts/generate-resource-guides.mjs` for focused managed-service reference sheets, then run `npm run docs:check` and the admin documentation tests.
6. Review source links, observed grants/guards, shape-only examples, and unresolved returns. Do not replace unknowns with guessed fields.

The per-RPC generator supports `--check` to verify deterministic output without writes. It detects missing or extra generated endpoint pages as well as changed contents. Maintain handwritten HTTP, authentication, retry, and workflow guides separately when behavior changes.

## Compatibility

Changing an argument name, dropping a default, changing an overload, returning different data, or tightening workflow prerequisites can break clients even without a URL change. Document affected app audiences and migration ordering. SQL volatility (`stable`/`volatile`/`immutable`) is not a semantic-versioning or compatibility promise.

The public Scalar reference is read-only and separate from GitHub's Markdown handbook. Updating GitHub source does not automatically update a deployed reference unless its application is rebuilt and published. Report which destination was actually updated.

The operational catalog uses a TypeScript AST inventory for real table/Auth/Storage call sites and the current HTTP/RPC contracts. Its curated edition enforces 120 unique wire method/path templates and records additional discovered Storage operations separately. SDK-local helpers, repeat call sites, query variants and documentation-delivery routes do not count toward the target. New source changes require reviewing the selected edition, not padding it with fictional endpoints.

The resource-sheet generator preserves source expressions rather than inventing a required-field schema from arbitrary variables or object spreads. Keep handwritten resource context in the generator accurate, and run the input-extraction regression tests when query analysis changes. Regeneration checks sheet inventory as well as contents; a missing or stale page fails verification.
