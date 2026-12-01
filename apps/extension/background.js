// The shortener list lives in manifest.json (host_permissions), so there is only one place to edit.
const domains = chrome.runtime.getManifest().host_permissions.map((p) => p.match(/^\*:\/\/\*\.([^/]+)\//)[1]);

// Dynamic rules survive restarts; re-registering on install/update picks up manifest changes.
chrome.runtime.onInstalled.addListener(() =>
	chrome.declarativeNetRequest.updateDynamicRules({
		removeRuleIds: [1],
		addRules: [
			{
				id: 1,
				priority: 1,
				action: { type: 'redirect', redirect: { regexSubstitution: chrome.runtime.getURL('resolve.html') + '#\\0' } },
				condition: {
					regexFilter: '^https?://.*',
					requestDomains: domains,
					// The resolver's "Open original link" action can leave the extension directly.
					excludedInitiatorDomains: [chrome.runtime.id],
					resourceTypes: ['main_frame']
				}
			}
		]
	})
);
