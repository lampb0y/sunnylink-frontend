import adapter from '@sveltejs/adapter-static';

const config = {
	kit: {
		router: { type: 'hash' },
		adapter: adapter({
			pages: 'build',
			assets: 'build',
			// All routes are handled by the client-side shell.
			fallback: 'index.html',
			precompress: false
		}),
		// Use the base path from CI (BASE_PATH=/sunnylink-frontend)
		paths: {
			base: process.env.BASE_PATH || ''
		}
	}
};

export default config;
