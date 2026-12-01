import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build as bundle } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(root, 'build');
const out = resolve(root, 'build-offline');
const buildApp = process.argv[2] !== '--pack-only';

if (buildApp) {
	execFileSync(
		process.execPath,
		['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'runner'],
		{
			cwd: root,
			env: { ...process.env, VITE_SINGLE_FILE: '1', BASE_PATH: '' },
			stdio: 'inherit'
		}
	);
}

const html = await readFile(resolve(source, 'index.html'), 'utf8');
const boot = html.match(/<script>\s*([\s\S]+?)<\/script>/)?.[1];
if (!boot || [...boot.matchAll(/import\("\/[^"]+\.js"\)/g)].length !== 2) {
	throw new Error('Expected the SvelteKit client bootstrap');
}
const imagePaths = ['comma_3x.png', 'comma_four.png', 'landing-dashboard.png', 'pwa-icon-180.png'];
const images = new Map(
	await Promise.all(
		imagePaths.map(async (filename) => {
			const data = await readFile(resolve(source, filename));
			return ['/' + filename, 'data:image/png;base64,' + data.toString('base64')];
		})
	)
);
const entry = resolve(source, '.single-file-entry.js');
const result = await bundle({
	configFile: false,
	publicDir: false,
	base: './',
	plugins: [
		{
			name: 'sunnylink-offline-inline',
			resolveId(id) {
				if (id === entry) return entry;
			},
			load(id) {
				if (id !== entry) return;
				return boot
					.replaceAll(
						/import\("(\/[^"]+\.js)"\)/g,
						(_, file) => 'import(' + JSON.stringify(resolve(source, '.' + file)) + ')'
					)
					.replace(/(__sveltekit_\w+)\s*=/, 'globalThis.$1 =')
					.replace(
						'document.currentScript.parentElement',
						"document.getElementById('sunnylink-app')"
					);
			},
			transform(code, id) {
				if (!id.startsWith(source + '/_app/')) return;
				// The route chunks and their CSS are all present in this document.
				let updated = code.replace(
					/^const __vite__mapDeps=.*?;\n/m,
					'const __vite__mapDeps = () => [];\n'
				);
				for (const [path, data] of images)
					updated = updated.replaceAll(JSON.stringify(path), JSON.stringify(data));
				return updated === code ? undefined : updated;
			}
		}
	],
	build: {
		write: false,
		minify: false,
		modulePreload: false,
		rollupOptions: { input: entry, output: { inlineDynamicImports: true } }
	}
});
const chunks = (Array.isArray(result) ? result : [result]).flatMap((item) => item.output);
const script = chunks.find((item) => item.type === 'chunk' && item.isEntry)?.code;
if (!script || chunks.length !== 1) throw new Error('Expected a single offline application script');

const cssDir = resolve(source, '_app/immutable/assets');
const css = (
	await Promise.all(
		(await readdir(cssDir))
			.filter((file) => file.endsWith('.css'))
			.sort()
			.map((file) => readFile(resolve(cssDir, file), 'utf8'))
	)
).join('\n');
const fontLicense = await readFile(resolve(root, 'src/lib/assets/audiowide-OFL.txt'), 'utf8');
const start = html
	.replace(/<!doctype html>/i, (doctype) => doctype + '\n<!--\n' + fontLicense + '\n-->')
	.replace(/<link\b[^>]+rel="(?:modulepreload|manifest)"[^>]*>\s*/g, '')
	.replaceAll('/pwa-icon-180.png', () => images.get('/pwa-icon-180.png'))
	.replace(
		'</head>',
		() => '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>\n</head>'
	)
	.replace('<div style="display: contents">', '<div id="sunnylink-app" style="display: contents">')
	.replace(
		/<script>\s*[\s\S]+?<\/script>/,
		() => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>'
	);
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'SunnyLink-Offline.html'), start);
console.log('Wrote build-offline/SunnyLink-Offline.html');
