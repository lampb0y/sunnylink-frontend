import { routeHref } from '$lib/sunnyconf/navigation';
import { redirect } from '@sveltejs/kit';

export const load = () => redirect(307, routeHref('/dashboard/devices')!);
