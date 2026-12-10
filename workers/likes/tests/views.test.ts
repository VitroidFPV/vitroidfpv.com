import { expect, mock, test } from "bun:test"
import { fetchViewCounts } from "../src/views"

const endpoint =
	"https://us.posthog.com/api/projects/52135/endpoints/page_views/run/"

test("view counts merge trailing slashes and legacy article URLs", async () => {
	const fetcher = mock(async () =>
		Response.json({
			results: [
				["/", 12],
				["/tools/motors", 3],
				["/tools/motors/", 4],
				["/articles/tutorials-getting-into-fpv", 10],
				["/articles/guides-getting-into-fpv/", 5],
				["/invalid/path.html", 20]
			],
			hasMore: false
		})
	)
	expect(await fetchViewCounts(endpoint, "test-key", fetcher)).toEqual({
		"/": 12,
		"/tools/motors": 7,
		"/articles/guides-getting-into-fpv": 15
	})
	expect(fetcher).toHaveBeenCalledTimes(1)
	expect(fetcher).toHaveBeenCalledWith(
		endpoint,
		expect.objectContaining({
			method: "POST",
			headers: {
				Authorization: "Bearer test-key",
				"Content-Type": "application/json"
			},
			body: JSON.stringify({ limit: 5000, refresh: "cache" })
		})
	)
})

test("invalid, partial, or failed analytics responses never become zero views", async () => {
	for (const body of [
		null,
		{},
		{ results: null },
		{ results: [], error: "Query failed" },
		{ results: [["/", 1]], hasMore: true },
		{ results: [["/", -1]] },
		{ results: [["/", "12"]] },
		{ results: [["/", 1.5]] },
		{ results: [["/", null]] },
		{
			results: [
				["/", Number.MAX_SAFE_INTEGER],
				["//", 1]
			]
		}
	]) {
		await expect(
			fetchViewCounts(endpoint, "test-key", async () => Response.json(body))
		).rejects.toThrow()
	}
	await expect(
		fetchViewCounts(
			endpoint,
			"test-key",
			async () => new Response(null, { status: 429 })
		)
	).rejects.toThrow("HTTP 429")
	await expect(
		fetchViewCounts(endpoint, "test-key", async () => {
			throw new Error("Connection failed")
		})
	).rejects.toThrow("Connection failed")
	expect(
		await fetchViewCounts(endpoint, "test-key", async () =>
			Response.json({ results: [] })
		)
	).toEqual({})
})
