import { expect, it } from 'vitest';
import type { SettingsSchema } from '$lib/types/schema';
import { searchSchemaItems, searchSettings } from './search';

it('finds the same schema and legacy setting by Chinese title or English key', () => {
	const key = 'BlinkerPauseLateralControl';
	const title = 'Pause Lateral Control with Blinker';
	const schema: SettingsSchema = {
		schema_version: '1',
		panels: [
			{
				id: 'steering',
				label: 'Steering',
				icon: 'steering',
				order: 1,
				remote_configurable: true,
				items: [{ key, title, widget: 'toggle' }]
			}
		],
		vehicle_settings: {}
	};
	const legacy = [{ key, label: title, description: '', category: 'steering' as const }];

	for (const query of ['转向灯', '横向', key]) {
		expect(searchSchemaItems(query, schema)[0]?.item.key).toBe(key);
		expect(searchSettings(query, legacy)[0]?.setting.key).toBe(key);
	}
});
