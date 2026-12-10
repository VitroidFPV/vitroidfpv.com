import { expect, test } from "bun:test"

const base = process.env.LIKES_TEST_URL || "http://localhost:8787"
const origin = "http://localhost:3000"
const integrationTest = test.skipIf(process.env.LIKES_INTEGRATION !== "1")

integrationTest(
	"views are read-only, reject cache-busting parameters, and need no visitor ID",
	async () => {
		const url = `${base}/views`
		for (const method of ["PUT", "DELETE", "POST"]) {
			const response = await fetch(url, { method, headers: { Origin: origin } })
			expect(response.status).toBe(405)
			expect(response.headers.get("Cache-Control")).toBe("no-store")
		}
		expect(
			(
				await fetch(`${url}?page=/tools/motors`, {
					headers: { Origin: origin }
				})
			).status
		).toBe(400)
		expect(
			(await fetch(url, { headers: { Origin: "https://example.com" } })).status
		).toBe(403)
		expect(
			(await fetch(url, { method: "OPTIONS", headers: { Origin: origin } }))
				.status
		).toBe(204)
	}
)

function request(page: string, visitor: string, method = "GET", from = origin) {
	const url = new URL("/likes", base)
	url.searchParams.set("page", page)
	return fetch(url, {
		method,
		headers: { Origin: from, "X-Visitor-ID": visitor },
		signal: AbortSignal.timeout(5000)
	})
}

integrationTest(
	"likes are idempotent and isolated by page and visitor",
	async () => {
		const visitor = crypto.randomUUID()
		const other = crypto.randomUUID()
		const page = `/builds/test-${crypto.randomUUID()}`
		const secondPage = `/equipment/test-${crypto.randomUUID()}`
		async function state(method = "GET", who = visitor, where = page) {
			const response = await request(where, who, method)
			expect(response.status).toBe(200)
			expect(response.headers.get("Cache-Control")).toBe("no-store")
			return response.json()
		}
		try {
			expect(await state()).toEqual({ count: 0, liked: false })
			expect(await state("PUT")).toEqual({ count: 1, liked: true })
			await Promise.all(Array.from({ length: 4 }, () => state("PUT")))
			expect(await state()).toEqual({ count: 1, liked: true })
			expect(await state("GET", other)).toEqual({ count: 1, liked: false })
			expect(await state("PUT", other)).toEqual({ count: 2, liked: true })
			expect(await state("PUT", visitor, secondPage)).toEqual({
				count: 1,
				liked: true
			})
			expect(await state("GET")).toEqual({ count: 2, liked: true })
			expect(await state("DELETE")).toEqual({ count: 1, liked: false })
			expect(await state("DELETE")).toEqual({ count: 1, liked: false })
		} finally {
			await request(page, visitor, "DELETE")
			await request(page, other, "DELETE")
			await request(secondPage, visitor, "DELETE")
		}
	}
)

integrationTest(
	"rejects invalid input and origins, and handles browser preflight",
	async () => {
		const visitor = crypto.randomUUID()
		const page = "/articles/test-likes"
		for (const path of [
			"/",
			"/faq",
			"/articles/news-radiomaster-pocket",
			"/tools/motors",
			"/experiments/worley"
		]) {
			expect((await request(path, visitor)).status).toBe(200)
		}
		for (const path of [
			"",
			"/tools/",
			"//tools",
			"/tools//motors",
			"/tools?sort=size",
			"/tools#motors",
			"/-tools",
			"/tools-",
			`/${"a".repeat(200)}`
		]) {
			expect((await request(path, visitor)).status).toBe(400)
		}
		expect(
			(await request(page, visitor, "PUT", "https://example.com")).status
		).toBe(403)
		expect((await request(page, visitor, "PUT", "")).status).toBe(403)
		expect((await request(page, "invalid", "PUT")).status).toBe(400)
		expect(
			(await request("/articles/../../invalid", visitor, "PUT")).status
		).toBe(400)
		expect(
			(await request("/articles/a'; DELETE FROM likes;--", visitor, "PUT"))
				.status
		).toBe(400)
		expect((await request(page, visitor, "POST")).status).toBe(405)
		const response = await request(page, visitor, "OPTIONS")
		expect(response.status).toBe(204)
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin)
		expect(response.headers.get("Access-Control-Allow-Headers")).toBe(
			"X-Visitor-ID"
		)
	}
)
