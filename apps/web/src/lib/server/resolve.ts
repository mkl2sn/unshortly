export type Hop = { url: string; status: number };
export type Preview = { title: string | null; description: string | null; image: string | null; siteName: string | null };
export type Result = { hops: Hop[]; final: string | null; error: string | null; warning?: string; preview?: Preview | null };

const MAX_HOPS = 10;
const TIMEOUT_MS = 5000;
// YouTube's <head> is ~800 KB of inline scripts before the og: tags; we stop at </head> anyway.
// ponytail: ~1 MB of regex work per lookup, fine for Workers CPU limits; stream-parse if that changes.
const MAX_BODY_BYTES = 1024 * 1024;
const USER_AGENT = 'Mozilla/5.0 (compatible; unshortly/1.0; +https://unshortly.com)';

export function parseInput(input: string): URL | null {
	const trimmed = input.trim();
	if (!trimmed) return null;
	try {
		const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
		return isAllowed(url) ? url : null;
	} catch {
		return null;
	}
}

// ponytail: blocks literal private hosts only; a public name resolving to a private IP still passes.
// Fine on Workers (no private network behind us), revisit if this ever runs on a VM.
export function isAllowed(url: URL): boolean {
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
	if (url.username || url.password) return false;
	const host = url.hostname.toLowerCase();
	if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal'))
		return false;
	if (!host.includes('.') && !host.startsWith('[')) return false;

	const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
	if (v4) {
		const [a, b] = [Number(v4[1]), Number(v4[2])];
		return !(
			a === 0 ||
			a === 10 ||
			a === 127 ||
			a >= 224 ||
			(a === 100 && b >= 64 && b <= 127) ||
			(a === 169 && b === 254) ||
			(a === 172 && b >= 16 && b <= 31) ||
			(a === 192 && b === 168)
		);
	}
	// Any IPv6 literal: no legitimate short link uses one.
	return !host.startsWith('[');
}

async function readHead(res: Response): Promise<string> {
	if (!res.body) return '';
	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let html = '';
	while (html.length < MAX_BODY_BYTES) {
		const { done, value } = await reader.read();
		if (done) break;
		const chunk = decoder.decode(value, { stream: true });
		html += chunk;
		// Only scan the new chunk (+ overlap for a split tag), not the whole buffer again.
		if (/<\/head>/i.test(html.slice(-chunk.length - 6))) break;
	}
	await reader.cancel();
	return html;
}

function decodeEntities(s: string): string {
	const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
	return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
		if (e[0] === '#') {
			const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
			return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
		}
		return named[e.toLowerCase()] ?? m;
	});
}

const clip = (s: string | undefined, max: number) => {
	const t = s && decodeEntities(s).replace(/\s+/g, ' ').trim();
	return t ? (t.length > max ? t.slice(0, max - 3) + '...' : t) : null;
};

export function parsePreview(html: string, pageUrl: string): Preview | null {
	const meta: Record<string, string> = {};
	for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
		const attrs: Record<string, string> = {};
		for (const [, k, , dq, sq, bare] of tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g))
			attrs[k.toLowerCase()] = dq ?? sq ?? bare;
		const key = (attrs.property ?? attrs.name)?.toLowerCase();
		if (key && attrs.content && !(key in meta)) meta[key] = attrs.content;
	}

	let image: string | null = null;
	const rawImage = meta['og:image'] ?? meta['og:image:url'] ?? meta['twitter:image'];
	if (rawImage) {
		try {
			const url = new URL(decodeEntities(rawImage), pageUrl);
			// Shown on an https page, so http images would be blocked as mixed content anyway.
			if (url.protocol === 'https:') image = url.href;
		} catch {
			// ignore broken image URLs
		}
	}

	const preview = {
		title: clip(meta['og:title'] ?? meta['twitter:title'] ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1], 200),
		description: clip(meta['og:description'] ?? meta['twitter:description'] ?? meta['description'], 300),
		image,
		siteName: clip(meta['og:site_name'], 80)
	};
	return preview.title || preview.description || preview.image ? preview : null;
}

// Only quick refreshes count as redirects; "reload every 5 minutes" pages are not short links.
export function metaRefreshTarget(html: string): string | null {
	const tag = html.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*>/i)?.[0];
	const m = tag?.match(/content=["']?\s*(\d+)\s*;\s*url\s*=\s*['"]?([^'">\s]+)/i);
	return m && Number(m[1]) <= 5 ? m[2] : null;
}

export async function resolve(start: URL, fetchFn: typeof fetch = fetch): Promise<Result> {
	const hops: Hop[] = [];
	let current = start;

	for (let i = 0; i < MAX_HOPS; i++) {
		if (!isAllowed(current)) return { hops, final: null, error: `Blocked target: ${current.href}` };

		let res: Response;
		try {
			res = await fetchFn(current.href, {
				redirect: 'manual',
				headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*' },
				signal: AbortSignal.timeout(TIMEOUT_MS)
			});
		} catch {
			return { hops, final: null, error: `Could not reach ${current.host}` };
		}
		hops.push({ url: current.href, status: res.status });

		// Google's challenge is an access barrier, not the destination. Only recover
		// a URL we actually visited, never an arbitrary URL from the continue parameter.
		const previous = hops.at(-2);
		if (
			previous &&
			(current.hostname === 'www.google.com' || current.hostname === 'google.com') &&
			current.pathname.startsWith('/sorry/') &&
			current.searchParams.get('continue') === previous.url
		) {
			await res.body?.cancel();
			return {
				hops,
				final: previous.url,
				error: null,
				warning: 'Destination found. Google blocked automated access, so availability and preview could not be verified.'
			};
		}

		let next: string | null = null;
		let html: string | null = null;
		const location = res.headers.get('location');
		if (res.status >= 300 && res.status < 400 && location) {
			await res.body?.cancel();
			next = location;
		} else if (res.ok && res.headers.get('content-type')?.includes('text/html')) {
			html = await readHead(res);
			next = metaRefreshTarget(html);
		} else {
			await res.body?.cancel();
		}

		if (!next) {
			if (res.status === 403 && previous) {
				return {
					hops,
					final: current.href,
					error: null,
					warning: `Destination found, but ${current.host} denied access to unshortly (HTTP 403). The link may still work in your browser. We could not verify further redirects or load a preview.`
				};
			}
			return res.status < 400
				? { hops, final: current.href, error: null, preview: html ? parsePreview(html, current.href) : null }
				: { hops, final: null, error: `${current.host} answered with HTTP ${res.status}` };
		}
		let target: URL;
		try {
			target = new URL(next.replaceAll('&amp;', '&'), current);
		} catch {
			return { hops, final: null, error: `Invalid redirect target: ${next}` };
		}
		if (target.href === current.href)
			return { hops, final: current.href, error: null, preview: html ? parsePreview(html, current.href) : null };
		current = target;
	}
	return { hops, final: null, error: `Too many redirects (more than ${MAX_HOPS})` };
}
