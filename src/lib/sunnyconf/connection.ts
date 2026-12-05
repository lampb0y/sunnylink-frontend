export interface Status {
	name?: string;
	model?: string;
	serial?: string;
	dongle_id?: string;
	device_type?: string;
	onroad: boolean;
	engaged: boolean;
	branch?: string;
	version?: string;
	sunnypilot_commit?: string;
	daemon_version?: string;
}

export interface Peer {
	id: string;
	origin: string;
	token: string;
	clientId: string;
	status: Status;
	alias?: string;
	created: string;
}

const storageKey = 'sunnylink.lan.peers';
const peers = new Map<string, Peer>();
function load(storage: Storage) {
	const cached = storage.getItem(storageKey);
	if (cached === null) return false;
	const saved: unknown = JSON.parse(cached);
	if (!Array.isArray(saved)) return false;
	for (const peer of saved) {
		try {
			if (
				typeof peer?.id === 'string' &&
				typeof peer.clientId === 'string' &&
				typeof peer.token === 'string' &&
				peer.token &&
				peer.status &&
				localAddress(peer.origin, false) === peer.origin
			)
				peers.set(peer.id, peer);
		} catch {
			// Skip an invalid cached entry without discarding the rest.
		}
	}
	return true;
}

let restored = false;
try {
	restored = load(localStorage);
} catch {
	// Fall back to the tab's saved records.
}
if (!restored) {
	try {
		if (load(sessionStorage)) save();
	} catch {
		// Local files can disable browser storage.
	}
}

function save() {
	const data = JSON.stringify([...peers.values()]);
	try {
		localStorage.setItem(storageKey, data);
	} catch {
		/* Fall back to this tab. */
	}
	try {
		sessionStorage.setItem(storageKey, data);
	} catch {
		/* In-memory pairing still works. */
	}
}

export function localAddress(address: string, useDefaultPort = true) {
	const raw = address.trim();
	if (!/^(?:https?:\/\/)?(?:[a-z\d.-]+|\[[a-f\d:]+\])(?::[1-9]\d{0,4})?\/?$/i.test(raw)) {
		throw new Error('address');
	}
	const url = new URL(raw.includes('://') ? raw : 'http://' + raw);
	const host = url.hostname;
	const [a, b = 0] = host.split('.').map(Number);
	const local4 =
		/^\d+\.\d+\.\d+\.\d+$/.test(host) &&
		(a === 10 ||
			a === 127 ||
			(a === 172 && b >= 16 && b <= 31) ||
			(a === 192 && b === 168) ||
			(a === 169 && b === 254));
	if (
		!local4 &&
		!/^(?:\[::1\]|\[f[cd][a-f\d]{2}:|\[fe[89ab][a-f\d]:)/.test(host) &&
		host !== 'localhost' &&
		!host.endsWith('.local')
	)
		throw new Error('address');
	if (useDefaultPort && !/:\d+\/?$/.test(raw)) url.port = '8765';
	return url.origin;
}

export function offlineDeviceAddress({
	protocol,
	hostname
}: Pick<Location, 'protocol' | 'hostname'>) {
	if (protocol !== 'http:' && protocol !== 'https:') return '';
	try {
		return localAddress(protocol + '//' + hostname);
	} catch {
		return '';
	}
}

export class DeviceError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

export async function requestResponse(
	peer: Pick<Peer, 'origin' | 'token'>,
	path: string,
	options: { method?: string; body?: unknown; signal: AbortSignal }
): Promise<Response> {
	const { method = 'GET', body, signal } = options;
	const headers = new Headers();
	if (peer.token) headers.set('Authorization', 'Bearer ' + peer.token);
	if (body !== undefined) headers.set('Content-Type', 'application/json');
	const response = await fetch(peer.origin + path, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body),
		credentials: 'omit',
		cache: 'no-store',
		redirect: 'error',
		signal
	});
	if (!response.ok) {
		const payload = await response.json().catch(() => null);
		throw new DeviceError(payload?.error ?? 'device_error', response.status);
	}
	return response;
}

export async function request<T>(
	peer: Pick<Peer, 'origin' | 'token'>,
	path: string,
	options: { method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
	const timeout = AbortSignal.timeout(6500);
	const response = await requestResponse(peer, path, {
		...options,
		signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
	});
	const payload = await response.json().catch(() => null);
	if (payload === null) throw new DeviceError('device_error', 502);
	return payload as T;
}

export function getPeer(id: string) {
	const peer = peers.get(id);
	if (!peer) throw new DeviceError('device_not_paired', 404);
	return peer;
}

export const listPeers = () => [...peers.values()];

export async function pair(address: string, pin: string, useDefaultPort = true) {
	let origin: string;
	try {
		origin = localAddress(address, useDefaultPort);
	} catch {
		throw new DeviceError('address', 400);
	}
	const previous = listPeers().find((item) => item.origin === origin);
	const clientId =
		previous?.clientId ??
		Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
			byte.toString(16).padStart(2, '0')
		).join('');
	const { token } = await request<{ token: string }>({ origin, token: '' }, '/pair', {
		method: 'POST',
		body: { pin, client_id: clientId, label: 'sunnylink' }
	});
	if (!token) throw new DeviceError('device_error', 502);
	const status = await request<Status>({ origin, token }, '/status');
	const id = previous?.id ?? clientId;
	const peer: Peer = {
		origin,
		token,
		status,
		id,
		clientId,
		alias: previous?.alias,
		created: previous?.created ?? new Date().toISOString()
	};
	peers.set(id, peer);
	save();
	return peer;
}

export async function reconnect(id: string) {
	const peer = getPeer(id);
	peer.status = await request<Status>(peer, '/status');
	save();
	return peer;
}

export function rename(peer: Peer, alias?: string) {
	peer.alias = alias;
	save();
}

export function forget(peer: Peer) {
	peers.delete(peer.id);
	save();
}
