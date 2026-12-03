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
