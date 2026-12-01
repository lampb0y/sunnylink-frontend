import { browser } from '$app/environment';
import { goto } from '$lib/sunnyconf/navigation';

export const getIdToken = async () => (browser ? 'local-session' : undefined);
export const localSession = browser ? { getIdToken } : undefined;

// The dashboard is available immediately. Each device authenticates independently
// in the LAN transport, with the bearer issued by that C4.
class Session {
	loading = false;
	isAuthenticated = true;
	isSigningIn = false;
	sessionExpired = $state(false);
	profile: { name?: string; email?: string; picture?: string } = { name: 'SunnyConf' };

	signIn() {
		return goto('/dashboard/devices');
	}
	async refreshSession() {
		return browser;
	}
	validateSessionQuiet() {}
}
export const authState = new Session();
