import { listPeers } from '$lib/sunnyconf/connection';
import { deviceRecord } from '$lib/sunnyconf/transport';
import type { LayoutLoad } from './$types';
import type { DeviceAuthResponseModel } from '../sunnylink/types';

export type DeviceFetchError = 'auth_expired' | 'api_error' | null;
export type DeviceFetchResult = {
	devices: DeviceAuthResponseModel[];
	pairedList: { device_id?: string; created_at?: string | number; updated_at?: string | number }[];
	error: DeviceFetchError;
};

export const load: LayoutLoad = ({ depends }) => {
	depends('app:devices');
	const records = listPeers().map(deviceRecord);
	let selected: string | null = null;
	try {
		selected = localStorage.getItem('selectedDeviceId');
	} catch {
		/* Storage is optional. */
	}
	return {
		streamed: {
			deviceResult: Promise.resolve<DeviceFetchResult>({
				devices: records.filter((record) => record.device_id === selected),
				pairedList: records,
				error: null
			})
		}
	};
};
