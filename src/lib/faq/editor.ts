import { quoteYamlScalar } from "$lib/build-guides/editor/frontmatter"

export const FAQ_SLUG_PATTERN = /^[a-z0-9-]+$/
export const RESERVED_FAQ_SECTION_SLUGS = new Set(["images"])

export const isValidFaqSlug = (value: string) =>
	FAQ_SLUG_PATTERN.test(value.trim())

export const isReservedFaqSectionSlug = (value: string) =>
	RESERVED_FAQ_SECTION_SLUGS.has(value.trim())

export function slugifyFaqTitle(title: string): string {
	return title
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9\s-]/g, "")
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-+|-+$/g, "")
}

export function serializeFaqEntry(data: {
	title: string
	order: number
	body: string
}): string {
	const lines = [
		"---",
		`title: ${quoteYamlScalar(data.title)}`,
		`order: ${data.order}`,
		"---"
	]
	const body = data.body.trim()
	if (body) lines.push(body)
	return `${lines.join("\n")}\n`
}

export function extractSvxBody(raw: string): string {
	const match = raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?([\s\S]*)$/)
	return match?.[1]?.trim() ?? ""
}
