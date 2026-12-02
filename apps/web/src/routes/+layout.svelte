<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg?no-inline';
	import logo from '#lib/assets/logo.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/svg+xml" href={favicon} />
</svelte:head>

<header class="container">
	<a href="/" class="brand"><img src={logo} width="140" height="30" alt="unshortly" /></a>
</header>

<main class="container">
	{@render children()}
</main>

<footer class="container">
	<span>&copy; {new Date().getFullYear()} unshortly</span>
	<div class="footer-links">
		<a href="/privacy">Privacy policy</a>
		<a href="https://github.com/mkl2sn/unshortly" target="_blank" rel="noopener">Github</a>
	</div>
</footer>

<style>
	header {
		padding-top: 24px;
	}

	.brand {
		display: inline-block;
	}

	.brand img {
		display: block;
		height: auto;
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 24px;
		margin-top: 64px;
		padding-top: 24px;
		padding-bottom: 32px;
		border-top: 1px solid var(--border);
		color: var(--muted);
		font-size: 0.9rem;
	}

	.footer-links {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px 24px;
		margin-left: auto;
	}
</style>
