<script lang="ts">
	import { page } from "$app/state"
	import LikeButton from "$components/LikeButton.svelte"
	import ViewCount from "$components/ViewCount.svelte"

	const path = $derived(page.url.pathname.replace(/\/+$/, "") || "/")
</script>

{#key path}
	<div class="inline-flex w-44 shrink-0 items-center gap-3 whitespace-nowrap">
		<LikeButton {path} />
		<ViewCount {path} />
	</div>
{/key}
