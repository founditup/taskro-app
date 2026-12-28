# Database development

The migration sequence under `supabase/migrations` is the source history for schema, grants, RLS, and RPC behavior. Read the latest definition of a function or policy; inspecting only the initial migration can produce an incorrect access model.

## Safe local workflow

Use a disposable local Supabase environment for schema and role fixtures. `supabase start` initializes local services; `supabase db reset` recreates local data by applying migrations. Reset is destructive: confirm the target is disposable before execution. `seed.sql` does not provision live accounts or create a functioning demo marketplace.

Create a new migration for a behavior change rather than rewriting already-applied history. Include ownership checks, expected-version handling where relevant, grants, security-definer search-path review, and transactionally consistent audit/events. Add tests for the permitted actor and at least one unrelated or unauthorized actor.

## SQL fixtures and contracts

Fixtures in `supabase/tests` are not all independent unit tests. Concurrency files require coordinated sessions: setup, contender/winner actions, and verification must follow their intended order. Running every SQL file sequentially does not establish race safety. Inspect rollback fixtures before execution and keep all such work out of shared production data.

After changing functions, run `node scripts/generate-rpc-reference.mjs` and then `--check`. The generated reference inventories source signatures and grants; it does not attest that a specific remote project has applied them. Verify deployed migration history separately before client rollout.
