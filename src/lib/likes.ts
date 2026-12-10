import { dev } from "$app/environment"

export type Likes = { count: number; liked: boolean }

const visitorPattern =
	/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
let visitorId: string | undefined

function getVisitorId(): string {
	if (visitorId) return visitorId
	try {
		const stored = localStorage.getItem("likes-visitor")
		visitorId =
			stored && visitorPattern.test(stored) ? stored : crypto.randomUUID()
		localStorage.setItem("likes-visitor", visitorId)
	} catch {
		// Restricted storage still allows a consistent identity for the current tab.
		visitorId ??= crypto.randomUUID()
	}
	return visitorId
}

export async function requestLikes(
	page: string,
	method: "GET" | "PUT" | "DELETE",
	signal: AbortSignal
): Promise<Likes> {
	const base =
		import.meta.env.VITE_LIKES_API_URL ||
		(dev
			? "http://localhost:8787"
			: "https://vitroidfpv-likes.vitroid05.workers.dev")
	const url = new URL("/likes", base)
	url.searchParams.set("page", page)
	const response = await fetch(url, {
		method,
		headers: { "X-Visitor-ID": getVisitorId() },
		signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
	})
	if (!response.ok) {
		throw new Error(
			response.status === 429
				? "Too many requests. Wait a minute and try again."
				: "Likes are unavailable. Try again."
		)
	}
	const result = await response.json()
	if (
		!result ||
		!Number.isSafeInteger(result.count) ||
		result.count < 0 ||
		typeof result.liked !== "boolean"
	)
		throw new Error("Likes are unavailable. Try again.")
	return { count: result.count, liked: result.liked }
}
