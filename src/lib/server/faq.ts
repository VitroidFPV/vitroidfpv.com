import { FAQ_SLUG_PATTERN, RESERVED_FAQ_SECTION_SLUGS } from "$lib/faq/editor"
import { compile } from "mdsvex"
import { access, stat } from "node:fs/promises"
import path from "node:path"
import rehypeKatex from "rehype-katex"
import remarkMath from "remark-math"

export const FAQ_CONTENT_ROOT = path.resolve(
	process.cwd(),
	"src",
	"content",
	"faq"
)

export function assertFaqSlug(value: string, label = "slug"): string {
	if (!FAQ_SLUG_PATTERN.test(value)) throw new Error(`Invalid ${label}`)
	return value
}

export function assertFaqSectionSlug(
	value: string,
	label = "section slug"
): string {
	assertFaqSlug(value, label)
	if (RESERVED_FAQ_SECTION_SLUGS.has(value)) {
		throw new Error(`Reserved ${label}`)
	}
	return value
}

export function resolveFaqPath(root: string, ...segments: string[]): string {
	const target = path.resolve(root, ...segments)
	const relative = path.relative(path.resolve(root), target)
	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error("Invalid FAQ path")
	}
	return target
}

export const getFaqSectionDirectory = (sectionSlug: string) =>
	resolveFaqPath(FAQ_CONTENT_ROOT, assertFaqSectionSlug(sectionSlug))

export const getFaqSectionFile = (sectionSlug: string) =>
	resolveFaqPath(getFaqSectionDirectory(sectionSlug), "_section.svx")

export const getFaqQuestionFile = (sectionSlug: string, questionSlug: string) =>
	resolveFaqPath(
		getFaqSectionDirectory(sectionSlug),
		`${assertFaqSlug(questionSlug, "question slug")}.svx`
	)

export const directoryExists = (dir: string) =>
	stat(dir).then(
		(info) => info.isDirectory(),
		() => false
	)

export const fileExists = (filePath: string) =>
	access(filePath).then(
		() => true,
		() => false
	)

function placeholder(name: string, selfClosing: boolean): string {
	const label = selfClosing
		? `&lt;${name} /&gt;`
		: `&lt;${name}&gt;…&lt;/${name}&gt;`
	return `<div class="not-prose my-3 rounded-lg border border-dashed border-surface-500/40 bg-surface-500/10 px-3 py-2 text-xs text-surface-600-400">Preview placeholder for <code class="rounded bg-surface-500/15 px-1 py-0.5 font-mono">${label}</code> — save and refresh to render custom components.</div>`
}

function replaceSvelteComponents(html: string): string {
	return html.replace(
		/<([A-Z][A-Za-z0-9_.]*|svelte:[a-z-]+)\b([\s\S]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g,
		(_, name: string, _attrs: string, inner: string | undefined) =>
			placeholder(name, inner === undefined)
	)
}

export async function compileFaqPreview(source: string): Promise<string> {
	if (!source.trim()) return ""

	const compiled = await compile(`\n${source}`, {
		remarkPlugins: [remarkMath],
		rehypePlugins: [rehypeKatex]
	})
	if (!compiled?.code) return ""

	const html = compiled.code
		.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
		.replace(/<pre([^>]*)>\{@html `([\s\S]*?)`\}<\/pre>/g, "<pre$1>$2</pre>")

	return replaceSvelteComponents(html).trim()
}
