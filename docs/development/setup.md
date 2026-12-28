# Local developer setup

## Prerequisites

Use Node.js 22.13 or newer and npm with workspace support. Install Android Studio/JDK and Android SDKs for local Android compilation, or Xcode and its required tools for iOS compilation. A web preview alone cannot validate native permissions, deep links, WebView behavior, or audio/video access.

Install the repository dependencies with `npm ci` from the root. Avoid separate ad hoc dependency trees inside each application: the root lockfile represents the shared workspace installation. Use `npm install` when intentionally changing dependencies and commit the resulting manifest and lockfile together.

## Configure and start

Copy each app's `.env.example` to `.env.local` in the same directory. Fill the values described in [environment configuration](environment.md), then start the required audience with `npm run dev:mobile` or `npm run dev:taskhero`. Start admin separately with `npm run dev:admin`. Use the URLs printed by the processes rather than assuming a fixed Expo port.

A live account requires configured Supabase Auth and an active profile of the correct audience. Administrative access additionally requires an active membership. Do not try to grant privileges through signup metadata. Explicit demo routes are useful for interface review but do not exercise live order dispatch.

## First contribution

Read the [repository map](repository-map.md), select the owning feature, and reproduce the behavior before editing. Run targeted tests and the affected type checks. Shared modules under the customer workspace can also affect TaskHero, so verify both applications. See [Contributing](../../CONTRIBUTING.md) for review expectations.
