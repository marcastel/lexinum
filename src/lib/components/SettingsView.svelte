<script lang="ts">
  import { getAllLocales } from '../../core/locale-registry';
  import { i18n } from '../../state/i18n.svelte';
  import { profileStore } from '../../state/profile.svelte';
  import {
    downloadPack,
    evictPack,
    inspectAllPacks,
    type PackStatus
  } from '../../storage/cache-manager';
  import type { AgePreset, LocaleId, ScalePreset, ThemeMode } from '../../core/types';

  let { onBack }: { onBack: () => void } = $props();

  const locales = getAllLocales();
  let newName = $state('');
  let newPreset = $state<AgePreset>('standard');
  let migrateGuest = $state(true);
  let packStatuses = $state<PackStatus[]>([]);
  let busyLocale = $state<LocaleId | null>(null);
  let packError = $state('');

  async function refreshPacks(): Promise<void> {
    packStatuses = await inspectAllPacks(locales.map((l) => l.id));
  }

  $effect(() => {
    void refreshPacks();
  });

  async function handleCreateProfile(): Promise<void> {
    if (!newName.trim()) return;
    await profileStore.createProfile(newName, newPreset, migrateGuest);
    newName = '';
  }

  async function handleDownload(locale: LocaleId): Promise<void> {
    busyLocale = locale;
    packError = '';
    try {
      await downloadPack(locale);
      await refreshPacks();
    } catch (e) {
      packError = String(e);
    } finally {
      busyLocale = null;
    }
  }

  async function handleEvict(locale: LocaleId): Promise<void> {
    busyLocale = locale;
    packError = '';
    try {
      await evictPack(locale);
      await refreshPacks();
    } finally {
      busyLocale = null;
    }
  }
</script>

<section class="settings">
  <header class="head">
    <h2>{i18n.t('home_settings')}</h2>
    <button onclick={onBack}>Back</button>
  </header>

  <div class="card">
    <h3>Local Profiles (Active: {profileStore.active.name})</h3>
    <div class="bar">
      {#each profileStore.profiles as p}
        <button
          class={{ active: p.id === profileStore.active.id }}
          onclick={() => profileStore.switchProfile(p.id)}
        >
          {p.name} ({p.preset})
        </button>
        {#if p.id !== 'guest'}
          <button onclick={() => profileStore.deleteProfile(p.id)}>Delete {p.name}</button>
        {/if}
      {/each}
    </div>

    <div class="bar">
      <input type="text" maxlength="24" placeholder="New profile name..." bind:value={newName} />
      <select bind:value={newPreset}>
        <option value="junior">Junior (Age 10+)</option>
        <option value="standard">Standard</option>
        <option value="senior">Senior (120% + High Contrast)</option>
      </select>
      <label class="inline-check">
        <input type="checkbox" bind:checked={migrateGuest} />
        Import Guest progress
      </label>
      <button class="primary" onclick={handleCreateProfile}>Create Profile</button>
    </div>
  </div>

  <div class="card">
    <h3>Accessibility & Display</h3>
    <div class="bar">
      <label>
        Theme
        <select
          value={profileStore.active.theme}
          onchange={(e) => profileStore.setTheme(e.currentTarget.value as ThemeMode)}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="hc-light">WCAG AAA High-Contrast Light</option>
          <option value="hc-dark">WCAG AAA High-Contrast Dark</option>
        </select>
      </label>

      <label>
        Typography & Tile Scale
        <select
          value={profileStore.active.scale}
          onchange={(e) => profileStore.setScale(e.currentTarget.value as ScalePreset)}
        >
          <option value="100">100% (Default)</option>
          <option value="120">120% (Large)</option>
          <option value="140">140% (Extra Large)</option>
        </select>
      </label>

      <button onclick={() => profileStore.toggleReducedMotion()}>
        Reduced Motion: {profileStore.active.reducedMotion ? 'ON' : 'OFF'}
      </button>

      <button onclick={() => profileStore.toggleSound()}>
        Audio Cues: {profileStore.active.soundEnabled ? 'ON' : 'OFF'}
      </button>

      <button onclick={() => profileStore.toggleTwoRowBoard()}>
        2-Row Card Board: {profileStore.active.twoRowBoard ? 'ON' : 'OFF'}
      </button>

      <button onclick={() => profileStore.toggleDragAndDrop()}>
        Card Drag &amp; Drop: {profileStore.active.dragAndDrop ? 'ON' : 'OFF'}
      </button>
    </div>
  </div>

  <div class="card">
    <h3>Offline Language Pack Manager</h3>
    {#if packError}
      <p class="err">{packError}</p>
    {/if}
    <div class="table-wrap"><table>
      <thead>
        <tr>
          <th>Locale</th>
          <th>Status</th>
          <th>Cached Size</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {#each locales as loc}
          { const st = $derived(packStatuses.find((s) => s.locale === loc.id)); }
          <tr>
            <td>{loc.display_name} ({loc.id})</td>
            <td>{st?.cached ? i18n.t('status_offline_ready') : i18n.t('status_download_req')}</td>
            <td>{st?.cached ? `${(st.bytes / 1024).toFixed(1)} KB` : '—'}</td>
            <td>
              {#if st?.cached}
                <button disabled={busyLocale === loc.id} onclick={() => handleEvict(loc.id)}>
                  Remove Cache
                </button>
              {:else}
                <button
                  class="primary"
                  disabled={busyLocale === loc.id}
                  onclick={() => handleDownload(loc.id)}
                >
                  {busyLocale === loc.id ? 'Downloading...' : 'Download Offline Pack'}
                </button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table></div>
  </div>
</section>

<style>
  .settings, .card {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }
  .head, .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
    align-items: center;
    justify-content: space-between;
  }
  .card {
    padding: 1rem;
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-weight: 600;
  }
  .inline-check {
    flex-direction: row;
    align-items: center;
    gap: 0.4rem;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th, td {
    border: 1px solid var(--border-color);
    padding: 0.5rem;
    text-align: left;
  }
  button, select, input[type="text"] {
    min-height: 48px;
    padding: 0 0.75rem;
    font-size: inherit;
    cursor: pointer;
  }
  button.active, .primary {
    background: var(--accent-primary);
    color: #ffffff;
    border: none;
    font-weight: 700;
  }
  .err {
    color: #b91c1c;
    font-weight: 700;
  }
  .table-wrap { width: 100%; overflow-x: auto; }
</style>
