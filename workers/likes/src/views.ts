export async function fetchViewCounts(
	endpoint: string,
	apiKey: string,
	fetcher: typeof fetch = fetch
): Promise<Record<string, number>> {
	const response = await fetcher(endpoint, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiKey}`,
			"Content-Type": "application/json"
		},
		body: JSON.stringify({ limit: 5000, refresh: "cache" }),
		signal: AbortSignal.timeout(10000)
	})
	if (!response.ok) throw new Error(`PostHog returned HTTP ${response.status}`)
	const body: unknown = await response.json()
	if (
		!body ||
		typeof body !== "object" ||
		!("results" in body) ||
		!Array.isArray(body.results) ||
		("hasMore" in body && body.hasMore === true) ||
		("error" in body && Boolean(body.error))
	)
		throw new Error("Invalid or incomplete PostHog response")

	const counts: Record<string, number> = {}
	for (const row of body.results) {
		if (
			!Array.isArray(row) ||
			typeof row[0] !== "string" ||
			!Number.isSafeInteger(row[1]) ||
			row[1] < 0
		)
			throw new Error("Invalid PostHog view count")

		// Match the site's trailing-slash handling and legacy article redirect.
		const path = (row[0].replace(/\/+$/, "") || "/").replace(
			/^\/articles\/tutorials-/,
			"/articles/guides-"
		)
		if (path !== "/" && !/^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(path)) continue
		const count = (counts[path] ?? 0) + row[1]
		if (!Number.isSafeInteger(count))
			throw new Error("View count exceeds safe integer range")
		counts[path] = count
	}
	return counts
}
