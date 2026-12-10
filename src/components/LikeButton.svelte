<script lang="ts">
	import { Heart } from "@lucide/svelte"
	import { onMount } from "svelte"
	import { Confetti } from "svelte-confetti"
	import { requestLikes, type Likes } from "$lib/likes"
	import { toastError } from "$lib/toaster"

	let { path }: { path: string } = $props()
	let likes = $state<Likes | null>(null)
	let pending = $state(true)
	let needsRefresh = $state(false)
	let error = $state("")
	let burst = $state(0)
	const controller = new AbortController()
	const label = $derived(
		error
			? "Likes unavailable. Retry"
			: likes?.liked
				? "Unlike this page"
				: "Like this page"
	)

	onMount(() => {
		void load()
		return () => controller.abort()
	})

	async function load() {
		pending = true
		error = ""
		try {
			const result = await requestLikes(path, "GET", controller.signal)
			if (controller.signal.aborted) return
			likes = result
			needsRefresh = false
		} catch {
			if (!controller.signal.aborted) error = "Likes unavailable. Retry"
		} finally {
			pending = false
		}
	}

	async function toggle() {
		if (pending) return
		if (!likes || needsRefresh) return load()
		const previous = { ...likes }
		likes = {
			liked: !previous.liked,
			count: previous.count + (previous.liked ? -1 : 1)
		}
		pending = true
		error = ""
		try {
			const result = await requestLikes(
				path,
				likes.liked ? "PUT" : "DELETE",
				controller.signal
			)
			if (!controller.signal.aborted) {
				likes = result
				if (!previous.liked && result.liked) burst += 1
			}
		} catch (cause) {
			if (controller.signal.aborted) return
			likes = previous
			needsRefresh = true
			error = "Couldn't confirm your like. Retry to refresh it."
			toastError({
				title: error,
				description: cause instanceof Error ? cause.message : "Try again."
			})
		} finally {
			pending = false
		}
	}
</script>

<div class="relative inline-flex shrink-0">
	<button
		type="button"
		onclick={toggle}
		disabled={pending}
		aria-label={likes
			? `${label}, ${likes.count} ${likes.count === 1 ? "like" : "likes"}`
			: label}
		aria-pressed={likes?.liked ?? false}
		aria-busy={pending}
		title={label}
		class="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none {likes?.liked
			? 'bg-primary-500/10 text-primary-500 hover:bg-primary-500/20'
			: 'bg-surface-500/10 text-surface-600-400 hover:bg-surface-500/20'}"
	>
		<Heart
			size={20}
			strokeWidth={1.75}
			fill={likes?.liked ? "currentColor" : "none"}
			aria-hidden="true"
		/>
		<span
			class="min-w-[1ch] tabular-nums"
			aria-hidden="true"
		>
			{likes ? likes.count.toLocaleString("en-US") : "—"}
		</span>
	</button>
	{#if burst > 0}
		{#key burst}
			<div
				class="pointer-events-none absolute top-1/2 left-5.5 z-10"
				aria-hidden="true"
			>
				<Confetti
					amount={18}
					size={6}
					duration={700}
					x={[-0.3, 0.3]}
					y={[0.1, 0.4]}
					fallDistance="50px"
					colorArray={[
						"var(--color-primary-500)",
						"var(--color-primary-300)",
						"var(--color-primary-700)"
					]}
					disableForReducedMotion
				/>
			</div>
		{/key}
	{/if}
	<span
		class="sr-only"
		role="status">{error}</span
	>
</div>
