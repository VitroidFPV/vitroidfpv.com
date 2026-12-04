<script lang="ts">
	import swirl from "$lib/assets/swirl-bg.svg"
	import { Coffee, Heart } from "@lucide/svelte"
</script>

<aside
	aria-label="Support Me"
	class="not-prose relative isolate mt-20 flex w-full flex-col gap-5 rounded-2xl border border-primary-500/30 bg-surface-50-950 bg-radial-[at_top_right] from-primary-500/15 to-transparent to-70% p-4 md:flex-row md:items-center md:justify-between lg:rounded-3xl lg:p-8"
>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
	>
		<img
			src={swirl}
			alt=""
			class="absolute inset-0 size-full object-cover opacity-50 dark:opacity-35"
		/>
	</div>

	<div class="flex max-w-prose flex-col gap-3">
		<div class="flex items-center gap-3">
			<span
				class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-500/15 text-primary-500"
			>
				<Heart
					size={20}
					aria-hidden="true"
				/>
			</span>
			<h2 class="m-0! font-josefin-sans text-3xl font-bold md:text-4xl">
				Support Me
			</h2>
		</div>
		<p>
			I run this site on my own time and resources, it's all open source, and
			freely available to anyone. If this page was helpful to you in any way, I
			hope I've earned your support. Please consider donating to support my
			work, every little bit helps!
		</p>
	</div>

	<a
		href="https://ko-fi.com/vitroid"
		class="btn shrink-0 gap-2 self-start preset-filled-primary-500 text-black! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-600 md:self-center md:btn-lg"
	>
		<Coffee
			size={20}
			aria-hidden="true"
		/>
		Donate (Ko-fi)
	</a>
</aside>
