import { goto as navigate } from '$app/navigation';

export const singleFile = import.meta.env.VITE_SINGLE_FILE === '1';
const virtualOrigin = 'https://sunnylink.invalid';

export function routeHref(path: string | undefined) {
	if (!path) return path;
	if (path.startsWith('/')) return '#' + path;
	if (path.startsWith('#') && !path.startsWith('#/')) return '#/' + path;
	return path;
}

export function routeUrl(url: URL) {
	return new URL(url.hash.slice(1) || '/', virtualOrigin);
}

export function goto(path: string | URL, options?: Parameters<typeof navigate>[1]) {
	const url = new URL(path, virtualOrigin);
	if (url.origin === virtualOrigin)
		return navigate('#' + url.pathname + url.search + url.hash, options);
	return navigate(path, options);
}
