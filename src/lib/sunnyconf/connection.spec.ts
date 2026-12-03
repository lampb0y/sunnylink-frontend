import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.resetModules();
});

it.each([
	['192.168.1.42', true, 'http://192.168.1.42:8765'],
	['http://172.20.10.2', false, 'http://172.20.10.2'],
	['http://172.20.10.2:8765', false, 'http://172.20.10.2:8765']
])(
	'restores the pairing at %s without keeping the PIN',
	async (address, useDefaultPort, origin) => {
		const entries = new Map<string, string>();
		vi.stubGlobal('localStorage', {
			getItem: (key: string) => entries.get(key) ?? null,
			setItem: (key: string, value: string) => entries.set(key, value)
		});
		const fetch = vi.fn(async (input: string, init?: RequestInit) => {
			expect(new URL(input).origin).toBe(origin);
			if (input.endsWith('/pair')) return Response.json({ token: 'sample-token' });
			expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer sample-token');
			return Response.json({ name: 'comma4-fixture', onroad: false, engaged: false });
		});
		vi.stubGlobal('fetch', fetch);

		const { pair } = await import('./connection');
		const old = await pair(address, 'example-pin', useDefaultPort);
		expect(entries.get('sunnylink.lan.peers')).not.toContain('example-pin');

		vi.resetModules();
		const { listPeers, reconnect, forget } = await import('./connection');
		expect(listPeers().map(({ id }) => id)).toEqual([old.id]);
		expect((await reconnect(old.id)).status.name).toBe('comma4-fixture');
		expect(fetch.mock.calls.filter(([input]) => input.endsWith('/pair'))).toHaveLength(1);
		forget(listPeers()[0]!);
		expect(entries.get('sunnylink.lan.peers')).toBe('[]');
		vi.stubGlobal('sessionStorage', { getItem: () => JSON.stringify([old]) });
		vi.resetModules();
		expect((await import('./connection')).listPeers()).toEqual([]);
	}
);
