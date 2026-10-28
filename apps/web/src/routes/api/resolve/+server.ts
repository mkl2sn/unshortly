import { json } from '@sveltejs/kit';
import { parseInput, resolve } from '#lib/server/resolve.ts';
import type { RequestHandler } from './$types';

// Public API, also used by the browser extension.
const headers = { 'access-control-allow-origin': '*' };

export const GET: RequestHandler = async ({ url }) => {
	const start = parseInput(url.searchParams.get('url') ?? '');
	if (!start) return json({ hops: [], final: null, error: 'Please pass a valid http(s) URL as ?url=' }, { status: 400, headers });
	return json(await resolve(start), { headers });
};
