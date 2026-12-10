<script lang="ts">
	import swirl from "$lib/assets/swirl-bg.svg"
	import Seo from "$components/Seo.svelte"
	import PageStats from "$components/PageStats.svelte"
	import type { Snippet } from "svelte"
	let {
		h1,
		h2,
		seoTitle = h1,
		seoDescription = h2,
		seoPath,
		seoImage,
		primaryColor,
		themeColor,
		description,
		hero,
		showStats = false,
		children,
		ghostTitleClass = " md:text-[24rem] text-[12rem]"
	}: {
		h1?: string
		h2?: string
		seoTitle?: string
		seoDescription?: string
		seoPath?: string
		seoImage?: string
		primaryColor?: string
		themeColor?: string
		description?: Snippet
		hero?: Snippet
		showStats?: boolean
		children?: Snippet
		ghostTitleClass?: string
	} = $props()
</script>

<Seo
	title={seoTitle}
	description={seoDescription}
	path={seoPath}
	image={seoImage}
	{themeColor}
/>

<div
	class="relative flex min-h-screen flex-col gap-16 pb-16 lg:pb-0"
	style:--color-primary-500={primaryColor}
>
	<div
		aria-hidden="true"
		class="page-background pointer-events-none absolute inset-x-0 top-0 -z-10 h-screen overflow-hidden mask-[linear-gradient(to_bottom,transparent,black_20%,black_50%,transparent)]"
	>
		<img
			src={swirl}
			alt=""
			class="aspect-square size-[200%] -translate-y-1/3 object-cover opacity-50 md:size-[350%] dark:opacity-20"
		/>
		<h1
			class="absolute top-0 right-0 -mr-20 md:-mr-28 {ghostTitleClass} text-outline pointer-events-none font-josefin-sans font-bold text-surface-50-950 [writing-mode:sideways-lr]"
		>
			{h1}
		</h1>
	</div>
	{#if hero}
		{@render hero()}
	{:else}
		<div class="relative z-0 flex flex-col gap-4 pt-32 pl-2 md:pl-8">
			<h1
				class="main-heading font-josefin-sans text-5xl font-bold text-primary-500 md:-ml-4 md:text-[12rem]"
			>
				{h1}
			</h1>
			<h2 class="text-2xl font-bold text-primary-500">{h2}</h2>
			<div class="prose flex max-w-3xl flex-col md:text-lg">
				{@render description?.()}
			</div>
			{#if showStats}
				<div class="mt-2 flex items-center">
					<PageStats />
				</div>
			{/if}
		</div>
	{/if}
	{@render children?.()}
</div>

<style>
	.page-background::after {
		position: absolute;
		z-index: 1;
		inset: 0;
		content: "";
		background: radial-gradient(
			ellipse 65% 50% at 35% 30%,
			color-mix(in oklab, var(--color-primary-500) 8%, transparent),
			transparent 70%
		);
	}

	.main-heading {
		text-shadow: 0 0 2rem
			color-mix(in oklab, var(--color-primary-500) 8%, transparent);
	}

	.text-outline {
		/* -webkit-text-stroke: 2px red; */
		text-shadow:
			-1px -1px 0 var(--color-surface-100-900),
			1px -1px 0 var(--color-surface-100-900),
			-1px 1px 0 var(--color-surface-100-900),
			1px 1px 0 var(--color-surface-100-900);
	}
</style>
