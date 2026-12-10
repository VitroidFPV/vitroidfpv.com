# Page likes

The [page views integration](views.md) shares this Worker and API base URL, with
independent loading and caching. View counts appear beside the like control.

Page likes use a Cloudflare Worker and D1, independently of the
Netlify site and PostHog. The Worker, database migrations, and configuration live
in `workers/likes/`. `PageLikes.svelte` mounts a heart button and count for the
current pathname, resetting its state on navigation. Query strings and fragments
do not create separate counters.

Articles place the button with their metadata. Individual build and equipment
guides and the motor tool opt in with `showLikes`, placing it below the introductory
content through `PageWrapper` (or `ContentPage`). Other pages, including home and
catalog roots, do not show likes. The heart has a subtle background, with a neutral
outline before liking and a primary-colored fill afterward. Requests update
optimistically and refresh server state after errors.

## Local development

Initialize the local database and start the Worker:

```sh
bun run likes:migrate --local
bun run likes:dev
```

The Worker runs on port 8787 with a local D1 database. Local requests never use
production data. Stop it with Ctrl+C when finished. Localhost origins are allowed
only by the development command; the deployed Worker accepts the production
site's origins.

The site uses `http://localhost:8787` for likes in development and the deployed
Worker URL in production. Set `VITE_LIKES_API_URL` at build time to override it.
If the Worker is unavailable, the counter displays a dash; clicking the heart
retries loading. Failed writes restore the previous state and show an error toast.

Run the integration tests while the local Worker is running:

```sh
bun run likes:test
bun run likes:check
```

Tests add and remove their own likes in the local database. Writes are limited to
20 per minute per IP, so wait a minute between repeated integration test runs.
The normal `bun test` command skips these integration tests; `likes:test`
explicitly enables them.

The scripts use a pinned Wrangler version through Bun, without a global install.
Wrangler uses your existing Cloudflare login; run `bunx wrangler@4.173.1 login`
when authentication is needed. Generated Worker types and local D1 state are
ignored by Git.

## Deployment

The production Worker is `vitroidfpv-likes`, backed by D1 `vitroidfpv-likes`.
Its URL is <https://vitroidfpv-likes.vitroid05.workers.dev>.

After changing the schema or Worker, validate and deploy separately from Netlify:

```sh
bun run likes:check
bun run likes:migrate --remote
bun run likes:deploy
```

Deploy previews are intentionally not allowed to write to production. Use a
separate Worker and D1 binding if previews need working likes.

## API and identity

All requests use `/likes?page=<pathname>`, such as `/`, `/faq`, or
`/articles/<slug>`. Paths are lowercase segments containing letters, digits, or
hyphens, with no trailing slash except for `/`. `GET` reads `{ count, liked }`,
`PUT` adds a like, and `DELETE` removes it. Supply the browser's UUID v4 in the
`X-Visitor-ID` header. The composite primary key prevents duplicate likes for
the same page and visitor. Writes and their returned state run in one D1 batch
transaction. Responses are not cached because they contain personal like state.

The client saves a random UUID v4 in local storage as `likes-visitor`; restricted
storage falls back to memory for the current tab. Clearing that identity or
changing browsers allows a new like; the API does not enforce one like per person.
Renaming a page requires migrating its `page_id` values if likes should follow it.

The Worker validates page path syntax and UUIDs, uses parameterized SQL, checks
origins, and limits writes by IP. Origins and anonymous IDs are not authentication;
scripted clients can spoof origins or create new IDs. The rate limiter is an
approximate limit per Cloudflare location, not a strict global abuse guarantee.
No IP addresses are stored in D1. PostHog remains independent of like storage.

No totals table or additional service is needed initially. The composite primary
key supports counting the likes for a single page. If pages accumulate enough
likes to make repeated counts expensive, introduce cached totals then.
