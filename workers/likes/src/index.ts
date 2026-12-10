import { fetchViewCounts } from "./views"

export default {
	async fetch(request, env): Promise<Response> {
		const origin = request.headers.get("Origin") ?? ""
		const headers = new Headers({
			"Cache-Control": "no-store",
			Vary: "Origin",
			"X-Content-Type-Options": "nosniff"
		})
		const json = (body: object, status = 200) =>
			Response.json(body, { status, headers })

		if (!env.ALLOWED_ORIGINS.split(",").includes(origin)) {
			return json({ error: "Origin not allowed" }, 403)
		}
		headers.set("Access-Control-Allow-Origin", origin)
		headers.set("Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS")
		headers.set("Access-Control-Allow-Headers", "X-Visitor-ID")
		headers.set("Access-Control-Max-Age", "86400")

		const url = new URL(request.url)
		if (!["/likes", "/views"].includes(url.pathname))
			return json({ error: "Not found" }, 404)
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers })
		}
		if (url.pathname === "/views") {
			if (request.method !== "GET") {
				headers.set("Allow", "GET, OPTIONS")
				return json({ error: "Method not allowed" }, 405)
			}
			if (url.search)
				return json({ error: "Query parameters are not supported" }, 400)
			if (
				!("POSTHOG_API_KEY" in env) ||
				typeof env.POSTHOG_API_KEY !== "string" ||
				!env.POSTHOG_API_KEY
			) {
				return json({ error: "Views are not configured" }, 503)
			}
			try {
				const counts = await fetchViewCounts(
					env.POSTHOG_ENDPOINT_URL,
					env.POSTHOG_API_KEY
				)
				headers.set("Cache-Control", "public, max-age=60")
				return json({ counts })
			} catch (error) {
				console.error(
					JSON.stringify({
						message: "Views request failed",
						error: String(error)
					})
				)
				return json({ error: "Views are temporarily unavailable" }, 503)
			}
		}
		if (!["GET", "PUT", "DELETE"].includes(request.method)) {
			headers.set("Allow", "GET, PUT, DELETE, OPTIONS")
			return json({ error: "Method not allowed" }, 405)
		}

		const page = url.searchParams.get("page") ?? ""
		const visitor = request.headers.get("X-Visitor-ID") ?? ""
		if (
			page.length > 200 ||
			(page !== "/" && !/^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(page)) ||
			!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
				visitor
			)
		) {
			return json({ error: "Invalid page or visitor ID" }, 400)
		}

		try {
			const state = env.DB.prepare(
				`SELECT COUNT(*) AS count,
				 EXISTS(SELECT 1 FROM likes WHERE page_id = ?1 AND visitor_id = ?2) AS liked
				 FROM likes WHERE page_id = ?1`
			).bind(page, visitor)
			if (request.method === "GET") {
				const result = await state.first<{ count: number; liked: number }>()
				return json({ count: result!.count, liked: Boolean(result!.liked) })
			}

			const { success } = await env.WRITE_LIMITER.limit({
				key: request.headers.get("CF-Connecting-IP") ?? "local"
			})
			if (!success) {
				headers.set("Retry-After", "60")
				return json({ error: "Too many requests" }, 429)
			}

			const write = env.DB.prepare(
				request.method === "PUT"
					? "INSERT INTO likes (page_id, visitor_id) VALUES (?, ?) ON CONFLICT DO NOTHING"
					: "DELETE FROM likes WHERE page_id = ? AND visitor_id = ?"
			).bind(page, visitor)
			// The write and returned state share a transaction, including duplicate requests.
			const results = await env.DB.batch<{ count: number; liked: number }>([
				write,
				state
			])
			const result = results[1].results[0]
			return json({ count: result.count, liked: Boolean(result.liked) })
		} catch (error) {
			console.error(
				JSON.stringify({
					message: "Likes request failed",
					error: String(error)
				})
			)
			return json({ error: "Likes are temporarily unavailable" }, 503)
		}
	}
} satisfies ExportedHandler<Env>
