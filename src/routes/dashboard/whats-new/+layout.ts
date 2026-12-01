import { routeHref } from '$lib/sunnyconf/navigation';
import { redirect } from '@sveltejs/kit';
import { FEATURES } from '$lib/config/features';

export function load() {
	if (!FEATURES.whatsNewRoute) {
		throw redirect(302, routeHref('/dashboard')!);
	}
}
