# Page views

Views come from PostHog's existing `$pageview` events. The site does not increment
a separate counter. `ViewCount.svelte` displays an eye and total beside the like
control wherever `PageLikes.svelte` is used. It loads independently of likes and
displays a dash if analytics are unavailable.

## PostHog setup

PostHog project **52135** has a saved endpoint named **`page_views`** using this
query. To recreate it, save the same definition:

```sql
SELECT
    path(properties.$current_url) AS pathname,
    count() AS views
FROM events
WHERE event = '$pageview'
    AND timestamp >= '2021-06-01'
    AND domain(properties.$current_url) IN ('vitroidfpv.com', 'www.vitroidfpv.com')
GROUP BY pathname
ORDER BY views DESC
LIMIT 5000
```

The [saved endpoint](https://us.posthog.com/project/52135/endpoints/page_views)
is created and verified at version 1. Its one-hour freshness setting matches the
project's reported plan refresh floor. It uses on-demand caching rather than
scheduled materialization for this low-volume site. The definition is tracked in
`workers/likes/posthog/page-views.json`.

Create a **project secret API key** in the project's settings with only
**`endpoint:read`** permission. A project-restricted personal key is a fallback
if project secret keys are unavailable. Store the key as a Worker secret using
Wrangler's interactive prompt:

```sh
bunx wrangler@4.173.1 secret put POSTHOG_API_KEY --config workers/likes/wrangler.jsonc
bun run likes:deploy
```

The saved endpoint URL is configured as `POSTHOG_ENDPOINT_URL` in the Worker
configuration, pinned to `?version=1`. Do not put the private key in frontend environment variables or
commit it to the repository.

## Caching and counts

`GET /views` returns `{ counts: { "/path": 123 } }` for all tracked production
paths. It requires an allowed `Origin`, with no visitor identity. The browser
reuses the same URL on subsequent pages. Query parameters and mutation methods
are rejected.

Cloudflare Workers Cache and browsers cache successful responses for one minute.
PostHog controls the freshness of the underlying totals, with the endpoint set
to one hour. These are cached totals rather than a live counter. Likes remain
`no-store`, and failed view requests are not cached. Counters are approximate:
event ingestion adds delay, blocked analytics are not counted, and only events
still retained in PostHog since the site's launch in June 2021 contribute.
Reloads and repeat visits count as views.

The query strips query strings by grouping on URL paths. The Worker merges
trailing slashes and `/articles/tutorials-…` with `/articles/guides-…`, matching
the existing redirect. Other historical URL changes need explicit aliases.

No D1 table is needed for views. The endpoint returns at most 5,000 distinct
paths; a truncated or malformed result is treated as unavailable instead of
displaying incorrect zeroes.

## Local development and tests

Use the existing site's Vite server and `bun run likes:dev`. To load real view
counts locally, create an ignored `workers/likes/.dev.vars` file containing:

```dotenv
POSTHOG_API_KEY=your_read_only_key
```

Without this key, the Worker returns 503 for `/views`; likes still work against
local D1. The views UI displays a dash. The shared `VITE_LIKES_API_URL` override
applies to both likes and views.

```sh
bun test workers/likes/tests/views.test.ts
bun run likes:test
bun run likes:check
```

The unit tests use mocked PostHog responses and require no private credentials.
The integration tests require the local Worker and verify the existing likes API
and views method, origin, and query restrictions.
