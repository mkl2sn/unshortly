<script lang="ts">
	import { Accordion, Button, Label } from 'bits-ui';
	import { navigating } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let copied = $state(false);
	let failedImage = $state<string | null>(null);

	const loading = $derived(navigating.to?.url.pathname === '/');

	const shorteners = ['t.co', 'bit.ly', 'tinyurl.com', 'goo.gl', 'amzn.to', 'ow.ly', 'youtu.be', 'buff.ly', 'is.gd', 'rebrand.ly', 'cutt.ly', 'lnkd.in'];

	const faq = [
		{
			q: 'How does unshortly work?',
			a: 'unshortly runs on Cloudflare Workers. It follows redirects and shows you where the link leads. The source code is public on',
			link: 'https://github.com/mkl2sn/unshortly/blob/main/apps/web/src/lib/server/resolve.ts'
		},
		{
			q: 'Is unshortly free?',
			a: 'Yes. No account, no ads, no limits on what you check.'
		},
		{
			q: 'Which short links work?',
			a: 'Any http or https link. The popular shorteners above are just examples; tracking links, newsletter links and plain redirects work too.'
		},
		{
			q: 'Does unshortly visit the destination?',
			a: 'Yes, our server requests every hop, including the final page, so your browser does not have to. Avoid checking one-time links such as login or unsubscribe links: requesting them can use them up. Preview images are loaded by your browser directly from the destination site.'
		},
		{
			q: 'Do you keep a history of checked links?',
			a: 'unshortly resolves links on demand and does not keep a link history in the app. See the privacy policy for details about hosting and request data.'
		},
		{
			q: 'Why did a link fail?',
			a: 'The link may be dead, the service may block automated requests, or the chain may loop. You will see the hops we managed to follow before it stopped.'
		},
		{
			q: 'Does unshortly tell me if a site is safe?',
			a: 'No. It shows you where a link goes, not whether you should go there. Read the destination domain carefully before you open it.'
		}
	];

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<svelte:head>
	<title>unshortly - see where a short link really goes</title>
	<meta name="description" content="Expand t.co, bit.ly, tinyurl and any other short link. See the full redirect chain and the final destination before you click." />
</svelte:head>

<section class="hero">
	<h1>Where does that short link really go?</h1>
	<p class="lead">Paste a short link. We follow every redirect and show you the destination before you click.</p>

	<form method="GET" action="/" class="search">
		<Label.Root for="url" class="sr-only">Short link</Label.Root>
		<div class="url-field">
			<svg class="field-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
				<path d="M10 13.5a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L11.6 7" />
				<path d="M14 10.5a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.7-1.8" />
			</svg>
			<input
				id="url"
				name="url"
				type="text"
				inputmode="url"
				autocomplete="off"
				spellcheck="false"
				placeholder="https://t.co/..."
				value={data.input}
				required
			/>
		</div>
		<Button.Root type="submit" class="button" disabled={loading}>
			{loading ? 'Unshortening...' : 'Unshorten'}
		</Button.Root>
	</form>
</section>

<section aria-live="polite">
	{#if data.result}
		{@const result = data.result}
		<div class="card result">
			{#if result.final}
				<p class="label">Destination</p>
				<p class="url final">{result.final}</p>
				{#if 'warning' in result && result.warning}
					<p>{result.warning}</p>
				{/if}
				{#if result.preview}
					{@const p = result.preview}
					<div class="preview">
						{#if p.image && p.image !== failedImage}
							<img src={p.image} alt="" loading="lazy" referrerpolicy="no-referrer" onerror={() => (failedImage = p.image)} />
						{/if}
						<div class="preview-text">
							{#if p.siteName}<p class="site">{p.siteName}</p>{/if}
							{#if p.title}<p class="title">{p.title}</p>{/if}
							{#if p.description}<p class="desc">{p.description}</p>{/if}
						</div>
					</div>
				{/if}
				<div class="actions">
					<Button.Root class="button secondary copy-button" onclick={() => copy(result.final!)}>
						<span class="copy-icon" class:copied aria-hidden="true">
							<svg class="copy-symbol" viewBox="0 0 24 24" focusable="false">
								<rect x="8" y="8" width="12" height="12" rx="2" />
								<path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
							</svg>
							<svg class="copy-check" viewBox="0 0 24 24" focusable="false">
								<path d="m5 12 4 4L19 6" />
							</svg>
						</span>
						{copied ? 'Copied' : 'Copy link'}
					</Button.Root>
					<Button.Root href={result.final} class="button secondary" rel="noopener noreferrer nofollow" target="_blank">
						Open
						<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
							<path d="M13 5h6v6m0-6-8 8M9 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" />
						</svg>
					</Button.Root>
				</div>
			{:else}
				<p class="label error">Could not resolve this link</p>
				<p>{result.error}</p>
			{/if}

			{#if result.hops.length}
				<p class="label">Redirect chain ({result.hops.length} {result.hops.length === 1 ? 'hop' : 'hops'})</p>
				<ol class="hops">
					{#each result.hops as hop, i (i)}
						<li>
							<span class="status" class:redirect={hop.status >= 300 && hop.status < 400} class:bad={hop.status >= 400}>
								{hop.status}
							</span>
							<span class="url">{hop.url}</span>
						</li>
					{/each}
				</ol>
			{/if}
		</div>
	{/if}
</section>

<section>
	<h2>How it works</h2>
	<ol class="steps">
		<li><strong>Paste</strong> a short link from a post, mail or chat.</li>
		<li><strong>We follow</strong> every redirect from our server, not from your browser.</li>
		<li><strong>You decide</strong> whether the destination is worth a click.</li>
	</ol>
</section>

<section>
	<h2>Works with</h2>
	<ul class="chips">
		{#each shorteners as s (s)}
			<li>{s}</li>
		{/each}
		<li>and any other link</li>
	</ul>
</section>

<section class="card extension">
	<h2>Skip the copy and paste</h2>
	<p>
		The unshortly Chrome extension can resolve a supported short link once or do it automatically. You can also choose to see the destination before opening it.
	</p>
	<p class="muted">
		<a href="https://github.com/mkl2sn/unshortly/releases">Download the latest release</a>, unzip it, and load the folder
		via <code>chrome://extensions</code> (Developer mode, then Load unpacked).
	</p>
</section>

<section>
	<h2>Questions</h2>
	<Accordion.Root type="single" class="faq">
		{#each faq as item, i (i)}
			<Accordion.Item value={String(i)} class="faq-item">
				<Accordion.Header level={3}>
					<Accordion.Trigger class="faq-trigger">{item.q}</Accordion.Trigger>
				</Accordion.Header>
				<Accordion.Content class="faq-content">
					{item.a}{#if item.link}{' '}<a href={item.link}>GitHub</a>.{/if}
				</Accordion.Content>
			</Accordion.Item>
		{/each}
	</Accordion.Root>
</section>

<style>
	section {
		margin-top: 48px;
	}

	.hero {
		margin-top: 56px;
		text-align: center;
	}

	h1 {
		font-size: clamp(1.8rem, 5vw, 2.6rem);
		line-height: 1.2;
		margin: 0 0 12px;
		text-wrap: balance;
	}

	.lead {
		color: var(--muted);
		margin: 0 0 28px;
		text-wrap: pretty;
	}

	.search {
		display: flex;
		gap: 8px;
	}

	.url-field {
		position: relative;
		flex: 1;
		min-width: 0;
	}

	.field-icon,
	.actions svg {
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.field-icon {
		position: absolute;
		inset-inline-start: 14px;
		inset-block-start: calc(50% - 10px);
		inline-size: 20px;
		block-size: 20px;
		color: var(--muted);
		pointer-events: none;
	}

	.url-field:focus-within .field-icon {
		color: var(--link);
	}

	.url-field input {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		min-block-size: 3.25rem;
		padding: 12px 14px;
		padding-inline-start: 44px;
		border: 2px solid var(--control-border);
		border-radius: 8px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}

	input::placeholder {
		color: var(--muted);
		opacity: 1;
	}

	@media (max-width: 480px) {
		.search {
			flex-direction: column;
		}
	}

	.result {
		margin-top: -24px;
	}

	.label {
		margin: 0 0 4px;
		color: var(--muted);
		font-size: 0.85rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.label.error {
		color: var(--danger);
	}

	.final {
		font-size: 1.1rem;
		margin: 0 0 16px;
	}

	.preview {
		margin: 0 0 16px;
		border: 1px solid var(--border);
		border-radius: 10px;
		overflow: hidden;
	}

	.preview img {
		display: block;
		width: 100%;
		max-height: 320px;
		object-fit: cover;
		background: var(--border);
	}

	.preview-text {
		padding: 12px 14px;
	}

	.preview-text p {
		margin: 0;
	}

	.site {
		color: var(--muted);
		font-size: 0.85rem;
	}

	.title {
		font-weight: 600;
		text-wrap: pretty;
	}

	.desc {
		margin-top: 4px !important;
		color: var(--muted);
		font-size: 0.95rem;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.actions {
		--copy-color: #0b776e;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 24px;
	}

	@media (prefers-color-scheme: dark) {
		.actions {
			--copy-color: #49b6a9;
		}
	}

	.actions :global(.button) {
		gap: 8px;
		min-block-size: 44px;
		padding: 8px 12px 8px 14px;
		border-width: 2px;
	}

	.actions :global(.button.secondary.copy-button) {
		min-inline-size: 8rem;
		padding-inline: 12px 14px;
		border-color: currentColor;
		background: color-mix(in srgb, var(--surface), var(--copy-color) var(--copy-tint, 0%));
		color: var(--copy-color);
	}

	@media (hover: hover) {
		.actions :global(.copy-button:hover) {
			--copy-tint: 5%;
		}
	}

	.actions :global(.copy-button:active) {
		--copy-tint: 8%;
	}

	.actions svg {
		inline-size: 18px;
		block-size: 18px;
	}

	.copy-icon {
		display: grid;
	}

	.copy-icon svg {
		grid-area: 1 / 1;
		transition: opacity 300ms cubic-bezier(0.2, 0, 0, 1);
	}

	.copy-icon:not(.copied) .copy-check,
	.copy-icon.copied .copy-symbol {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.copy-icon svg {
			transition-property: opacity, scale, filter;
			scale: 1;
			filter: blur(0);
		}

		.copy-icon:not(.copied) .copy-check,
		.copy-icon.copied .copy-symbol {
			scale: 0.25;
			filter: blur(4px);
		}
	}

	.hops {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
	}

	.hops li {
		display: flex;
		gap: 12px;
		align-items: baseline;
		padding: 8px 0;
		border-top: 1px solid var(--border);
	}

	.status {
		flex: none;
		min-width: 3.2em;
		padding: 0 6px;
		border-radius: 6px;
		background: var(--border);
		font-variant-numeric: tabular-nums;
		font-size: 0.85rem;
		font-weight: 600;
		text-align: center;
	}

	.status.redirect {
		background: var(--redirect-bg);
		color: var(--link);
	}

	.status.bad {
		background: var(--danger);
		color: var(--surface);
	}

	.steps {
		padding-left: 1.2em;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		list-style: none;
		padding: 0;
	}

	.chips li {
		padding: 4px 12px;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		font-size: 0.9rem;
	}

	.extension h2 {
		margin-top: 0;
	}

	.muted {
		color: var(--muted);
		margin-bottom: 0;
	}

	:global(.faq-item) {
		border-bottom: 1px solid var(--border);
	}

	:global(.faq-trigger) {
		width: 100%;
		padding: 14px 0;
		border: 0;
		background: none;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}

	:global(.faq-trigger)::after {
		content: '+';
		float: right;
		color: var(--muted);
	}

	:global(.faq-trigger[data-state='open'])::after {
		content: '-';
	}

	:global(.faq-content) {
		padding-bottom: 14px;
		color: var(--muted);
	}
</style>
