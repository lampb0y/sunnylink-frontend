<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { deviceState } from '$lib/stores/device.svelte';
	import { DeviceError, getPeer } from '$lib/sunnyconf/connection';
	import { cameras, listDrives, loadVideo, type Camera, type Drive } from '$lib/sunnyconf/drives';
	import { locale, t } from '$lib/sunnyconf/i18n.svelte';

	let deviceId = $derived(deviceState.selectedDeviceId);
	let drives = $state<Drive[]>([]);
	let indexing = $state(false);
	let listLoading = $state(false);
	let listError = $state('');
	let listRevision = $state(0);
	let route = $state('');
	let drive = $derived(drives.find((item) => item.route === route));
	let segment = $state<number | undefined>();
	let camera = $state<Camera>('q');
	let videoRevision = $state(0);
	let playbackError = $state(false);
	let videoLoading = $state(false);
	let videoError = $state('');
	let videoUrl = $state('');

	function errorMessage(error: unknown, kind: 'list' | 'video') {
		if (error instanceof DeviceError) {
			if (error.status === 401 || error.status === 403) {
				return 'The device rejected the pairing credentials. Pair the device again.';
			}
			if (error.status === 404 && error.message !== 'device_not_paired') {
				return kind === 'list'
					? 'This SunnyConf version does not provide the recordings API.'
					: 'Video is unavailable for this segment and camera.';
			}
		}
		return kind === 'list'
			? 'Could not load recordings. Check the device connection and try again.'
			: 'Could not load video. Check the device connection and try again.';
	}

	function driveLabel(item: Drive) {
		return item.start_unix > 0
			? new Date(item.start_unix * 1000).toLocaleString(locale.language === 'zh' ? 'zh-CN' : 'en')
			: item.route;
	}

	$effect(() => {
		const id = deviceId;
		void listRevision;
		const controller = new AbortController();
		drives = [];
		route = '';
		segment = undefined;
		indexing = false;
		listError = '';
		listLoading = !!id;
		if (!id) return;

		async function refresh(id: string) {
			try {
				const result = await listDrives(getPeer(id), controller.signal);
				if (controller.signal.aborted) return;
				drives = result.drives;
				indexing = !!result.indexing?.running;
			} catch (error) {
				if (!controller.signal.aborted) listError = errorMessage(error, 'list');
			} finally {
				if (!controller.signal.aborted) listLoading = false;
			}
		}

		void refresh(id);
		return () => controller.abort();
	});

	$effect(() => {
		const id = deviceId;
		const selectedDrive = drive;
		const selectedSegment = segment;
		const selectedCamera = camera;
		void videoRevision;
		videoUrl = '';
		videoLoading = false;
		videoError = '';
		playbackError = false;
		if (!id || !selectedDrive || selectedSegment === undefined) return;

		const controller = new AbortController();
		let url = '';
		videoLoading = true;

		async function load(id: string, drive: Drive, segment: number) {
			try {
				const video = await loadVideo(
					getPeer(id),
					drive,
					selectedCamera,
					segment,
					controller.signal
				);
				if (controller.signal.aborted) return;
				url = URL.createObjectURL(video);
				videoUrl = url;
			} catch (error) {
				if (!controller.signal.aborted) videoError = errorMessage(error, 'video');
			} finally {
				if (!controller.signal.aborted) videoLoading = false;
			}
		}

		void load(id, selectedDrive, selectedSegment);
		return () => {
			controller.abort();
			if (url) URL.revokeObjectURL(url);
		};
	});
</script>

<div class="mx-auto max-w-2xl space-y-5 px-4 py-6">
	<PageHeader title={t('Drive recordings')} backLabel={t('Dashboard')} backHref="/dashboard" />

	<section
		class="space-y-4 rounded-xl border border-[var(--sl-border)] bg-[var(--sl-bg-surface)] p-4"
	>
		<button class="btn btn-outline btn-sm" onclick={() => listRevision++} disabled={listLoading}>
			{t('Refresh recordings')}
		</button>
		{#if listLoading}
			<p role="status">{t('Loading recordings…')}</p>
		{:else if listError}
			<p role="alert">{t(listError)}</p>
		{:else}
			{#if indexing}
				<p role="status">
					{t('The device is indexing recordings. Refresh to see newly indexed trips.')}
				</p>
			{/if}
			{#if drives.length === 0}
				{#if !indexing}<p>{t('No drive recordings found.')}</p>{/if}
			{:else}
				<div class="grid gap-1">
					<label for="drive-trip">{t('Trip')}</label>
					<select
						id="drive-trip"
						class="select w-full"
						bind:value={route}
						onchange={(event) => {
							segment = drives.find((item) => item.route === event.currentTarget.value)?.segs[0];
						}}
					>
						<option value="" disabled>{t('Select a trip')}</option>
						{#each drives as item (item.route)}
							<option value={item.route}>{driveLabel(item)}</option>
						{/each}
					</select>
				</div>
			{/if}
		{/if}

		{#if drive?.segs.length}
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="grid gap-1">
					<label for="drive-segment">{t('Segment')}</label>
					<select id="drive-segment" class="select w-full" bind:value={segment}>
						{#each drive.segs as number (number)}
							<option value={number}>{t('Segment {number}', { number: number + 1 })}</option>
						{/each}
					</select>
				</div>
				<div class="grid gap-1">
					<label for="drive-camera">{t('Camera')}</label>
					<select id="drive-camera" class="select w-full" bind:value={camera}>
						{#each Object.entries(cameras) as [value, label] (value)}
							<option {value}>{t(label)}</option>
						{/each}
					</select>
				</div>
			</div>
			{#if videoLoading}
				<p role="status">{t('Loading video…')}</p>
			{:else if videoError}
				<p role="alert">{t(videoError)}</p>
				<button class="btn btn-outline btn-sm" onclick={() => videoRevision++}
					>{t('Retry video')}</button
				>
			{:else if videoUrl}
				{#if playbackError}
					<p role="status">
						{t('This browser could not play this video. You can still download the MP4.')}
					</p>
				{:else}
					<!-- Device recordings do not include caption tracks. -->
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						class="aspect-video w-full rounded-lg bg-black"
						controls
						playsinline
						src={videoUrl}
						onerror={() => (playbackError = true)}
					></video>
				{/if}
				<a
					class="btn btn-primary"
					href={videoUrl}
					download={drive.route + '-' + camera + '-' + segment + '.mp4'}
				>
					{t('Download MP4')}
				</a>
			{/if}
		{/if}
	</section>
</div>
