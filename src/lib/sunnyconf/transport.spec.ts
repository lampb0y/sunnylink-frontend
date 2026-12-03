import { afterEach, expect, it, vi } from 'vitest';
import { forget, localAddress, offlineDeviceAddress, pair } from './connection';
import { dispatch } from './transport';

afterEach(() => vi.unstubAllGlobals());

it('accepts local SunnyConf addresses and rejects public credential destinations', () => {
	expect(localAddress('192.168.1.42')).toBe('http://192.168.1.42:8765');
	expect(localAddress('comma4.local:8766')).toBe('http://comma4.local:8766');
	expect(() => localAddress('https://example.com')).toThrow();
});

it('suggests the SunnyConf port independently of the offline web server port', () => {
	expect(offlineDeviceAddress(new URL('http://172.20.10.2:8766/'))).toBe('http://172.20.10.2:8765');
	expect(offlineDeviceAddress(new URL('http://comma4.local:8765/'))).toBe(
		'http://comma4.local:8765'
	);
	expect(offlineDeviceAddress(new URL('file:///SunnyLink-Offline.html'))).toBe('');
	expect(offlineDeviceAddress(new URL('https://example.com/'))).toBe('');
});

it('preserves a false device toggle and confirms an asynchronous write without repeating it', async () => {
	let reads = 0;
	const fetch = vi.fn(async (input: string, init?: RequestInit) => {
		const url = new URL(input);
		expect(url.origin).toBe('http://127.0.0.1:8765');
		if (url.pathname === '/pair') return Response.json({ token: 'test-token' });
		expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-token');
		switch (url.pathname) {
			case '/status':
				return Response.json({ onroad: false, engaged: false });
			case '/schema':
				return Response.json({
					groups: [{ id: 'toggles', title: 'Toggles', params: [{ key: 'IsMetric', type: 'bool' }] }]
				});
			case '/values':
				return Response.json({ IsMetric: 'false' });
			case '/params/IsMetric':
				if (init?.method === 'PUT') {
					expect(JSON.parse(String(init.body))).toEqual({ value: '1' });
					return Response.json({ value: 'false' });
				}
				reads++;
				return Response.json({ value: reads > 1 ? 'true' : 'false' });
			default:
				throw new Error('Unexpected request: ' + input);
		}
	});
	vi.stubGlobal('fetch', fetch);
	const peer = await pair('127.0.0.1', '1234');
	try {
		const endpoint = 'https://sunnylink.invalid/v1/settings/' + peer.id;
		const values = await dispatch(new Request(endpoint + '/values?paramKeys=IsMetric'));
		expect(await values.json()).toEqual({
			items: [{ key: 'IsMetric', type: 'Bool', value: btoa('0') }]
		});
		const result = await dispatch(
			new Request(endpoint, {
				method: 'POST',
				body: JSON.stringify([{ key: 'IsMetric', value: btoa('1') }])
			})
		);
		expect(result.ok).toBe(true);
		expect(fetch.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1);
		expect(reads).toBe(2);
	} finally {
		forget(peer);
	}
});
