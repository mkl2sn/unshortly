// Change to your workers.dev URL until the domain is live.
const BASE = 'https://unshortly.com';

const $ = (id) => document.getElementById(id);
const source = location.hash.slice(1);
const shorteners = chrome.runtime.getManifest().host_permissions.map((p) => p.match(/^\*:\/\/\*\.([^/]+)\//)[1]);
const isShortener = (url) => shorteners.some((d) => url.hostname === d || url.hostname.endsWith('.' + d));

function fail(message) {
	$('status').textContent = 'Could not resolve this link';
	$('error').textContent = message;
	$('error').hidden = false;
	$('web').href = `${BASE}/?url=${encodeURIComponent(source)}`;
	$('fallback').hidden = false;
}

async function run() {
	$('source').textContent = source;
	let data;
	try {
		const res = await fetch(`${BASE}/api/resolve?url=${encodeURIComponent(source)}`);
		data = await res.json();
	} catch {
		return fail('The unshortly service is not reachable right now.');
	}
	if (!data.final) return fail(data.error ?? 'Unknown error.');

	const target = new URL(data.final);
	if (target.protocol !== 'http:' && target.protocol !== 'https:') return fail('Refusing to open a non-web link.');
	// Opening a shortener URL would send us right back here.
	if (isShortener(target)) return fail(`The link ends on the shortener itself: ${target.href}`);

	$('status').textContent = 'Taking you to';
	$('target').textContent = target.href;
	$('target').hidden = false;
	location.replace(target.href);
}

run();
