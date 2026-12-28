/** Source-derived HTTP reference. Importing this module performs no requests. */
type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };
type HttpOperation = JsonObject & {
  operationId: string;
  summary: string;
  responses: { [status: string]: JsonObject };
  security: { [scheme: string]: string[] }[];
};
type HttpPath = {
  get?: HttpOperation;
  post?: HttpOperation;
  options?: HttpOperation;
};
export type HttpSpec = {
  openapi: '3.1.0';
  info: { title: string; version: string; description: string };
  servers: { url: string; description: string }[];
  tags: { name: string; description: string }[];
  security: { [scheme: string]: string[] }[];
  paths: { [path: string]: HttpPath };
  components: { securitySchemes: { [name: string]: JsonObject }; schemas: { [name: string]: JsonObject } };
  'x-reference-only': boolean;
  'x-source-inventory': JsonObject;
};

const errorResponse = (description: string): JsonObject => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const emailResponses = {
  '200': {
    description: 'Queue batch acknowledged. accepted counts provider acceptances, not inbox delivery; failed counts provider failures.',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/EmailBatch' } } },
  },
  '401': errorResponse('Unauthorized: missing, incorrect, or unconfigured cron shared secret.'),
  '503': errorResponse('Email delivery is not configured; or Email queue unavailable (claim or acknowledgement failed).'),
};

/** OpenAPI 3.1, JSON-compatible data for the portal's Scalar reference. No credentials or live examples. */
export const httpSpec: HttpSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Taskro HTTP route reference',
    version: '1.0.0',
    description: 'Read-only reference derived from apps/admin/app/**/route.ts. Describes source behavior, not verified deployment, authorization, payment settlement, email delivery, or production readiness. The reference must not execute requests or store credentials. Firebase session exchange and internal email GET/POST have side effects. Demo and payment workflows use pages and Supabase RPC/storage, not additional admin HTTP handlers in this tree.',
  },
  servers: [{ url: 'https://taskro-admin.vercel.app', description: 'Production admin origin recorded in source; deployment parity has not been checked.' }],
  tags: [
    { name: 'Authentication', description: 'Firebase-to-Supabase session exchange for customer and hero accounts; does not grant admin membership.' },
    { name: 'Maps', description: 'Public server-side Google places/geocoding proxy with origin checks; India scoped.' },
    { name: 'Internal', description: 'Privileged email queue worker. Both GET and POST send emails; reference only.' },
  ],
  security: [],
  'x-reference-only': true,
  'x-source-inventory': {
    routeFileCount: 3,
    explicitOperationCount: 5,
    pathCount: 3,
    files: [
      'apps/admin/app/api/firebase/session/route.ts',
      'apps/admin/app/api/places/route.ts',
      'apps/admin/app/api/internal/task-emails/route.ts',
    ],
    scope: 'All route.ts files under apps/admin/app; framework-generated HEAD/OPTIONS are not counted as explicit operations.',
    gaps: [
      'No demo or payment route.ts handlers exist under apps/admin/app in this checkout.',
      'Demo /demo is a page embedding the customer-hosted sample admin; expiry is not enforced by this page.',
      'Supabase Auth, PostgREST/RPC, storage, external demo routes, and provider APIs are separate surfaces.',
      'Framework-generated responses and unhandled runtime exceptions have no stable handler-defined JSON contract.',
      'No live endpoint, credential, deployment, or payment verification was performed.',
    ],
  },
  paths: {
    '/api/firebase/session': {
      post: {
        operationId: 'exchangeFirebaseSession',
        tags: ['Authentication'],
        summary: 'Exchange a verified Firebase identity for a Supabase session',
        description: 'Requires idToken in the JSON body and role customer or hero. Accepts Google sign-in with verified email or Indian phone sign-in; auth_time must be at most 600 seconds old and at most 60 seconds in the future. Optional Authorization: Bearer links to the current Supabase user and is checked only after identity lookup. A malformed/non-Bearer Authorization header is treated as absent. May create an account, bind identity, update profile phone/email, and issue tokens. Body fields other than idToken/role/name are ignored. Rejects content-length > 16000 or decoded request text length > 16000; content-type is not explicitly validated. No admin role is accepted.',
        'x-source-file': 'apps/admin/app/api/firebase/session/route.ts',
        'x-side-effects': true,
        security: [{}, { SupabaseBearer: [] }],
        parameters: [{
          name: 'Origin', in: 'header', required: false,
          description: 'Omission is accepted. Allows the six Taskro origins listed in the HTTP guide and http://localhost:<port> or http://127.0.0.1:<port>. Other origins return 403.',
          schema: { type: 'string' },
        }],
        requestBody: {
          required: true,
          description: 'JSON object. name is optional, but a new account needs a 2–120 character trimmed name from this field or verified Firebase profile.',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/FirebaseSessionRequest' } } },
        },
        responses: {
          '200': {
            description: 'Supabase access and refresh tokens for the matched active account. Cache-Control: no-store; Vary: Origin. Successful exchange does not confer admin permissions.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/FirebaseSession' } } },
          },
          '400': errorResponse('Invalid request (invalid JSON, null, array, or non-object); or Choose Get Help or TaskHero to continue (invalid role).'),
          '401': errorResponse('Firebase sign-in is required (idToken missing, wrong type, or outside 40–12000 characters); expired Supabase linking session; or caught sign-in/verification exception.'),
          '403': errorResponse('Origin not allowed; inactive, deleted, or unavailable Taskro account; or customer/hero role mismatch.'),
          '409': errorResponse('Identity/email/phone belongs to another account; existing account must be linked first; account creation, identity binding, phone update, or email connection conflict.'),
          '413': errorResponse('Request too large (declared content-length or decoded text length exceeds 16000).'),
          '422': errorResponse('Enter your full name to finish creating your account (new account name length outside 2–120).'),
          '503': errorResponse('Firebase sign-in disabled or server configuration missing; account lookup unavailable; or Supabase session generation/exchange unavailable.'),
        },
      },
      options: {
        operationId: 'firebaseSessionPreflight',
        tags: ['Authentication'],
        summary: 'Check Firebase session CORS origin',
        description: 'No body or authentication is checked. Same Origin allowlist as POST; absent Origin is accepted. Allowed responses advertise POST, OPTIONS and Authorization, Content-Type; Cache-Control: no-store; Vary: Origin. Access-Control-Allow-Origin is set only when Origin is supplied and allowed.',
        'x-source-file': 'apps/admin/app/api/firebase/session/route.ts',
        security: [],
        parameters: [{ name: 'Origin', in: 'header', required: false, schema: { type: 'string' }, description: 'See POST origin rules.' }],
        responses: {
          '204': { description: 'Origin accepted; empty response body.' },
          '403': { description: 'Origin rejected; empty response body and no handler CORS headers.' },
        },
      },
    },
    '/api/places': {
      get: {
        operationId: 'lookupPlaces',
        tags: ['Maps'],
        summary: 'Geocode, autocomplete, or resolve a Google place',
        description: 'No Supabase token is checked. Nonempty place_id takes precedence over mode and q. Otherwise mode=autocomplete chooses suggestions; all other mode values choose geocoding. q is trimmed and must have 3–200 characters only when place_id is absent/empty. Search is India scoped with a Coimbatore bias; details use languageCode=en and regionCode=IN. Upstream requests time out after 8 seconds. All handler responses use Cache-Control: no-store and Vary: Origin. Origin checks do not provide user authentication or rate limiting.',
        'x-source-file': 'apps/admin/app/api/places/route.ts',
        security: [],
        parameters: [
          { name: 'q', in: 'query', required: false, description: 'Required after trimming unless nonempty place_id is supplied. Trimmed length must be 3–200; ignored for place details.', schema: { type: 'string' } },
          { name: 'place_id', in: 'query', required: false, description: 'Nonempty value selects details. Validated against ^[A-Za-z0-9_=-]{5,512}$; an empty value falls back to q.', schema: { type: 'string', pattern: '^$|^[A-Za-z0-9_=-]{5,512}$' } },
          { name: 'mode', in: 'query', required: false, description: 'Only the exact value autocomplete selects suggestions. Omitted or any other value selects geocoding; ignored when place_id is nonempty.', schema: { type: 'string' } },
          { name: 'Origin', in: 'header', required: false, description: 'Omission, six Taskro origins in the guide, or http://localhost:<port> are accepted. Unlike session exchange, 127.0.0.1 is not allowed here.', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'place_id returns one resolved place. Autocomplete returns up to five suggestions without coordinates. Geocoding returns up to five coordinate-bearing places, including an empty list for ZERO_RESULTS or filtered invalid results.',
            content: { 'application/json': { schema: { oneOf: [
              { $ref: '#/components/schemas/PlaceDetails' },
              { $ref: '#/components/schemas/PlaceList' },
            ] } } },
          },
          '400': errorResponse('Invalid place (nonempty place_id fails validation); or Enter a place name (no place_id and trimmed q length outside 3–200).'),
          '403': errorResponse('Origin not allowed.'),
          '503': {
            description: 'Missing server Google key, upstream denial, timeout, malformed upstream response, or invalid resolved details. code is present on every handler-defined 503.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/PlacesUnavailable' } } },
          },
        },
      },
    },
    '/api/internal/task-emails': {
      get: {
        operationId: 'deliverTaskEmailsGet',
        tags: ['Internal'],
        summary: 'Deliver a queued task-email batch (internal cron)',
        description: 'Side-effecting GET. Requires Authorization: Bearer <CRON_SECRET> (placeholder only), compared as an exact complete header using timingSafeEqual. Not a Supabase access token. Requires delivery enabled plus server Supabase and Resend configuration. Claims at most five jobs, sends through Resend, then acknowledges each job. The request has no consumed query parameters or body. Do not invoke from this reference.',
        'x-source-file': 'apps/admin/app/api/internal/task-emails/route.ts',
        'x-internal': true,
        'x-side-effects': true,
        security: [{ InternalCronSecret: [] }],
        responses: emailResponses,
      },
      post: {
        operationId: 'deliverTaskEmailsPost',
        tags: ['Internal'],
        summary: 'Deliver a queued task-email batch (POST alias)',
        description: 'Exact source alias POST = GET: same shared-secret authorization, configuration gates, side effects, and responses. No request body or query parameter is consumed. Authorization: Bearer <CRON_SECRET> is a placeholder only. Do not invoke from this reference.',
        'x-source-file': 'apps/admin/app/api/internal/task-emails/route.ts',
        'x-internal': true,
        'x-side-effects': true,
        security: [{ InternalCronSecret: [] }],
        responses: emailResponses,
      },
    },
  },
  components: {
    securitySchemes: {
      SupabaseBearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Optional existing Supabase access token for Firebase account linking only. Firebase idToken is supplied in the body. Maps and CORS preflight do not check this token.' },
      InternalCronSecret: { type: 'apiKey', in: 'header', name: 'Authorization', description: 'Internal shared secret: exact Authorization value Bearer <CRON_SECRET>. Placeholder only; never enter a real secret in the documentation portal. Not a user JWT.' },
    },
    schemas: {
      Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' } }, description: 'Actual handler error envelope; no invented code/message/requestId contract.' },
      FirebaseSessionRequest: {
        type: 'object', required: ['idToken', 'role'],
        properties: {
          idToken: { type: 'string', minLength: 40, maxLength: 12000, writeOnly: true, description: 'Fresh Firebase Google or phone ID token. Never include a real token in documentation.' },
          role: { type: 'string', enum: ['customer', 'hero'] },
          name: { description: 'Optional. A string is trimmed; other JSON values are ignored. Used only for new accounts, falling back to verified Firebase name. Final chosen name must be 2–120 characters.' },
        },
      },
      FirebaseSession: {
        type: 'object', required: ['access_token', 'refresh_token', 'userId', 'expires_in'],
        properties: {
          access_token: { type: 'string', description: 'Sensitive Supabase access token; no example supplied.' },
          refresh_token: { type: 'string', description: 'Sensitive Supabase refresh token; no example supplied.' },
          userId: { type: 'string', description: 'Matched Supabase account identifier; no example supplied.' },
          expires_in: { type: 'number', description: 'Access-token lifetime in seconds returned by Supabase.' },
        },
      },
      PlaceSuggestion: {
        type: 'object', required: ['id', 'label', 'address'],
        properties: { id: { type: 'string' }, label: { type: 'string' }, address: { type: 'string' } },
      },
      ResolvedPlace: {
        allOf: [{ $ref: '#/components/schemas/PlaceSuggestion' }, {
          type: 'object', required: ['latitude', 'longitude'],
          properties: { latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 } },
        }],
      },
      PlaceList: {
        type: 'object', required: ['places'],
        properties: { places: { type: 'array', maxItems: 5, items: { anyOf: [{ $ref: '#/components/schemas/PlaceSuggestion' }, { $ref: '#/components/schemas/ResolvedPlace' }] } } },
      },
      PlaceDetails: { type: 'object', required: ['place'], properties: { place: { $ref: '#/components/schemas/ResolvedPlace' } } },
      PlacesUnavailable: {
        type: 'object', required: ['error', 'code'],
        properties: {
          error: { type: 'string' },
          code: { type: 'string', enum: ['GOOGLE_SERVER_KEY_MISSING', 'GOOGLE_LOOKUP_DENIED', 'GOOGLE_LOOKUP_UNAVAILABLE'] },
        },
      },
      EmailBatch: {
        type: 'object', required: ['accepted', 'failed'],
        properties: { accepted: { type: 'integer', minimum: 0, maximum: 5 }, failed: { type: 'integer', minimum: 0, maximum: 5 } },
        description: 'Claim limit is five total jobs; counters describe provider responses and queue acknowledgement, not confirmed recipient delivery.',
      },
    },
  },
};
