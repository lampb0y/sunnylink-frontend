import { DeviceError, localAddress, request, type Peer } from './connection';

const hotspot = Array.from({ length: 14 }, (_, index) => '172.20.10.' + (index + 1));
const privateSubnet = /^(10\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+|192\.168\.\d+)\.\d+$/;
const batchSize = 24;

async function findCandidate(addresses: Iterable<string>, signal: AbortSignal) {
	const attempts = new AbortController();
	const stop = AbortSignal.any([signal, attempts.signal]);
	try {
		return await Promise.any(
			[...addresses].map(async (address) => {
				const origin = localAddress(address);
				const probe = { origin, token: '' };
				const limit = AbortSignal.any([stop, AbortSignal.timeout(1100)]);
				const health = await request<{ ok?: boolean }>(probe, '/health', { signal: limit });
				if (health.ok !== true) throw new Error('not_sunnyconf');
				// Legacy SunnyConf health only reports liveness. Verify the protected
				// status endpoint also behaves as expected before showing this address.
				try {
					await request(probe, '/status', { signal: limit });
				} catch (error) {
					if (
						error instanceof DeviceError &&
						error.status === 401 &&
						error.message === 'unauthorized'
					) {
						return origin;
					}
					throw error;
				}
				throw new Error('not_sunnyconf');
			})
		);
	} catch {
		return null;
	} finally {
		attempts.abort();
	}
}

export async function discoverDevice(
	pageHost: string,
	peers: Pick<Peer, 'origin' | 'status'>[],
	signal: AbortSignal
): Promise<string | null> {
	const tested = new Set<string>();
	function tryNew(addresses: string[]) {
		const candidates = addresses.filter((address) => {
			if (tested.has(address)) return false;
			tested.add(address);
			return true;
		});
		return signal.aborted || !candidates.length
			? Promise.resolve(null)
			: findCandidate(candidates, signal);
	}

	const known = await tryNew([
		...peers.map(({ origin }) => origin),
		...(pageHost ? [pageHost] : [])
	]);
	if (known || signal.aborted) return known;

	const hotspotDevice = await tryNew(hotspot);
	if (hotspotDevice || signal.aborted) return hotspotDevice;

	// Only sweep the IPv4 range of the page's LAN host or last known device.
	// Public/file origins cannot supply a subnet on their own.
	const prefix = [pageHost, ...peers.map(({ origin }) => new URL(origin).hostname)]
		.map((host) => privateSubnet.exec(host)?.[1])
		.find(Boolean);
	if (prefix && prefix !== '172.20.10') {
		const addresses = Array.from({ length: 254 }, (_, index) => prefix + '.' + (index + 1));
		for (let index = 0; index < addresses.length && !signal.aborted; index += batchSize) {
			const device = await tryNew(addresses.slice(index, index + batchSize));
			if (device) return device;
		}
	}
	return tryNew([
		...peers
			.map(({ status }) => status.name)
			.filter((name) => name && /^[a-z\d-]+$/i.test(name))
			.map((name) => name + '.local'),
		'comma4.local',
		'comma.local'
	]);
}
