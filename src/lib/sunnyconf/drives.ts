import { DeviceError, request, requestResponse, type Peer } from './connection';

export const cameras = {
	q: 'Road (standard)',
	road: 'Road (HD)',
	wide: 'Wide road (HD)',
	driver: 'Driver (HD)'
} as const;

export type Camera = keyof typeof cameras;
export interface Drive {
	route: string;
	start_unix: number;
	segs: number[];
}

export function listDrives(peer: Peer, signal: AbortSignal) {
	return request<{ drives: Drive[]; indexing?: { running?: boolean } }>(peer, '/drives', {
		signal
	});
}

export async function loadVideo(
	peer: Peer,
	drive: Drive,
	camera: Camera,
	segment: number,
	signal: AbortSignal
) {
	if (
		!/^[0-9a-f]{8}--[0-9a-f]{10}$/.test(drive.route) ||
		!Number.isSafeInteger(segment) ||
		segment < 0
	) {
		throw new DeviceError('invalid_segment', 400);
	}
	const response = await requestResponse(
		peer,
		`/drives/${drive.route}/video/${camera}/${segment}.mp4`,
		{
			// Allow time for a cold remux and HD transfer without extending the JSON request timeout.
			signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)])
		}
	);
	if (!response.ok) throw new DeviceError('video_request_failed', response.status);
	const blob = await response.blob();
	if (blob.size === 0 || blob.type !== 'video/mp4') throw new DeviceError('invalid_video', 502);
	return blob;
}
