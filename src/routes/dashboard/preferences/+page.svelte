<script lang="ts">
	import { preferences } from '$lib/stores/preferences.svelte';
	import { schemaState } from '$lib/stores/schema.svelte';
	import { deviceState } from '$lib/stores/device.svelte';
	import { pendingChanges } from '$lib/stores/pendingChanges.svelte';
	import { browser } from '$app/environment';
	import SelectDropdown from '$lib/components/SelectDropdown.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { locale, setLanguage, t } from '$lib/sunnyconf/i18n.svelte';
	import { toast } from 'svelte-sonner';

	const isDev =
		import.meta.env.DEV || (browser && localStorage.getItem('debug_override') === 'true');

	function clearSchemaCache() {
		const deviceId = deviceState.selectedDeviceId;
		if (deviceId) {
			schemaState.clearCache(deviceId);
			toast.success(t('Schema cache cleared. Will re-fetch on next page load.'));
		} else {
			toast.error(t('No device selected.'));
		}
	}

	function clearPendingChanges() {
		const deviceId = deviceState.selectedDeviceId;
		if (deviceId) {
			pendingChanges.clearAll(deviceId);
			toast.success(t('Pending changes cleared.'));
		} else {
			toast.error(t('No device selected.'));
		}
	}

	function clearAllLocalData() {
		if (browser) {
			const keysToRemove: string[] = [];
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (
					key?.startsWith('sunnylink_schema_') ||
					key?.startsWith('sunnylink_pending_') ||
					key?.startsWith('sunnylink_values_') ||
					key?.startsWith('sunnylink_carlist_')
				) {
					keysToRemove.push(key);
				}
			}
			for (const key of keysToRemove) {
				localStorage.removeItem(key);
			}
			toast.success(`Cleared ${keysToRemove.length} cached entries.`);
		}
	}
</script>

<div class="mx-auto w-full max-w-2xl space-y-6 xl:max-w-3xl">
	<div class="px-4">
		<h2 class="text-[24px] leading-[32px] font-medium tracking-[-0.16px] text-[var(--sl-text-1)]">
			{t('Preferences')}
		</h2>
		<p class="mt-1 text-[0.8125rem] font-[450] text-[var(--sl-text-2)]">
			{t('Manage your local interface settings. These preferences are stored in your browser.')}
		</p>
	</div>

	<div class="px-4">
		<p class="text-[0.9375rem] font-medium text-[var(--sl-text-1)]">{t('Appearance')}</p>
		<p class="mt-0.5 text-[0.8125rem] font-[450] text-[var(--sl-text-2)]">
			{t('Theme and visual preferences')}
		</p>
	</div>
	<div
		class="overflow-hidden rounded-xl border border-[var(--sl-border)] bg-[var(--sl-bg-surface)]"
	>
		<div class="flex items-center justify-between border-b border-[var(--sl-border)] px-4 py-3.5">
			<label for="sunnylink-language" class="text-[0.8125rem] font-medium">{t('Language')}</label>
			<select
				id="sunnylink-language"
				class="select select-sm"
				value={locale.language}
				onchange={(event) => setLanguage(event.currentTarget.value === 'en' ? 'en' : 'zh')}
			>
				<option value="zh">简体中文</option>
				<option value="en">English</option>
			</select>
		</div>

		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<p class="text-[0.8125rem] font-medium text-[var(--sl-text-1)]">{t('Theme')}</p>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Choose your preferred color scheme')}
				</p>
			</div>
			<ThemeToggle />
		</div>
	</div>

	<div class="px-4">
		<p class="text-[0.9375rem] font-medium text-[var(--sl-text-1)]">{t('Display')}</p>
		<p class="mt-0.5 text-[0.8125rem] font-[450] text-[var(--sl-text-2)]">
			{t('Page behavior and information display')}
		</p>
	</div>
	<div
		class="overflow-hidden rounded-xl border border-[var(--sl-border)] bg-[var(--sl-bg-surface)]"
	>
		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<label
					for="pref-device-online-help"
					class="cursor-pointer text-[0.8125rem] font-medium text-[var(--sl-text-1)]"
					>{t('Device Connection Help')}</label
				>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Show the explanation modal when visiting settings')}
				</p>
			</div>
			<input
				id="pref-device-online-help"
				type="checkbox"
				class="sr-only"
				bind:checked={preferences.showDeviceOnlineHelp}
			/>
			<label
				for="pref-device-online-help"
				class="relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200"
				class:bg-primary={preferences.showDeviceOnlineHelp}
				class:bg-[var(--sl-toggle-off)]={!preferences.showDeviceOnlineHelp}
				aria-hidden="true"
			>
				<span
					class="absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200"
					class:translate-x-[18px]={preferences.showDeviceOnlineHelp}
				></span>
			</label>
		</div>

		<div class="mx-4 border-b border-[var(--sl-border-muted)]"></div>

		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<label
					for="pref-legacy-banner"
					class="cursor-pointer text-[0.8125rem] font-medium text-[var(--sl-text-1)]"
					>{t('Legacy Device Banner')}</label
				>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Show the top banner when this device runs legacy sunnylink')}
				</p>
			</div>
			<input
				id="pref-legacy-banner"
				type="checkbox"
				class="sr-only"
				bind:checked={preferences.showLegacyBanner}
			/>
			<label
				for="pref-legacy-banner"
				class="relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200"
				class:bg-primary={preferences.showLegacyBanner}
				class:bg-[var(--sl-toggle-off)]={!preferences.showLegacyBanner}
				aria-hidden="true"
			>
				<span
					class="absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200"
					class:translate-x-[18px]={preferences.showLegacyBanner}
				></span>
			</label>
		</div>
	</div>

	<div class="px-4">
		<p class="text-[0.9375rem] font-medium text-[var(--sl-text-1)]">{t('Data')}</p>
		<p class="mt-0.5 text-[0.8125rem] font-[450] text-[var(--sl-text-2)]">
			{t('Manage cached data and local storage')}
		</p>
	</div>
	<div
		class="overflow-hidden rounded-xl border border-[var(--sl-border)] bg-[var(--sl-bg-surface)]"
	>
		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<p class="text-[0.8125rem] font-medium text-[var(--sl-text-1)]">
					{t('Clear Schema Cache')}
				</p>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Force re-fetch of settings schema from device')}
				</p>
			</div>
			<button
				class="rounded-lg border border-[var(--sl-border)] px-3 py-1.5 text-[0.75rem] font-medium text-[var(--sl-text-2)] transition-colors hover:bg-[var(--sl-bg-subtle)] hover:text-[var(--sl-text-1)]"
				onclick={clearSchemaCache}
			>
				{t('Clear')}
			</button>
		</div>

		<div class="mx-4 border-b border-[var(--sl-border-muted)]"></div>

		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<p class="text-[0.8125rem] font-medium text-[var(--sl-text-1)]">
					{t('Clear Pending Changes')}
				</p>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Remove all pending settings changes for current device')}
				</p>
			</div>
			<button
				class="rounded-lg border border-[var(--sl-border)] px-3 py-1.5 text-[0.75rem] font-medium text-[var(--sl-text-2)] transition-colors hover:bg-[var(--sl-bg-subtle)] hover:text-[var(--sl-text-1)]"
				onclick={clearPendingChanges}
			>
				{t('Clear')}
			</button>
		</div>

		<div class="mx-4 border-b border-[var(--sl-border-muted)]"></div>

		<div class="flex items-center justify-between px-4 py-3.5">
			<div>
				<p class="text-[0.8125rem] font-medium text-[var(--sl-text-1)]">
					{t('Clear All Cached Data')}
				</p>
				<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
					{t('Remove all cached schemas, values, and pending changes')}
				</p>
			</div>
			<button
				class="rounded-lg border border-red-500/30 px-3 py-1.5 text-[0.75rem] font-medium text-red-400 transition-colors hover:bg-red-500/10"
				onclick={clearAllLocalData}
			>
				{t('Clear All')}
			</button>
		</div>
	</div>

	{#if isDev}
		<div class="px-4">
			<p class="text-[0.9375rem] font-medium text-[var(--sl-text-1)]">{t('Developer')}</p>
			<p class="mt-0.5 text-[0.8125rem] font-[450] text-[var(--sl-text-2)]">
				{t('Debug tools and diagnostics')}
			</p>
		</div>
		<div
			class="overflow-hidden rounded-xl border border-[var(--sl-border)] bg-[var(--sl-bg-surface)]"
		>
			<div class="flex items-center justify-between px-4 py-3.5">
				<div>
					<label
						for="pref-debug-mode"
						class="cursor-pointer text-[0.8125rem] font-medium text-[var(--sl-text-1)]"
						>{t('Debug Mode')}</label
					>
					<p class="mt-0.5 text-[0.75rem] text-[var(--sl-text-2)]">
						{t('Show setting keys instead of labels')}
					</p>
				</div>
				<input
					id="pref-debug-mode"
					type="checkbox"
					class="sr-only"
					bind:checked={preferences.debugMode}
				/>
				<label
					for="pref-debug-mode"
					class="relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200"
					class:bg-primary={preferences.debugMode}
					class:bg-[var(--sl-toggle-off)]={!preferences.debugMode}
					aria-hidden="true"
				>
					<span
						class="absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200"
						class:translate-x-[18px]={preferences.debugMode}
					></span>
				</label>
			</div>
		</div>
	{/if}
</div>
