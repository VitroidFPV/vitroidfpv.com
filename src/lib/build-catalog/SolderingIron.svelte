<script lang="ts">
	import { Icon, type LucideProps } from "@lucide/svelte"

	let props: LucideProps = $props()
</script>

<Icon
	{...props}
	icon={{
		name: "soldering-iron",
		size: 24,
		node: [
			[
				"path",
				{
					d: "M7 17L6 17L5 18V19M7 17L10 14M7 17V18L6 19H5M10 14H13L16 11M16 5.00001L13 8.00001L10 11V14M4 3.00001C5.33333 4.66668 5.33333 6.33334 4 8.00001C2.66667 9.66668 2.66667 11.3333 4 13M5 19L3.00001 21M13 8.00001L16 11M16 5.00001L18 3.00001C20 1 23 4 21 6.00001L19 8.00001L16 11M16 5.00001L19 8.00001"
				}
			]
		]
	}}
/>
