# GET /api/places

**Purpose:** suggest Indian addresses, resolve a selected Google place to coordinates, or geocode free text. The active mobile helper calls this admin endpoint. It does not require a Supabase JWT; an allowed Origin is not user authentication or rate limiting.

Source: [places handler](../../../apps/admin/app/api/places/route.ts). Client: [Google address helper](../../../apps/mobile/src/features/maps/googleAddress.ts).

## Query parameters and precedence

| Parameter | Requirement | Validation / effect |
| --- | --- | --- |
| `place_id` | Optional | Nonempty value selects details, ahead of all other parameters; 5–512 characters matching letters, digits, underscore, equals, or hyphen |
| `q` | Required unless `place_id` is nonempty | Trimmed length 3–200; ignored for details |
| `mode` | Optional | Exactly `autocomplete` selects suggestions; any other value or omission selects geocoding |

An empty `place_id` behaves as absent. A query with both `q` and a valid nonempty `place_id` returns details, not suggestions. Invalid place IDs are rejected rather than falling back to the query.

## Autocomplete request

```sh
curl --get 'https://taskro-admin.vercel.app/api/places' \
  --data-urlencode 'mode=autocomplete' \
  --data-urlencode 'q=Saravanampatti Coimbatore'
```

Illustrative response (the ID must be replaced by a real returned suggestion):

```json
{
  "places": [
    {"id":"REPLACE_WITH_RETURNED_PLACE_ID","label":"Example locality","address":"Example locality, Coimbatore, Tamil Nadu, India"}
  ]
}
```

Suggestions intentionally omit latitude/longitude. Keep their provider ID and resolve the chosen item before saving a task stop. A successful empty result is `{"places":[]}`; it is not an upstream failure.

## Resolve a selected place

```sh
curl --get 'https://taskro-admin.vercel.app/api/places' \
  --data-urlencode "place_id=${GOOGLE_PLACE_ID}"
```

```json
{
  "place": {
    "id":"REPLACE_WITH_RETURNED_PLACE_ID",
    "label":"Example resolved address",
    "address":"Example resolved address",
    "latitude":11.0168,
    "longitude":76.9558
  }
}
```

The coordinates above are synthetic shape examples, not a verified task address. Details require finite latitude in −90…90 and longitude in −180…180, a formatted address, and a matching returned ID. Save the resolved address and coordinates together; do not silently reuse a pin from a previous query.

## Free-text geocoding

Omit `mode=autocomplete` and `place_id`, and pass `q`. The response is a `places` array with coordinate-bearing entries. Both list modes return at most five items. Searches are India-scoped with a Coimbatore bias; a bias is not proof that every result lies inside the current service area.

## Headers and errors

All handler replies include `Cache-Control: no-store` and `Vary: Origin`. Allowed production origins are listed in the [HTTP reference](../../reference/http.md). `http://localhost:<port>` is accepted; `127.0.0.1` is not accepted by this handler. A missing Origin is accepted. There is no custom OPTIONS handler here.

| HTTP | Body / code | Action |
| --- | --- | --- |
| 400 | `{"error":"Invalid place"}` | Replace malformed place ID |
| 400 | `{"error":"Enter a place name"}` | Supply a trimmed 3–200 character query |
| 403 | `{"error":"Origin not allowed"}` | Check deployed client origin |
| 503 | `GOOGLE_SERVER_KEY_MISSING` | Operator must configure the server key |
| 503 | `GOOGLE_LOOKUP_DENIED` | Check provider authorization/restrictions; includes non-OK Places responses |
| 503 | `GOOGLE_LOOKUP_UNAVAILABLE` | Bounded retry for timeout/network/invalid provider response; retain the draft |

Every handler-defined 503 includes `error` and `code`. Upstream requests time out after eight seconds. The server key is never returned. Map rendering uses a separate browser configuration, so a visible map does not establish that lookup is configured.
