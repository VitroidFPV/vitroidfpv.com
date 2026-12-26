import { dev } from "$app/environment"
import {
	assertFaqSectionSlug,
	assertFaqSlug,
	directoryExists,
	fileExists,
	getFaqQuestionFile,
	getFaqSectionDirectory,
	getFaqSectionFile
} from "$lib/server/faq"
import { error, json } from "@sveltejs/kit"
import { mkdir, rename, rm, unlink, writeFile } from "node:fs/promises"
import type { RequestHandler } from "./$types"

function validate<T>(fn: () => T): T {
	try {
		return fn()
	} catch (reason) {
		error(400, reason instanceof Error ? reason.message : "Invalid input")
	}
}

export const POST: RequestHandler = async ({ request }) => {
	if (!dev) error(404, "Not found")

	const body = (await request.json()) as {
		kind?: "section" | "question"
		sectionSlug?: string
		questionSlug?: string
		previousSectionSlug?: string
		previousQuestionSlug?: string
		content?: string
	}

	if (!body.kind || !body.sectionSlug || !body.content) {
		error(400, "Missing required fields")
	}

	const sectionSlug = validate(() => assertFaqSectionSlug(body.sectionSlug!))
	const sectionDir = getFaqSectionDirectory(sectionSlug)

	if (body.kind === "section") {
		if (body.previousSectionSlug) {
			const prev = validate(() =>
				assertFaqSectionSlug(body.previousSectionSlug!, "previous section slug")
			)
			if (prev !== sectionSlug) {
				const prevDir = getFaqSectionDirectory(prev)
				if (!(await directoryExists(prevDir))) {
					error(404, "Previous section not found")
				}
				if (await directoryExists(sectionDir)) {
					error(409, "Section already exists")
				}
				await rename(prevDir, sectionDir)
			} else if (!(await directoryExists(sectionDir))) {
				error(404, "Section not found")
			}
		} else if (await directoryExists(sectionDir)) {
			error(409, "Section already exists")
		} else {
			await mkdir(sectionDir, { recursive: true })
		}

		await writeFile(getFaqSectionFile(sectionSlug), body.content, "utf-8")
		return json({ path: `src/content/faq/${sectionSlug}/_section.svx` })
	}

	if (!body.questionSlug) error(400, "Missing question slug")
	const questionSlug = validate(() =>
		assertFaqSlug(body.questionSlug!, "question slug")
	)

	if (!(await directoryExists(sectionDir))) error(404, "Section not found")

	const filePath = getFaqQuestionFile(sectionSlug, questionSlug)
	const movedOrNew =
		!body.previousQuestionSlug ||
		body.previousQuestionSlug !== questionSlug ||
		(body.previousSectionSlug !== undefined &&
			body.previousSectionSlug !== sectionSlug)

	if (movedOrNew && (await fileExists(filePath))) {
		error(409, "Question already exists")
	}

	await writeFile(filePath, body.content, "utf-8")

	if (body.previousQuestionSlug && movedOrNew) {
		const prevSection = validate(() =>
			assertFaqSectionSlug(
				body.previousSectionSlug ?? sectionSlug,
				"previous section slug"
			)
		)
		const prevQuestion = validate(() =>
			assertFaqSlug(body.previousQuestionSlug!, "previous question slug")
		)
		const prevPath = getFaqQuestionFile(prevSection, prevQuestion)
		if (prevPath !== filePath) await unlink(prevPath).catch(() => undefined)
	}

	return json({ path: `src/content/faq/${sectionSlug}/${questionSlug}.svx` })
}

export const DELETE: RequestHandler = async ({ request }) => {
	if (!dev) error(404, "Not found")

	const body = (await request.json()) as {
		kind?: "section" | "question"
		sectionSlug?: string
		questionSlug?: string
	}

	if (!body.kind || !body.sectionSlug) error(400, "Missing required fields")

	const sectionSlug = validate(() => assertFaqSectionSlug(body.sectionSlug!))

	if (body.kind === "section") {
		const dir = getFaqSectionDirectory(sectionSlug)
		if (
			!(await directoryExists(dir)) ||
			!(await fileExists(getFaqSectionFile(sectionSlug)))
		) {
			error(404, "Section not found")
		}
		await rm(dir, { recursive: true, force: true })
		return json({ path: `src/content/faq/${sectionSlug}` })
	}

	if (!body.questionSlug) error(400, "Missing question slug")
	const questionSlug = validate(() =>
		assertFaqSlug(body.questionSlug!, "question slug")
	)
	const filePath = getFaqQuestionFile(sectionSlug, questionSlug)
	if (!(await fileExists(filePath))) error(404, "Question not found")
	await unlink(filePath)
	return json({ path: `src/content/faq/${sectionSlug}/${questionSlug}.svx` })
}
