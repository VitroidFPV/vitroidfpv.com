<script lang="ts">
	import PageWrapper from "$components/PageWrapper.svelte"
	import { parsePageMetadata } from "$lib/content/metadata"
	import type { Component, Snippet } from "svelte"

	let {
		metadata,
		source,
		Content,
		ghostTitleClass,
		seoTitle,
		seoDescription,
		seoPath,
		showLikes = false,
		children
	}: {
		metadata: unknown
		source: string
		Content: Component
		ghostTitleClass?: string
		seoTitle?: string
		seoDescription?: string
		seoPath?: string
		showLikes?: boolean
		children?: Snippet
	} = $props()

	const pageMetadata = $derived(parsePageMetadata(metadata, source))
</script>

<PageWrapper
	h1={pageMetadata.title}
	h2={pageMetadata.description}
	seoTitle={seoTitle ?? pageMetadata.title}
	seoDescription={seoDescription ?? pageMetadata.seoDescription}
	{seoPath}
	{showLikes}
	{ghostTitleClass}
>
	{#snippet description()}
		<Content />
	{/snippet}

	{@render children?.()}
</PageWrapper>
