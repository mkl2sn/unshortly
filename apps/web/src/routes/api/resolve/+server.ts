import { json } from '@sveltejs/kit';
import { parseInput, resolve } from '#lib/server/resolve.ts';
import type { RequestHandler } from './$types';

// Public API, also used by the browser extension.
const headers = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };

async function resolveInput(input: unknown) {
	const start = typeof input === 'string' ? parseInput(input) : null;
	if (!start) return json({ hops: [], final: null, error: 'Please pass a valid http(s) URL.' }, { status: 400, headers });
	return json(await resolve(start), { headers });
}

export const GET: RequestHandler = ({ url }) => resolveInput(url.searchParams.get('url'));

export const POST: RequestHandler = async ({ request }) => {
	const body: unknown = await request.json().catch(() => null);
	return resolveInput(body && typeof body === 'object' && 'url' in body ? body.url : null);
};

// The extension sends JSON from its chrome-extension origin.
export const OPTIONS: RequestHandler = () =>
	new Response(null, {
		status: 204,
		headers: { ...headers, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'Content-Type' }
	});
