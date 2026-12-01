import { BASE, consentKey, previewKey } from './preferences.js';

const settings = {
	[consentKey]: document.getElementById('automatic'),
	[previewKey]: document.getElementById('preview')
};
const status = document.getElementById('status');
document.getElementById('privacy').href = `${BASE}/privacy`;

async function init() {
	chrome.storage.local.onChanged.addListener((changes) => {
		for (const [key, checkbox] of Object.entries(settings)) {
			if (changes[key]) checkbox.checked = changes[key].newValue === true;
		}
	});

	const preferences = await chrome.storage.local.get(Object.keys(settings));
	for (const [key, checkbox] of Object.entries(settings)) {
		checkbox.checked = preferences[key] === true;
		checkbox.disabled = false;
		checkbox.addEventListener('change', async () => {
			const enabled = checkbox.checked;
			checkbox.disabled = true;
			try {
				await chrome.storage.local.set({ [key]: enabled });
				status.textContent = 'Settings saved.';
			} catch {
				checkbox.checked = !enabled;
				status.textContent = 'Could not save your preference. Please try again.';
			} finally {
				checkbox.disabled = false;
			}
		});
	}
	status.textContent = '';
}

init().catch(() => {
	status.textContent = 'Could not read your settings. Reload this page to try again.';
});
