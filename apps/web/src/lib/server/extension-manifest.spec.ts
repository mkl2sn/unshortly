import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Same parse as apps/extension/background.js and resolve.js. A permission that does not match throws there.
const manifest = JSON.parse(readFileSync(new URL('../../../../extension/manifest.json', import.meta.url), 'utf8'));

function domains(permissions: string[]): string[] {
	return permissions.map((p) => {
		const match = p.match(/^\*:\/\/\*\.([^/]+)\//);
		if (!match) throw new Error(`unrecognized host permission: ${p}`);
		return match[1];
	});
}

const isShortener = (hostname: string, shorteners: string[]) =>
	shorteners.some((d) => hostname === d || hostname.endsWith('.' + d));

describe('extension host permissions', () => {
	it('includes ConvertKit click links such as c5e21242.click.convertkit-mail.com', () => {
		const shorteners = domains(manifest.host_permissions);
		expect(shorteners).toContain('click.convertkit-mail.com');
		expect(isShortener('c5e21242.click.convertkit-mail.com', shorteners)).toBe(true);
		expect(isShortener('click.convertkit-mail.com', shorteners)).toBe(true);
		expect(isShortener('example.com', shorteners)).toBe(false);
	});

	it('includes Kit click links such as 3c1479dc.click.kit-mail3.com', () => {
		const shorteners = domains(manifest.host_permissions);
		const kitDomains = [
			'click.convertkit-mail2.com',
			'click.convertkit-mail4.com',
			'click.kit-mail2.com',
			'click.kit-mail3.com',
			'click.kit-mail4.com'
		];
		for (const domain of kitDomains) {
			expect(shorteners).toContain(domain);
			expect(isShortener(`3c1479dc.${domain}`, shorteners)).toBe(true);
		}
		expect(isShortener('kit-mail3.com', shorteners)).toBe(false);
	});
});
