<script
	module
	lang="ts"
>
	import { extractSvxBody } from "$lib/faq/editor"

	const sectionSources = import.meta.glob<string>(
		"../../content/faq/*/_section.svx",
		{ eager: true, query: "?raw", import: "default" }
	)
	const questionSources = import.meta.glob<string>(
		["../../content/faq/*/*.svx", "!../../content/faq/*/_section.svx"],
		{ eager: true, query: "?raw", import: "default" }
	)

	const getSectionBody = (slug: string) =>
		extractSvxBody(
			sectionSources[`../../content/faq/${slug}/_section.svx`] ?? ""
		)
	const getQuestionBody = (sectionSlug: string, slug: string) =>
		extractSvxBody(
			questionSources[`../../content/faq/${sectionSlug}/${slug}.svx`] ?? ""
		)
</script>

<script lang="ts">
	import type { FaqQuestion, FaqSection } from "$lib/faq/content"
	import {
		isReservedFaqSectionSlug,
		isValidFaqSlug,
		serializeFaqEntry,
		slugifyFaqTitle
	} from "$lib/faq/editor"
	import { toastError, toastSuccess } from "$lib/toaster"
	import {
		Eye,
		Loader2,
		Plus,
		Save,
		Settings2,
		Trash2,
		X
	} from "@lucide/svelte"
	import { Dialog, Portal } from "@skeletonlabs/skeleton-svelte"
	import { untrack } from "svelte"

	let {
		kind,
		sections,
		section = null,
		question = null,
		onclose
	}: {
		kind: "section" | "question"
		sections: FaqSection[]
		section?: FaqSection | null
		question?: FaqQuestion | null
		onclose?: () => void
	} = $props()

	const isNew = $derived(kind === "section" ? !section : !question)

	let expanded = $state(false)
	let title = $state("")
	let body = $state("")
	let slug = $state("")
	let order = $state(1)
	let sectionSlug = $state("")
	let originalSlug = $state("")
	let originalSectionSlug = $state("")
	let originalSnapshot = $state("")

	let settingsOpen = $state(false)
	let saving = $state(false)
	let removing = $state(false)
	let previewMode = $state(false)
	let previewHtml = $state("")
	let previewLoading = $state(false)
	let previewError = $state<string | null>(null)

	const nextOrder = (targetSectionSlug?: string) => {
		const list =
			kind === "section"
				? sections
				: (sections.find((s) => s.id === targetSectionSlug)?.questions ?? [])
		return list.reduce((max, item) => Math.max(max, item.order), 0) + 1
	}

	function initState() {
		previewMode = false
		previewHtml = ""
		previewError = null
		settingsOpen = false

		if (kind === "section") {
			title = section?.title ?? ""
			body = section ? getSectionBody(section.id) : ""
			slug = section?.id ?? ""
			order = section?.order ?? nextOrder()
			originalSlug = section?.id ?? ""
			originalSectionSlug = ""
		} else {
			const ownerSlug = question?.sectionSlug ?? section?.id ?? ""
			title = question?.title ?? ""
			body = question ? getQuestionBody(ownerSlug, question.slug) : ""
			slug = question?.slug ?? ""
			sectionSlug = ownerSlug
			order = question?.order ?? nextOrder(ownerSlug)
			originalSlug = question?.slug ?? ""
			originalSectionSlug = ownerSlug
		}

		originalSnapshot = JSON.stringify({ title, body, slug, order, sectionSlug })
	}

	untrack(initState)

	const trimmedSlug = $derived(slug.trim())
	const slugReserved = $derived(
		kind === "section" && isReservedFaqSectionSlug(trimmedSlug)
	)
	const slugValid = $derived(isValidFaqSlug(trimmedSlug) && !slugReserved)
	const snapshot = $derived(
		JSON.stringify({ title, body, slug: trimmedSlug, order, sectionSlug })
	)
	const canSave = $derived(
		title.trim().length > 0 &&
			slugValid &&
			Number.isFinite(order) &&
			order >= 1 &&
			(isNew || snapshot !== originalSnapshot)
	)

	const fieldClass =
		"rounded-md bg-surface-500/10 p-0! outline-4 outline-surface-500/10"
	const controlClass =
		"w-full rounded-md bg-surface-500/10 px-2 py-1 text-sm font-normal"

	function handleTitleInput() {
		if (isNew) slug = slugifyFaqTitle(title)
	}

	function handleSectionChange(event: Event) {
		const next = (event.currentTarget as HTMLSelectElement).value
		if (next === sectionSlug) return
		sectionSlug = next
		order = nextOrder(next)
	}

	async function togglePreview() {
		if (previewMode) {
			previewMode = false
			previewError = null
			return
		}
		previewMode = true
		previewError = null
		if (!body.trim()) {
			previewHtml = ""
			return
		}
		previewLoading = true
		try {
			const res = await fetch("/api/dev/preview-faq", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ source: body })
			})
			const data = (await res.json().catch(() => null)) as {
				html?: string
				message?: string
			} | null
			if (!res.ok || typeof data?.html !== "string") {
				throw new Error(data?.message ?? "Failed to render preview")
			}
			previewHtml = data.html
		} catch (err) {
			previewError =
				err instanceof Error ? err.message : "Failed to render preview"
		} finally {
			previewLoading = false
		}
	}

	function close() {
		if (isNew) {
			expanded = false
			initState()
		} else {
			onclose?.()
		}
	}

	async function save() {
		if (!canSave) return
		saving = true
		try {
			const content = serializeFaqEntry({
				title: title.trim(),
				order: Math.max(1, Math.round(order)),
				body
			})
			const payload =
				kind === "section"
					? {
							kind,
							sectionSlug: trimmedSlug,
							previousSectionSlug: originalSlug || undefined,
							content
						}
					: {
							kind,
							sectionSlug,
							questionSlug: trimmedSlug,
							previousSectionSlug: originalSectionSlug || undefined,
							previousQuestionSlug: originalSlug || undefined,
							content
						}
			const res = await fetch("/api/dev/faq", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload)
			})
			const data = (await res.json().catch(() => null)) as {
				path?: string
				message?: string
			} | null
			if (!res.ok || !data?.path) {
				throw new Error(data?.message ?? `Failed to save ${kind}`)
			}
			toastSuccess({ title: `Saved ${data.path}. Refresh to see updates.` })
			close()
		} catch (err) {
			toastError({
				title: err instanceof Error ? err.message : `Failed to save ${kind}`
			})
		} finally {
			saving = false
		}
	}

	async function remove() {
		if (isNew || !originalSlug) return
		const prompt =
			kind === "section"
				? `Delete "${title}" and all of its questions? This cannot be undone.`
				: `Delete "${title}"? This cannot be undone.`
		if (!confirm(prompt)) return

		removing = true
		try {
			const payload =
				kind === "section"
					? { kind, sectionSlug: originalSlug }
					: {
							kind,
							sectionSlug: originalSectionSlug,
							questionSlug: originalSlug
						}
			const res = await fetch("/api/dev/faq", {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload)
			})
			const data = (await res.json().catch(() => null)) as {
				path?: string
				message?: string
			} | null
			if (!res.ok || !data?.path) {
				throw new Error(data?.message ?? `Failed to delete ${kind}`)
			}
			toastSuccess({ title: `Removed ${data.path}. Refresh to see updates.` })
			settingsOpen = false
			close()
		} catch (err) {
			toastError({
				title: err instanceof Error ? err.message : `Failed to delete ${kind}`
			})
		} finally {
			removing = false
		}
	}
</script>

{#snippet actionBar()}
	<div class="flex shrink-0 items-center gap-1 text-surface-500">
		<button
			type="button"
			aria-label={previewMode ? "Edit raw SVX" : "Preview rendered Markdown"}
			aria-pressed={previewMode}
			class="rounded-full p-2 transition-colors hover:bg-primary-500/10 hover:text-primary-500 {previewMode
				? 'bg-primary-500/10 text-primary-500'
				: ''}"
			onclick={togglePreview}
		>
			<Eye class="size-5" />
		</button>

		<Dialog
			open={settingsOpen}
			onOpenChange={(d: { open: boolean }) => (settingsOpen = d.open)}
		>
			<Dialog.Trigger
				type="button"
				class="rounded-full p-2 transition-colors hover:bg-primary-500/10 hover:text-primary-500 {!slugValid &&
				title.trim()
					? 'text-error-500'
					: ''}"
				aria-label="{kind === 'section' ? 'Section' : 'Question'} settings"
			>
				<Settings2 class="size-5" />
			</Dialog.Trigger>

			<Portal>
				<Dialog.Backdrop
					class="fixed inset-0 z-50 bg-surface-50-950/80 backdrop-blur-sm"
				/>
				<Dialog.Positioner
					class="fixed inset-0 z-50 flex items-center justify-center p-4"
				>
					<Dialog.Content
						class="flex max-h-[calc(100svh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-surface-100-900 bg-surface-50-950 shadow-2xl"
					>
						<header
							class="flex items-center justify-between border-b border-surface-500/20 p-4"
						>
							<Dialog.Title class="text-lg font-semibold">
								{kind === "section" ? "Section settings" : "Question settings"}
							</Dialog.Title>
							<Dialog.CloseTrigger
								type="button"
								class="rounded-full p-1 text-surface-500 hover:bg-surface-500/10 hover:text-current"
								aria-label="Close settings"
							>
								<X class="size-6" />
							</Dialog.CloseTrigger>
						</header>

						<div class="flex flex-col gap-4 overflow-y-auto p-4">
							{#if kind === "question"}
								<label class="flex flex-col gap-1 text-sm font-medium">
									Section
									<select
										value={sectionSlug}
										onchange={handleSectionChange}
										class={controlClass}
									>
										{#each sections as entry (entry.id)}
											<option value={entry.id}>{entry.title}</option>
										{/each}
									</select>
								</label>
							{/if}

							<label class="flex flex-col gap-1 text-sm font-medium">
								Slug
								<input
									type="text"
									bind:value={slug}
									spellcheck="false"
									pattern="[a-z0-9-]+"
									aria-invalid={!slugValid}
									class={controlClass}
									placeholder="{kind}-slug"
								/>
								<span
									class="font-normal {slugReserved
										? 'text-error-500'
										: 'text-surface-500'}"
								>
									{slugReserved
										? 'The slug "images" is reserved for FAQ images.'
										: "Lowercase letters, numbers, and hyphens."}
								</span>
							</label>

							<label class="flex flex-col gap-1 text-sm font-medium">
								Order
								<input
									type="number"
									min="1"
									bind:value={order}
									class="{controlClass} w-24"
								/>
							</label>

							{#if !isNew}
								<div
									class="flex items-center justify-between gap-4 border-t border-surface-500/20 pt-4"
								>
									<span class="text-sm font-medium text-error-500">
										Delete {kind}
									</span>
									<button
										type="button"
										class="btn gap-2 preset-filled-error-500"
										disabled={removing || saving}
										onclick={remove}
									>
										{#if removing}
											<Loader2 class="size-4 animate-spin" />
										{:else}
											<Trash2 class="size-4" />
										{/if}
										Delete
									</button>
								</div>
							{/if}
						</div>

						<footer class="flex justify-end border-t border-surface-500/20 p-4">
							<Dialog.CloseTrigger
								type="button"
								class="btn preset-filled-surface-100-900"
							>
								Done
							</Dialog.CloseTrigger>
						</footer>
					</Dialog.Content>
				</Dialog.Positioner>
			</Portal>
		</Dialog>

		<button
			type="button"
			class="rounded-full p-2 transition-colors hover:bg-primary-500/10 hover:text-primary-500 disabled:pointer-events-none disabled:opacity-40"
			aria-label="Save {kind}"
			disabled={!canSave || saving}
			onclick={save}
		>
			{#if saving}
				<Loader2 class="size-5 animate-spin" />
			{:else}
				<Save class="size-5" />
			{/if}
		</button>

		<button
			type="button"
			class="rounded-full p-2 transition-colors hover:bg-surface-500/15 hover:text-current"
			aria-label="Cancel"
			disabled={saving || removing}
			onclick={close}
		>
			<X class="size-5" />
		</button>
	</div>
{/snippet}

{#snippet bodyEditor(proseClass: string, rows: number, placeholder: string)}
	{#if previewMode}
		{#if previewLoading}
			<div class="flex items-center gap-2 py-1 text-sm text-surface-500">
				<Loader2 class="size-4 animate-spin" />
				<span>Rendering preview…</span>
			</div>
		{:else if previewError}
			<p class="py-1 text-sm text-error-500">{previewError}</p>
		{:else if !previewHtml.trim()}
			<p class="py-1 text-sm text-surface-500 italic">
				Nothing to preview yet.
			</p>
		{:else}
			<div class={proseClass}>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html previewHtml}
			</div>
		{/if}
	{:else}
		<textarea
			bind:value={body}
			{rows}
			spellcheck="false"
			class="{fieldClass} body-field {proseClass} block w-full resize-y font-normal"
			{placeholder}></textarea>
	{/if}
{/snippet}

{#if isNew && !expanded}
	<button
		type="button"
		class="flex w-fit items-center gap-2 rounded-base border border-dashed border-surface-500/30 px-4 py-2 text-sm font-semibold text-surface-600-400 transition-colors hover:border-primary-500/60 hover:bg-primary-500/10 hover:text-primary-500"
		onclick={() => {
			initState()
			expanded = true
		}}
	>
		<Plus class="size-4" />
		Add {kind}
	</button>
{:else if kind === "section"}
	<div class="flex items-start justify-between gap-2">
		<div class="min-w-0 flex-1">
			<input
				type="text"
				bind:value={title}
				oninput={handleTitleInput}
				spellcheck="false"
				class="{fieldClass} block w-full text-2xl font-bold text-primary-500"
				placeholder="Section title"
			/>
			{@render bodyEditor(
				"faq prose max-w-none text-surface-600-400 min-h-[1.5em]",
				1,
				"Section description (Markdown / SVX)"
			)}
		</div>
		{@render actionBar()}
	</div>
{:else}
	<div
		id={question?.id}
		class="flex scroll-mt-32 flex-col gap-2"
	>
		<div class="flex items-center gap-1">
			<div
				class="flex flex-1 items-center rounded-base bg-primary-500/10 px-4 py-2 font-bold text-primary-500 ring-1 ring-primary-500/25 focus-within:bg-primary-500/15 focus-within:ring-2 focus-within:ring-primary-500/50"
			>
				<input
					type="text"
					bind:value={title}
					oninput={handleTitleInput}
					spellcheck="false"
					class="min-w-0 flex-1 border-0 bg-transparent p-0 font-bold text-primary-500 outline-none placeholder:text-primary-500/50"
					placeholder="Question title"
				/>
			</div>
			{@render actionBar()}
		</div>
		<div class="flex h-fit min-w-0 gap-0 pl-2">
			<div
				class="w-1 shrink-0 self-stretch rounded-full bg-primary-500 md:my-1"
			></div>
			<div class="min-w-0 flex-1 px-4 py-2">
				{@render bodyEditor(
					"md faq prose max-w-none min-h-[1.5em]",
					1,
					"Answer content (Markdown / SVX)"
				)}
			</div>
		</div>
	</div>
{/if}

<style>
	.body-field {
		field-sizing: content;
	}
</style>
