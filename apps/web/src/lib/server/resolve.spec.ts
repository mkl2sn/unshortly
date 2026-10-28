import { describe, it, expect } from 'vitest';
import { resolve, parseInput, metaRefreshTarget } from './resolve';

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

describe('resolve', () => {
	it('follows header redirects and meta refresh to the final page', async () => {
		const result = await resolve(
			new URL('https://t.co/abc'),
			fakeFetch({
				'https://t.co/abc': redirect('https://bit.ly/x'),
				'https://bit.ly/x': html('<noscript><meta http-equiv="refresh" content="0;URL=https://example.com/a?b=1&amp;c=2"></noscript>'),
				'https://example.com/a?b=1&c=2': html('<h1>hi</h1>')
			})
		);
		expect(result.error).toBeNull();
		expect(result.final).toBe('https://example.com/a?b=1&c=2');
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
