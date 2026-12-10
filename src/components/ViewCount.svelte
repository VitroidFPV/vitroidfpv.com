<script lang="ts">
	import { Eye } from "@lucide/svelte"
	import { onMount } from "svelte"
	import { pageStatsApiUrl } from "$lib/page-stats"

	let { path }: { path: string } = $props()
	let count = $state<number | null>(null)
	let unavailable = $state(false)

	onMount(() => {
		const controller = new AbortController()
		async function load() {
			try {
				const response = await fetch(new URL("/views", pageStatsApiUrl), {
					signal: AbortSignal.any([
						controller.signal,
						AbortSignal.timeout(12000)
					])
				})
				if (!response.ok) throw new Error("Views unavailable")
				const body = await response.json()
				if (
					!body ||
					!body.counts ||
					typeof body.counts !== "object" ||
					Array.isArray(body.counts)
				) {
					throw new Error("Invalid view counts")
				}
				const value = body.counts[path] ?? 0
				if (!Number.isSafeInteger(value) || value < 0)
					throw new Error("Invalid view count")
				if (!controller.signal.aborted) count = value
			} catch {
				if (!controller.signal.aborted) unavailable = true
			}
		}
		void load()
		return () => controller.abort()
	})
</script>

<span
	role="img"
	class="inline-flex h-10 shrink-0 items-center gap-2 text-sm text-surface-600-400"
	aria-label={count === null
		? unavailable
			? "Views unavailable"
			: "Loading views"
		: `${count} ${count === 1 ? "view" : "views"}`}
	title={unavailable
		? "Views unavailable"
		: "Tracked page views · cached totals"}
>
	<Eye
		size={18}
		strokeWidth={1.75}
		aria-hidden="true"
	/>
	<span
		class="min-w-[1ch] tabular-nums"
		aria-hidden="true"
		>{count === null ? "—" : count.toLocaleString("en-US")}</span
	>
</span>
