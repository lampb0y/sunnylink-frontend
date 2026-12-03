import { afterEach, expect, it, vi } from 'vitest';
import { discoverDevice } from './discovery';

afterEach(() => vi.unstubAllGlobals());

it('finds a hotspot SunnyConf address using only unauthenticated reads', async () => {
	const fetch = vi.fn(async (input: string, init?: RequestInit) => {
		const url = new URL(input);
		expect(new Headers(init?.headers).has('Authorization')).toBe(false);
		expect(init?.method).toBe('GET');
		if (url.hostname === '172.20.10.4') return Response.json({ ok: true });
		if (url.hostname !== '172.20.10.10') throw new TypeError('No device');
		return url.pathname === '/health'
			? Response.json({ ok: true })
			: Response.json({ error: 'unauthorized' }, { status: 401 });
	});
	vi.stubGlobal('fetch', fetch);

	expect(await discoverDevice('example.com', [], new AbortController().signal)).toBe(
		'http://172.20.10.10:8765'
	);
	expect(fetch.mock.calls.some(([url]) => url.startsWith('https://example.com'))).toBe(false);
	expect(fetch.mock.calls.some(([url]) => url.endsWith('/pair'))).toBe(false);
});

it('does not probe after the dialog has closed', async () => {
	const fetch = vi.fn();
	vi.stubGlobal('fetch', fetch);
	expect(await discoverDevice('192.168.1.20', [], AbortSignal.abort())).toBeNull();
	expect(fetch).not.toHaveBeenCalled();
});
