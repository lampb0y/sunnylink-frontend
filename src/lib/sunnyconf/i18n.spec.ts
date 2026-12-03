import { afterEach, expect, it } from 'vitest';
import { setLanguage, settingOptionLabel, t } from './i18n.svelte';

afterEach(() => setLanguage('zh'));

it('translates display options while preserving English and unrelated units', () => {
	setLanguage('zh');
	expect(t('Brightness & Timeout')).toBe('亮度与超时');
	expect(settingOptionLabel('OnroadScreenOffBrightness', 'Auto (Default)')).toBe('自动（默认）');
	expect(settingOptionLabel('OnroadScreenOffTimer', '15s')).toBe('15 秒');
	expect(settingOptionLabel('ScreenSaverTimeout', '5 m')).toBe('5 分钟');
	expect(settingOptionLabel('AnotherSetting', '5 m')).toBe('5 m');

	setLanguage('en');
	expect(settingOptionLabel('OnroadScreenOffBrightness', 'Auto (Default)')).toBe('Auto (Default)');
	expect(settingOptionLabel('ScreenSaverTimeout', '5 m')).toBe('5 m');
});

it('translates device-provided instructions and preserves their English text', () => {
	const navigation =
		'Turn-by-turn navigation with a route map. Set a destination from comma connect.';
	const testMode =
		'Replaces normal lateral control with a deterministic test sequence. NOT for road use.';
	setLanguage('zh');
	expect(t(navigation)).toContain('在 comma connect 中设置目的地');
	expect(t(testMode)).toContain('禁止在公共道路上使用');
	expect(settingOptionLabel('MaxTimeOffroad', '5h')).toBe('5 小时');

	setLanguage('en');
	expect(t(navigation)).toBe(navigation);
	expect(t(testMode)).toBe(testMode);
	expect(settingOptionLabel('MaxTimeOffroad', '5h')).toBe('5h');
});
