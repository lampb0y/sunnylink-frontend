import { redirect } from '@sveltejs/kit';
import { listPeers } from '$lib/sunnyconf/connection';
import type { PageLoad } from './$types';

export const load: PageLoad = () => {
	if (listPeers().length > 0) redirect(307, '#/dashboard');
};
