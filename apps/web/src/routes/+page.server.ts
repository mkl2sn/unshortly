import { parseInput, resolve } from '#lib/server/resolve.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, setHeaders }) => {
	const input = url.searchParams.get('url');
	if (!input) return { input: '', result: null };
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });

	const start = parseInput(input);
	if (!start) return { input, result: { hops: [], final: null, error: 'That does not look like a public http(s) link.' } };
	return { input, result: await resolve(start) };
};
