<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import Logo from '#lib/Logo.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header class="container">
	<a href="/" class="brand"><Logo /> unshortly</a>
</header>

<main class="container">
	{@render children()}
</main>

<footer class="container">
	<span>&copy; {new Date().getFullYear()} unshortly</span>
</footer>

<style>
	header {
		padding-top: 24px;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--text);
		font-weight: 700;
		font-size: 1.25rem;
		text-decoration: none;
	}

	.brand :global(svg) {
		color: var(--accent);
	}

	footer {
		margin-top: 64px;
		padding-top: 24px;
		padding-bottom: 32px;
		border-top: 1px solid var(--border);
		color: var(--muted);
		font-size: 0.9rem;
	}
</style>
