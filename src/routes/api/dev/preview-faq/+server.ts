import { dev } from "$app/environment"
import { error, json } from "@sveltejs/kit"
import type { RequestHandler } from "./$types"

export const POST: RequestHandler = async ({ request }) => {
	if (!dev) error(404, "Not found")

	const { source } = (await request.json()) as { source?: unknown }
	if (typeof source !== "string") error(400, "Missing source")

	try {
		const { compileFaqPreview } = await import("$lib/server/faq")
		return json({ html: await compileFaqPreview(source) })
	} catch (reason) {
		error(
			400,
			reason instanceof Error ? reason.message : "Failed to compile preview"
		)
	}
}
