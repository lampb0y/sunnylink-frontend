import {
	getPeer,
	listPeers,
	forget,
	rename,
	request,
	DeviceError,
	type Peer,
	type Status
} from './connection';
import { convertSchema, getSettings, type DeviceSchema } from './schema';
import { encodeParamValue } from '$lib/utils/device';
import { decodeCompressedJson } from '$lib/utils/compression';

type Value = string | boolean | number | null;
const reply = (value: unknown, status = 200) => Response.json(value, { status });
const types: Record<string, string> = {
	bool: 'Bool',
	int: 'Int',
	float: 'Float',
	string: 'String',
	json: 'Json',
	enum: 'String'
};
const metadata = new Map<string, { expires: number; data: Promise<DeviceSchema> }>();

function schema(peer: Peer) {
	const cached = metadata.get(peer.id);
	if (cached && cached.expires > Date.now()) return cached.data;
	const data = request<DeviceSchema>(peer, '/schema').catch((error) => {
		metadata.delete(peer.id);
		throw error;
	});
	metadata.set(peer.id, { data, expires: Date.now() + 2000 });
	return data;
}

export const deviceRecord = (peer: Peer) => ({
	device_id: peer.id,
	alias: peer.alias ?? peer.status.name ?? peer.status.model,
	comma_dongle_id: peer.status.dongle_id,
	public_key: null,
	created_at: Math.floor(Date.parse(peer.created) / 1000)
});

async function values(peer: Peer, keys: string[], signal: AbortSignal | null) {
	const [all, definition] = await Promise.all([
		request<Record<string, Value>>(peer, '/values', { signal: signal ?? undefined }),
		schema(peer)
	]);
	const index = new Map(getSettings(definition).map((item) => [item.key, item.type]));
	let maps: { progress?: unknown } | undefined;
	if (keys.includes('OSMDownloadProgress')) {
		maps = await request(peer, '/maps', { signal: signal ?? undefined });
	}
	const info: Record<string, string | undefined> = {
		GitBranch: peer.status.branch,
		GitCommit: peer.status.sunnypilot_commit,
		Version: peer.status.version
	};
	return (
		await Promise.all(
			(keys.length ? keys : Object.keys(all)).map(async (key) => {
				let raw = all[key];
				let type = types[index.get(key) ?? ''] ?? 'String';
				if (key === 'OSMDownloadProgress') {
					raw = maps?.progress == null ? null : JSON.stringify(maps.progress);
					type = 'Json';
				} else if (Object.hasOwn(info, key)) raw = info[key];
				else if (!Object.hasOwn(all, key)) {
					try {
						const param = await request<{ value: Value; meta?: { type?: string } }>(
							peer,
							'/params/' + encodeURIComponent(key),
							{ signal: signal ?? undefined }
						);
						raw = param.value;
						type =
							key === 'OsmLocal' || key === 'OsmDbUpdatesCheck'
								? 'Bool'
								: (types[param.meta?.type ?? ''] ?? type);
					} catch (error) {
						if (error instanceof DeviceError && [403, 404].includes(error.status)) return null;
						throw error;
					}
				}
				if (raw === undefined) return null;
				const value =
					type === 'Bool' && typeof raw === 'string' ? /^(1|true|on|yes)$/i.test(raw) : raw;
				return { key, type, value: encodeParamValue({ key, type, value }) };
			})
		)
	).filter(Boolean);
}

const actions: Record<string, string> = {
	DoReboot: 'reboot',
	DoShutdown: 'poweroff',
	Mapd_ClearCache: 'delete_maps',
	OsmDbUpdatesCheck: 'osm_update',
	ResetCalibration: 'reset_calibration'
};

async function write(peer: Peer, input: Request) {
	const changes: { key: string; value: string; is_compressed?: boolean }[] = await input.json();
	for (const change of changes) {
		const { key } = change;
		const path = '/params/' + encodeURIComponent(key);
		const value = change.is_compressed
			? await decodeCompressedJson<unknown>(change.value)
			: new TextDecoder().decode(Uint8Array.from(atob(change.value), (c) => c.charCodeAt(0)));
		const action = actions[key];
		if (action && (value === '1' || value === 'true')) {
			await request(peer, '/actions/' + action, { method: 'POST', signal: input.signal });
			continue;
		}
		const result = await request<{ value: Value }>(peer, path, {
			method: 'PUT',
			body: { value },
			signal: input.signal
		});
		// Command params can be consumed by the device before they can be read back.
		if (
			[
				'ModelManager_DownloadIndex',
				'ModelManager_ClearCache',
				'ModelManager_LastSyncTime'
			].includes(key)
		)
			continue;
		const kind = getSettings(await schema(peer)).find((item) => item.key === key)?.type;
		const equal = (actual: Value) => {
			const wanted = typeof value === 'object' ? JSON.stringify(value) : String(value);
			const normalized = (v: string) =>
				/^(true|false)$/i.test(v) ? (v.toLowerCase() === 'true' ? '1' : '0') : v;
			if (typeof actual === 'string' && /^[{[]/.test(actual) && /^[{[]/.test(wanted)) {
				try {
					return JSON.stringify(JSON.parse(actual)) === JSON.stringify(JSON.parse(wanted));
				} catch {
					return false;
				}
			}
			if (actual === null) return false;
			if (normalized(String(actual)) === normalized(wanted)) return true;
			return (
				(kind === 'float' || kind === 'int') &&
				String(actual).trim() !== '' &&
				wanted.trim() !== '' &&
				Number.isFinite(Number(actual)) &&
				Number(actual) === Number(wanted)
			);
		};
		if (equal(result.value)) continue;
		let confirmed = false;
		for (const ms of [100, 250, 500, 900]) {
			await new Promise((resolve) => setTimeout(resolve, ms));
			const updated = await request<{ value: Value }>(peer, path, { signal: input.signal });
			if (equal(updated.value)) {
				confirmed = true;
				break;
			}
		}
		if (!confirmed) throw new DeviceError('write_unconfirmed', 409);
	}
	return reply({ ok: true });
}

export async function dispatch(input: Request) {
	const url = new URL(input.url);
	const path = url.pathname
		.replace(/^\/v\d+(?=\/)/, '')
		.split('/')
		.filter(Boolean)
		.map(decodeURIComponent);
	const [area, id = '', resource] = path;
	try {
		if (area === 'users' && resource === 'devices' && input.method === 'GET') {
			return reply({ items: listPeers().map(deviceRecord) });
		}
		const peer = getPeer(id);
		if (area === 'device' && !resource) {
			if (input.method === 'PATCH') {
				const { alias } = await input.json();
				rename(peer, alias || undefined);
			}
			if (input.method === 'DELETE') {
				try {
					await request(peer, '/clients/' + encodeURIComponent(peer.clientId), {
						method: 'DELETE'
					});
				} catch (error) {
					if (!(error instanceof DeviceError && [401, 404].includes(error.status))) throw error;
				}
				forget(peer);
				metadata.delete(id);
				return new Response(null, { status: 204 });
			}
			return reply(deviceRecord(peer));
		}
		if (area === 'ws' && resource === 'message') {
			const service = url.searchParams.get('service');
			const status = await request<Status>(peer, '/status', { signal: input.signal });
			peer.status = status;
			if (service === 'deviceState')
				return reply({
					deviceState: { started: status.onroad, deviceType: status.device_type ?? status.model }
				});
			if (service === 'selfdriveState')
				return reply({ selfdriveState: { enabled: status.engaged } });
			if (service === 'selfdriveStateSP')
				return reply({ selfdriveStateSP: { mads: { enabled: false } } });
		}
		if (area === 'settings') {
			if (input.method === 'POST' && !resource) return await write(peer, input);
			if (resource === 'paramsMetadata') {
				return reply({ local_schema: convertSchema(await schema(peer)) });
			}
			if (resource === 'values')
				return reply({
					items: await values(peer, url.searchParams.getAll('paramKeys'), input.signal)
				});
			if (!resource) {
				const settings = getSettings(await schema(peer));
				return reply({
					items: settings.map((item) => ({
						key: item.key,
						type: types[item.type] ?? 'String',
						readonly: item.readonly || item.blocked,
						default_value: encodeParamValue({
							key: item.key,
							type: types[item.type] ?? 'String',
							value: item.default
						})
					}))
				});
			}
		}
		return reply({ detail: 'unsupported_sunnyconf_endpoint' }, 404);
	} catch (error) {
		if (input.signal.aborted) throw error;
		return reply(
			{ detail: error instanceof DeviceError ? error.message : 'sunnyconf_unreachable' },
			error instanceof DeviceError ? error.status : 503
		);
	}
}
