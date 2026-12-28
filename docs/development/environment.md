# Environment and provider configuration

Environment templates intentionally contain placeholders. Inventory the variables actually read by the affected module before configuring a deployment; older provider variables may remain for legacy implementations.

| Configuration | Consumer | Exposure |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Both Expo applications | Public client configuration; RLS still required |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Admin browser session | Public client configuration |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Current app map renderer | Public browser credential, restrict at provider |
| `GOOGLE_MAPS_SERVER_API_KEY` | Admin Places/Geocoding route | Server only |
| Firebase public app configuration | Optional web sign-in | Public identifiers; not an administrative credential |
| Firebase administrative configuration | Server identity verification | Server only |
| Email provider key and internal worker secret | Protected email delivery route | Server only |

The complete Firebase configuration contract is described in the [integration guide](../../apps/mobile/src/features/firebase/INTEGRATION.md). For maps, use [Google setup](../../apps/mobile/src/features/maps/GOOGLE_SETUP.md). Inspect the [email route](../../apps/admin/app/api/internal/task-emails/route.ts) for its exact current variable names instead of copying guessed names.

Expo public variables and Next.js `NEXT_PUBLIC_` values can appear in browser bundles. Never put a database password, service-role key, private signing key, or email provider secret behind those prefixes. A publishable key is not an authorization boundary; table grants and RLS must enforce account access.

Configure each deployment target separately. Updating a local environment file does not change Vercel or a previously built native application. Rebuild when compile-time public values change. Keep test projects separate from production, and verify origin allowlists and redirect URLs for every audience.
