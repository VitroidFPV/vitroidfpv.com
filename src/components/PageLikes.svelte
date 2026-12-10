<script lang="ts">
	import { page } from "$app/state"
	import LikeButton from "$components/LikeButton.svelte"

	const path = $derived(page.url.pathname.replace(/\/+$/, "") || "/")
</script>

{#key path}
	<LikeButton {path} />
{/key}
