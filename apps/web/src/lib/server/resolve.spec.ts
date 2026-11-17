import { describe, it, expect } from 'vitest';
import { resolve, parseInput, metaRefreshTarget, parsePreview } from './resolve';

function fakeFetch(routes: Record<string, () => Response>): typeof fetch {
	return (async (input: string) => {
		const route = routes[input];
		if (!route) throw new Error(`unexpected fetch ${input}`);
		return route();
	}) as typeof fetch;
}

const redirect = (to: string, status = 301) => () => new Response(null, { status, headers: { location: to } });
const html = (body: string) => () => new Response(body, { headers: { 'content-type': 'text/html' } });

describe('parseInput', () => {
	it('adds https and rejects unsafe targets', () => {
		expect(parseInput('t.co/abc')?.href).toBe('https://t.co/abc');
		expect(parseInput('javascript:alert(1)')).toBeNull();
		expect(parseInput('http://localhost:8080')).toBeNull();
		expect(parseInput('http://192.168.0.1/')).toBeNull();
		expect(parseInput('http://172.20.1.1/')).toBeNull();
		expect(parseInput('http://[::1]/')).toBeNull();
		expect(parseInput('http://user:pw@bit.ly/x')).toBeNull();
		expect(parseInput('http://8.8.8.8/')?.host).toBe('8.8.8.8');
	});
});

describe('metaRefreshTarget', () => {
	it('follows quick refreshes only', () => {
		expect(metaRefreshTarget('<META http-equiv="refresh" content="0;URL=https://a.example/x">')).toBe(
			'https://a.example/x'
		);
		expect(metaRefreshTarget('<meta http-equiv="refresh" content="300; url=/again">')).toBeNull();
	});
});

describe('parsePreview', () => {
	it('reads og tags in any attribute order, decodes entities, resolves relative images', () => {
		const p = parsePreview(
			`<head><title>Fallback</title>
			<meta content="Tom &amp; Jerry&#39;s &quot;Show&quot;" property="og:title">
			<meta name='description' content='Plain description'>
			<meta property=og:site_name content=Example>
			<meta property="og:image" content="/img/cover.png?a=1&amp;b=2"></head>`,
			'https://example.com/post/1'
		);
		expect(p).toEqual({
			title: `Tom & Jerry's "Show"`,
			description: 'Plain description',
			image: 'https://example.com/img/cover.png?a=1&b=2',
			siteName: 'Example'
		});
	});

	it('falls back to <title>, drops http images, returns null without data', () => {
		const p = parsePreview('<title> Just a title </title><meta property="og:image" content="http://x.example/a.png">', 'https://x.example/');
		expect(p).toEqual({ title: 'Just a title', description: null, image: null, siteName: null });
		expect(parsePreview('<p>nothing</p>', 'https://x.example/')).toBeNull();
	});
});

describe('resolve', () => {
	it('keeps the observed target when access is denied after a redirect', async () => {
		const target = 'https://www.tesla.com/careers/search/?site=DE&query=cybercab';
		const result = await resolve(new URL('https://t.co/Hh033gqeiC'), fakeFetch({
			'https://t.co/Hh033gqeiC': redirect(target),
			[target]: () => new Response('<title>Access denied</title>', { status: 403, headers: { 'content-type': 'text/html' } })
		}));
		expect(result.final).toBe(target);
		expect(result.error).toBeNull();
		expect(result.warning).toContain('denied access to unshortly (HTTP 403)');
		expect(result.preview).toBeUndefined();
		expect(result.hops).toEqual([
			{ url: 'https://t.co/Hh033gqeiC', status: 301 },
			{ url: target, status: 403 }
		]);
	});

	it('still reports an error when the initial URL denies access', async () => {
		const result = await resolve(new URL('https://t.co/blocked'), fakeFetch({
			'https://t.co/blocked': () => new Response(null, { status: 403 })
		}));
		expect(result.final).toBeNull();
		expect(result.error).toContain('403');
		expect(result.warning).toBeUndefined();
	});

	const video = 'https://www.youtube.com/watch?v=kq0U1H5nLC8&utm_source=convertkit';
	const challenge = `https://www.google.com/sorry/index?continue=${encodeURIComponent(video)}`;

	it.each([429, 200])('keeps the observed destination when Google shows a challenge (%i)', async (status) => {
		const result = await resolve(new URL('https://kit.example/link'), fakeFetch({
			'https://kit.example/link': redirect(video, 302),
			[video]: redirect(challenge, 302),
			[challenge]: () => new Response('challenge', { status })
		}));
		expect(result.final).toBe(video);
		expect(result.error).toBeNull();
		expect(result.warning).toContain('Google blocked automated access');
		expect(result.preview).toBeUndefined();
		expect(result.hops.map((hop) => hop.status)).toEqual([302, 302, status]);
	});

	it.each([
		'https://www.google.com/sorry/index?continue=https%3A%2F%2Funrelated.example%2F',
		`https://www.google.com.evil.example/sorry/index?continue=${encodeURIComponent(video)}`,
		`https://www.google.com/other?continue=${encodeURIComponent(video)}`
	])('does not recover a destination from an unrelated challenge URL: %s', async (url) => {
		const result = await resolve(new URL(video), fakeFetch({
			[video]: redirect(url, 302),
			[url]: () => new Response('blocked', { status: 429 })
		}));
		expect(result.final).toBeNull();
		expect(result.error).toContain('429');
		expect(result.warning).toBeUndefined();
	});

	it('does not recover a destination from a directly supplied challenge URL', async () => {
		const result = await resolve(new URL(challenge), fakeFetch({
			[challenge]: () => new Response('blocked', { status: 429 })
		}));
		expect(result.final).toBeNull();
		expect(result.error).toContain('429');
	});

	it('follows header redirects and meta refresh to the final page', async () => {
		const result = await resolve(
			new URL('https://t.co/abc'),
			fakeFetch({
				'https://t.co/abc': redirect('https://bit.ly/x'),
				'https://bit.ly/x': html('<noscript><meta http-equiv="refresh" content="0;URL=https://example.com/a?b=1&amp;c=2"></noscript>'),
				'https://example.com/a?b=1&c=2': html('<head><meta property="og:title" content="Hi"></head><h1>hi</h1>')
			})
		);
		expect(result.error).toBeNull();
		expect(result.final).toBe('https://example.com/a?b=1&c=2');
		expect(result.preview?.title).toBe('Hi');
		expect(result.hops.map((h) => h.status)).toEqual([301, 200, 200]);
	});

	it('stops at redirects into private networks', async () => {
		const result = await resolve(new URL('https://t.co/evil'), fakeFetch({ 'https://t.co/evil': redirect('http://127.0.0.1/admin') }));
		expect(result.final).toBeNull();
		expect(result.error).toContain('Blocked');
	});

	it('gives up on redirect loops', async () => {
		const result = await resolve(
			new URL('https://a.example/'),
			fakeFetch({ 'https://a.example/': redirect('https://b.example/'), 'https://b.example/': redirect('https://a.example/') })
		);
		expect(result.error).toContain('Too many redirects');
	});

	it('reports dead links', async () => {
		const result = await resolve(new URL('https://goo.gl/x'), fakeFetch({ 'https://goo.gl/x': () => new Response('gone', { status: 404 }) }));
		expect(result.error).toContain('404');
	});
});
