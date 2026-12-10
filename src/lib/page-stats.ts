import { dev } from "$app/environment"

export const pageStatsApiUrl =
	import.meta.env.VITE_LIKES_API_URL ||
	(dev
		? "http://localhost:8787"
		: "https://vitroidfpv-likes.vitroid05.workers.dev")
