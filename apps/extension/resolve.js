import { BASE, consentKey, previewKey } from './preferences.js';

const $ = (id) => document.getElementById(id);
const source = location.hash.slice(1);
const shorteners = chrome.runtime.getManifest().host_permissions.map((p) => p.match(/^\*:\/\/\*\.([^/]+)\//)[1]);
const isShortener = (url) => shorteners.some((d) => url.hostname === d || url.hostname.endsWith('.' + d));
const isWebUrl = (url) => url && (url.protocol === 'http:' || url.protocol === 'https:');

function parseUrl(value) {
	try {
		return new URL(value);
	} catch {
		return null;
	}
}

function showError(message) {
	$('error').textContent = message;
	$('error').hidden = false;
}

function fail(message) {
	$('status').textContent = 'Could not resolve this link';
	showError(message);
}

async function resolveLink() {
	$('consent').hidden = true;
	$('error').hidden = true;
	$('original').disabled = true;
	$('status').textContent = 'Unshortening…';

	const preferences = await chrome.storage.local.get(previewKey);
	try {
		await fetchDestination(preferences[previewKey] === true);
	} finally {
		$('original').disabled = false;
	}
}

async function fetchDestination(showPreview) {
	let data;
	try {
		const response = await fetch(`${BASE}/api/resolve`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ url: source }),
			credentials: 'omit',
			redirect: 'error'
		});
		data = await response.json();
	} catch {
		fail('The unshortly service is not reachable right now.');
		showWebFallback();
		return;
	}

	if (!data?.final) {
		fail(data?.error ?? 'Unknown error.');
		showWebFallback();
		return;
	}

	const target = parseUrl(data.final);
	if (!isWebUrl(target) || target.username || target.password) return fail('Refusing to open an invalid web link.');
	// Opening a shortener URL would send us right back here.
	if (isShortener(target)) return fail(`The link ends on the shortener itself: ${target.href}`);

	if (showPreview) {
		$('status').textContent = 'Destination found';
		$('domain').textContent = target.hostname;
		$('target').textContent = target.href;
		$('destination').href = target.href;
		$('preview').hidden = false;
		$('domain').focus();
		return;
	}

	location.replace(target.href);
}

function showWebFallback() {
	$('web').href = `${BASE}/?url=${encodeURIComponent(source)}`;
	$('fallback').hidden = false;
}

async function init() {
	if (window.top !== window) return;

	$('privacy').href = `${BASE}/privacy`;
	const url = parseUrl(source);
	if (!isWebUrl(url) || url.username || url.password || !isShortener(url)) {
		fail('This page needs a link from a supported shortener.');
		return;
	}

	$('source').textContent = source;
	$('source-panel').hidden = false;
	$('original-action').hidden = false;
	$('original').addEventListener('click', () => location.replace(url.href));
	const preferences = await chrome.storage.local.get(consentKey);
	if (preferences[consentKey] === true) {
		await resolveLink();
		return;
	}

	$('status').textContent = 'Automatic resolution is off';
	$('consent').hidden = false;
	$('once').addEventListener('click', () => resolveLink().catch(reportSettingsError));
	$('enable').addEventListener('click', async () => {
		$('enable').disabled = true;
		$('once').disabled = true;
		$('original').disabled = true;
		try {
			await chrome.storage.local.set({ [consentKey]: true });
		} catch {
			showError('Could not save your preference. Please try again.');
			$('enable').disabled = false;
			$('once').disabled = false;
			$('original').disabled = false;
			return;
		}
		await resolveLink().catch(reportSettingsError);
	});
}

function reportSettingsError() {
	$('original').disabled = false;
	fail('Could not read your extension settings.');
}

init().catch(reportSettingsError);
