import { describe, expect, test } from "bun:test"
import path from "node:path"
import {
	isReservedFaqSectionSlug,
	isValidFaqSlug,
	serializeFaqEntry,
	slugifyFaqTitle
} from "./editor"
import {
	assertFaqSectionSlug,
	assertFaqSlug,
	compileFaqPreview,
	getFaqQuestionFile,
	getFaqSectionFile,
	resolveFaqPath
} from "../server/faq"

describe("FAQ editor", () => {
	test("slugifies titles and validates slugs", () => {
		expect(slugifyFaqTitle("How to solder?")).toBe("how-to-solder")
		expect(isValidFaqSlug("getting-started")).toBe(true)
		expect(isValidFaqSlug("_section")).toBe(false)
		expect(isReservedFaqSectionSlug("images")).toBe(true)
	})

	test("serializes FAQ entries while preserving raw SVX", () => {
		const body =
			'<script lang="ts">\n\timport Image from "$components/content/Image.svelte"\n</script>\n\nHello **world**.\n\n<Image images={[]} />'
		expect(serializeFaqEntry({ title: "How to solder?", order: 4, body })).toBe(
			`---\ntitle: "How to solder?"\norder: 4\n---\n${body}\n`
		)
	})

	test("enforces safe FAQ filesystem paths", () => {
		expect(() => assertFaqSlug("../escape")).toThrow("Invalid slug")
		expect(() => assertFaqSectionSlug("images")).toThrow(
			"Reserved section slug"
		)
		expect(() =>
			resolveFaqPath(path.resolve("tmp-faq"), "..", "escape")
		).toThrow("Invalid FAQ path")
		expect(getFaqSectionFile("building")).toContain(
			"/src/content/faq/building/_section.svx"
		)
		expect(getFaqQuestionFile("building", "soldering")).toContain(
			"/src/content/faq/building/soldering.svx"
		)
	})

	test("compiles markdown/KaTeX preview and placeholders for custom components", async () => {
		const html = await compileFaqPreview(
			[
				'<script lang="ts">import Image from "$components/content/Image.svelte"</script>',
				"",
				"Hello **FPV** $E=mc^2$ and `<Image />`.",
				"",
				"```ts",
				"const x = { a: 1 }",
				"```",
				"",
				'<Image images={[{ src: "a.png", description: "Card > photo" }]} />',
				"",
				'<Admonition type="tip">Watch polarity.</Admonition>'
			].join("\n")
		)

		expect(html).not.toContain("import Image")
		expect(html).toContain("<strong>FPV</strong>")
		expect(html).toContain("katex")
		expect(html).toContain("<code>&lt;Image /&gt;</code>")
		expect(html).not.toContain("{@html")
		expect(html).toContain("Preview placeholder for")
		expect(html).toContain("&lt;Admonition&gt;…&lt;/Admonition&gt;")
	})
})
