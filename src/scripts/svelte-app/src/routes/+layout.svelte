<script>
	import '../app.css';
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet} [children]
	 */

	/** @type {Props} */
	let { children } = $props();
</script>

<main>
	{@render children?.()}
</main>

<style>
	main {
		width: 100%;
		height: 100%;
	}
</style>
