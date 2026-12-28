# Testing strategy

Match evidence to the layer that changed. A successful TypeScript check does not validate row-level security, provider billing/configuration, or delivery to a second account.

| Layer | Useful check | What it does not establish |
| --- | --- | --- |
| Shared TypeScript | `npm run typecheck` | Provider availability or policy correctness |
| Admin unit tests | `npm test -w taskro-admin` | Live admin membership and production data access |
| Map utilities/components | `npm test -w @taskro/maps` | Google API restrictions or native WebView permissions |
| Documentation | `npm run docs:check` | Correctness of every narrative claim |
| Admin bundle | `npm run build -w taskro-admin` | Successful deployment environment configuration |
| Expo exports | Both `build:web` workspace commands | Android/iOS device acceptance |
| Database fixtures | Inspected SQL fixtures in a disposable project | Live migration parity or operational settlement |

Root scripts use `--if-present`; missing workspace scripts are skipped. Some feature tests are colocated outside workspace test globs, including customer/Firebase/completion files. Run the relevant `node --test <file>` explicitly when changing those features.

For workflow acceptance, use distinct customer, worker, and admin identities. Check authorized success, unrelated-account denial, stale-version recovery, and reload after reconnect. Do not satisfy live integration checks by entering a demo route. The [acceptance matrix](../operations/acceptance-matrix.md) defines representative scenarios; record actual outcomes and environment rather than marking every feature complete from a build alone.
