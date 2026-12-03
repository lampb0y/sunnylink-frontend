<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { LocateFixed, Radio, X } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { goto, singleFile } from '$lib/sunnyconf/navigation';
	import { deviceState } from '$lib/stores/device.svelte';
	import {
		DeviceError,
		listPeers,
		localAddress,
		pair,
		reconnect,
		type Peer
	} from '$lib/sunnyconf/connection';
	import { discoverDevice } from '$lib/sunnyconf/discovery';
	import { t } from '$lib/sunnyconf/i18n.svelte';
	import { portal } from '$lib/utils/portal';

	let { open = $bindable(false) }: { open: boolean } = $props();

	let address = $state('');
	let addressEdited = $state(false);
	let pin = $state('');
	let pending = $state(false);
	let error = $state('');
	let savedPeers = $state<Peer[]>([]);
	let discoveryState = $state<'searching' | 'found' | 'not_found'>('searching');
	let discovery: AbortController | undefined;
	let pageOrigin = $state('');

	async function search() {
		discovery?.abort();
		const controller = new AbortController();
		discovery = controller;
		discoveryState = 'searching';
		const origin = await discoverDevice(window.location.hostname, savedPeers, controller.signal);
		if (controller.signal.aborted) return;
		discoveryState = origin ? 'found' : 'not_found';
		if (origin && !addressEdited) address = origin;
	}

	function searchAgain() {
		addressEdited = false;
		void search();
	}

	$effect(() => {
		if (!open) return;
		savedPeers = listPeers();
		address = '';
		addressEdited = false;
		pin = '';
		error = '';
		if (singleFile) {
			try {
				pageOrigin = localAddress(window.location.origin, false);
			} catch {
				pageOrigin = '';
			}
			address = pageOrigin;
			return;
		}
		untrack(() => void search());
		return () => discovery?.abort();
	});

	async function activate(connect: () => Promise<Peer>, previous?: Peer) {
		if (pending) return;
		discovery?.abort();
		if (discoveryState === 'searching') discoveryState = 'not_found';
		pending = true;
		error = '';
		try {
			const device = await connect();
			deviceState.setSelectedDevice(device.id);
			await invalidate('app:devices');
			close();
			await goto('/dashboard');
		} catch (failure) {
			error = failure instanceof DeviceError ? failure.message : 'sunnyconf_unreachable';
			if (previous && failure instanceof DeviceError && failure.status === 401) {
				address = previous.origin;
				addressEdited = true;
			}
		} finally {
			pending = false;
		}
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		void activate(() => pair(address, pin.trim(), address.trim() !== pageOrigin));
	}

	function close() {
		open = false;
		pin = '';
	}

	// iOS page sheet: background shrinks on open, smoothly expands on close.
	// Scroll locked on body + main (the actual scroll container in the drawer layout).
	// Timeout ref prevents race conditions between close→open sequences.
	let savedScrollY = 0;
	let cleanupTimerId: ReturnType<typeof setTimeout> | null = null;

	function lockScroll() {
		// Cancel any pending cleanup from a previous close
		if (cleanupTimerId !== null) {
			clearTimeout(cleanupTimerId);
			cleanupTimerId = null;
		}

		savedScrollY = window.scrollY;

		// Lock body scroll
		document.body.style.position = 'fixed';
		document.body.style.top = `-${savedScrollY}px`;
		document.body.style.width = '100%';
		document.body.style.overflow = 'hidden';

		// Lock main scroll container (inside DaisyUI drawer)
		const main = document.querySelector('main') as HTMLElement;
		if (main) main.style.overflow = 'hidden';
	}

	function unlockScroll(scrollY: number) {
		document.body.style.position = '';
		document.body.style.top = '';
		document.body.style.width = '';
		document.body.style.overflow = '';

		const main = document.querySelector('main') as HTMLElement;
		if (main) main.style.overflow = '';

		window.scrollTo(0, scrollY);
	}

	$effect(() => {
		if (open) {
			lockScroll();

			const appRoot = document.querySelector('.drawer') as HTMLElement;
			if (appRoot) {
				appRoot.style.transition =
					'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1), border-radius 0.5s cubic-bezier(0.32, 0.72, 0, 1)';
				appRoot.style.transform = 'scale(0.94) translateY(10px)';
				appRoot.style.borderRadius = '12px';
				appRoot.style.overflow = 'hidden';
			}
		}
		return () => {
			const appRoot = document.querySelector('.drawer') as HTMLElement;
			if (appRoot) {
				// Trigger the scale-back animation (transition is still set)
				appRoot.style.transform = '';
				appRoot.style.borderRadius = '';
				appRoot.style.overflow = '';

				// Delay scroll unlock until the 500ms transition completes.
				// Body stays fixed during animation to prevent reflow jank.
				const scrollY = savedScrollY;
				cleanupTimerId = setTimeout(() => {
					cleanupTimerId = null;
					appRoot.style.transition = '';
					unlockScroll(scrollY);
				}, 500);
			} else {
				unlockScroll(savedScrollY);
			}
		};
	});

	function emphasizedDecelerate(t: number): number {
		return 1 - Math.pow(1 - t, 3);
	}

	function emphasizedAccelerate(t: number): number {
		return t * t * t;
	}
</script>

{#if open}
	<div
		class="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center sm:p-6"
		role="dialog"
		aria-modal="true"
		use:portal
	>
		<button
			class="absolute inset-0 bg-[var(--sl-overlay)]"
			in:fade={{ duration: 400, easing: cubicOut }}
			out:fade={{ duration: 250 }}
			onclick={() => {
				if (!pending) close();
			}}
			aria-label={t('Close modal')}
		></button>

		<div
			class="relative mx-2 mb-2 flex w-[calc(100%-1rem)] flex-col overflow-hidden rounded-xl bg-[var(--sl-bg-surface)] shadow-2xl sm:mx-0 sm:mb-0 sm:min-h-[360px] sm:w-full sm:max-w-lg sm:border sm:border-[var(--sl-border)]"
			style="max-height: calc(100dvh - 3rem);"
			in:fly={{ y: 800, duration: 500, easing: emphasizedDecelerate }}
			out:fly={{ y: 800, duration: 300, easing: emphasizedAccelerate }}
		>
			<!-- Header -->
			<div
				class="shrink-0 border-b border-[var(--sl-border)] bg-[var(--sl-bg-elevated)]/50 px-4 py-3 sm:px-5 sm:py-4"
			>
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2">
						<h3 class="text-lg font-semibold text-[var(--sl-text-1)]">{t('Pair New Device')}</h3>
					</div>
					<button
						class="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--sl-text-2)] hover:bg-[var(--sl-bg-subtle)] hover:text-[var(--sl-text-1)]"
						onclick={() => {
							if (!pending) close();
						}}
						aria-label={t('Close')}
					>
						<X size={20} />
					</button>
				</div>
			</div>

			<div class="flex-1 overflow-y-auto p-4 sm:p-5">
				{#if savedPeers.length}
					<section class="mb-5 space-y-2" aria-label={t('Paired devices')}>
						<h4 class="text-sm font-semibold">{t('Paired devices')}</h4>
						{#each savedPeers as peer (peer.id)}
							<button
								type="button"
								class="flex w-full items-center gap-3 rounded-lg border border-[var(--sl-border)] px-3 py-2 text-left hover:bg-[var(--sl-bg-elevated)]"
								disabled={pending}
								onclick={() => activate(() => reconnect(peer.id), peer)}
							>
								<Radio size={16} class="shrink-0 text-primary" aria-hidden="true" />
								<span class="min-w-0">
									<span class="block truncate text-sm font-medium"
										>{peer.alias || peer.status.name || peer.status.model || peer.origin}</span
									>
									<span class="block truncate text-xs text-[var(--sl-text-2)]"
										>{new URL(peer.origin).host}</span
									>
								</span>
							</button>
						{/each}
					</section>
				{/if}

				<form class="space-y-4" onsubmit={submit}>
					<p class="text-sm text-[var(--sl-text-2)]">
						{t(
							'Connect both devices to the same network and enter the pairing code set in the comma device settings.'
						)}
					</p>
					<div class="space-y-1.5">
						<label for="pair-address" class="text-sm">{t('Device address')}</label>
						<div class="flex gap-2">
							<input
								id="pair-address"
								class="input min-w-0 flex-1"
								bind:value={address}
								required
								placeholder="192.168.1.42:8765"
								autocapitalize="none"
								spellcheck="false"
								disabled={pending}
								oninput={() => (addressEdited = true)}
							/>
							{#if !singleFile}
								<button
									type="button"
									class="btn btn-square btn-ghost"
									onclick={searchAgain}
									disabled={pending || discoveryState === 'searching'}
									aria-label={t('Find SunnyConf devices')}
									title={t('Find SunnyConf devices')}
								>
									<LocateFixed size={18} aria-hidden="true" />
								</button>
							{/if}
						</div>
						{#if !singleFile}
							<p role="status" class="text-xs text-[var(--sl-text-2)]">
								{t(
									discoveryState === 'searching'
										? 'Searching for SunnyConf…'
										: discoveryState === 'found'
											? 'SunnyConf found.'
											: 'No device found. Enter its address manually.'
								)}
							</p>
						{/if}
					</div>
					<label class="flex flex-col gap-1.5 text-sm">
						{t('Pairing code')}
						<input
							class="input w-full"
							bind:value={pin}
							type="password"
							inputmode="numeric"
							autocomplete="off"
							required
							disabled={pending}
						/>
					</label>
					{#if error}<p role="alert" class="text-sm text-error">{t(error)}</p>{/if}
					<button type="submit" class="btn w-full btn-primary" disabled={pending}>
						{t(pending ? 'Connecting…' : 'Connect')}
					</button>
				</form>
			</div>
		</div>
	</div>
{/if}
