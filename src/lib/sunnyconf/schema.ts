import type { PanelSection, Rule, SchemaItem, SettingsSchema, SubPanel } from '$lib/types/schema';

export interface Setting {
	key: string;
	type: string;
	title?: string;
	description?: string;
	details?: string;
	default?: string | null;
	options?: [string, string][];
	min?: number | null;
	max?: number | null;
	step?: number | null;
	unit?: SchemaItem['unit'] | null;
	title_param_suffix?: SchemaItem['title_param_suffix'];
	order?: number;
	section?: string;
	section_description?: string;
	readonly?: boolean;
	blocked?: boolean;
	offroad_only?: boolean;
	enablement?: Rule[];
	visible_when?: Rule[];
}

interface Group {
	id: string;
	title: string;
	icon: string;
	description?: string;
	params: Setting[];
	sub_panels?: {
		id: string;
		label: string;
		section?: string;
		section_description?: string;
		trigger?: Rule;
		order?: number;
		params: Setting[];
	}[];
}

export interface DeviceSchema {
	schema_version: string | number;
	groups: Group[];
	capabilities?: SettingsSchema['capabilities'];
	capability_labels?: Record<string, string>;
}

export const getSettings = (schema: DeviceSchema) =>
	schema.groups.flatMap((group) => [
		...group.params,
		...(group.sub_panels ?? []).flatMap((panel) => panel.params)
	]);

export function convertSchema(schema: DeviceSchema): SettingsSchema {
	const item = (setting: Setting): SchemaItem => ({
		key: setting.key,
		widget:
			setting.type === 'bool'
				? 'toggle'
				: setting.options?.length || setting.min != null
					? 'option'
					: 'info',
		title: setting.title,
		description: setting.description,
		details: setting.details,
		options: setting.options?.length
			? setting.options.map(([value, label]) => ({
					value:
						value !== '' && ['int', 'enum'].includes(setting.type) && Number.isFinite(Number(value))
							? Number(value)
							: value,
					label
				}))
			: undefined,
		min: setting.min ?? undefined,
		max: setting.max ?? undefined,
		step: setting.step ?? undefined,
		unit: setting.unit ?? undefined,
		visibility: setting.visible_when,
		enablement: setting.offroad_only
			? [...(setting.enablement ?? []), { type: 'offroad_only' }]
			: setting.enablement,
		blocked: setting.blocked || setting.readonly,
		title_param_suffix: setting.title_param_suffix
	});
	const panels = schema.groups.map((group, index) => {
		const sections = new Map<string, PanelSection>();
		function section(title = '', description?: string, order = 0) {
			let result = sections.get(title);
			if (!result) {
				result = { id: title || group.id, title, description, order, items: [], sub_panels: [] };
				sections.set(title, result);
			}
			return result;
		}
		for (const setting of group.params) {
			section(setting.section, setting.section_description, setting.order).items.push(
				item(setting)
			);
		}
		for (const panel of group.sub_panels ?? []) {
			const trigger = panel.trigger;
			const mapped: SubPanel = {
				id: panel.id,
				label: panel.label,
				trigger_key: trigger?.type === 'param' ? trigger.key : '',
				trigger_condition: trigger,
				items: panel.params.map(item)
			};
			section(panel.section, panel.section_description, panel.order).sub_panels?.push(mapped);
		}
		const split = sections.size > 1 || !sections.has('');
		return {
			id: group.id,
			label: group.title,
			icon: group.icon,
			description: group.description,
			order: index,
			remote_configurable: true,
			sections: split
				? [...sections.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
				: undefined,
			items: split ? undefined : sections.get('')?.items,
			sub_panels: split ? undefined : sections.get('')?.sub_panels
		};
	});
	const vehicle = schema.groups.find((group) => group.id === 'vehicle');
	const brand = schema.capabilities?.brand;
	const vehicle_settings =
		vehicle && brand
			? {
					[brand]: {
						title: vehicle.title,
						description: vehicle.description,
						items: vehicle.params.map(item)
					}
				}
			: {};
	return {
		schema_version: String(schema.schema_version),
		panels,
		vehicle_settings,
		capabilities: schema.capabilities,
		capability_labels: schema.capability_labels
	};
}
