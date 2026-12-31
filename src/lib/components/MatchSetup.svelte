<script lang="ts">
  import { getAllLocales } from '../../core/locale-registry';
  import { gameStore } from '../../state/game.svelte';
  import { i18n } from '../../state/i18n.svelte';
  import { profileStore } from '../../state/profile.svelte';
  import HelpModal from './HelpModal.svelte';
  import type { LocaleId } from '../../core/types';

  let { onBack }: { onBack: () => void } = $props();
  const locales = getAllLocales();

  let showHelp = $state(false);
  let playerCount = $state<number>(2);
  let playerNames = $state<string[]>(['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6']);

  function handleLocaleChange(value: string): void {
    const nextLocale = value as LocaleId;
    profileStore.activeLocale = nextLocale;
    profileStore.active.defaultLocale = nextLocale;
    gameStore.localeId = nextLocale;
    void profileStore.persistActive();
  }

  function handleStart(): void {
    if (gameStore.mode === 'solo') {
      gameStore.configurePlayers(1, [profileStore.active.name]);
    } else {
      gameStore.configurePlayers(playerCount, playerNames.slice(0, playerCount));
    }
    void gameStore.startMatch(profileStore.activeLocale);
  }
</script>

{#if showHelp}
  <HelpModal topic="setup" onClose={() => (showHelp = false)} />
{/if}

<section class="setup">
  <header class="setup-head">
    <div>
      <h2>{i18n.lang === 'fr' ? 'Configuration de la partie' : 'Match Setup'}</h2>
      <p class="sub">
        {i18n.lang === 'fr'
          ? 'Choisissez la langue du jeu, les règles, le chronomètre et les joueurs.'
          : 'Choose the game language, ruleset, timer, and players.'}
      </p>
    </div>
    <div class="head-btns">
      <button onclick={() => (showHelp = true)} aria-label="Help" title="Help">
        ? {i18n.lang === 'fr' ? 'Aide' : 'Help'}
      </button>
      <button onclick={onBack}>{i18n.lang === 'fr' ? 'Retour' : 'Back'}</button>
    </div>
  </header>

  <div class="setup-grid">
    <label class="highlight-field">
      {i18n.lang === 'fr' ? 'Langue du jeu (Dictionnaire)' : 'Game Language (Dictionary)'}
      <select
        value={profileStore.activeLocale}
        onchange={(e) => handleLocaleChange(e.currentTarget.value)}
      >
        {#each locales as loc}
          <option value={loc.id}>{loc.short_code} · {loc.display_name} ({loc.id})</option>
        {/each}
      </select>
    </label>

    <label>
      {i18n.lang === 'fr' ? 'Mode de jeu' : 'Game Mode'}
      <select bind:value={gameStore.mode}>
        <option value="solo">Solo</option>
        <option value="pass_and_play">Pass &amp; Play (2–6)</option>
      </select>
    </label>

    {#if gameStore.mode === 'solo'}
      <label>
        {i18n.lang === 'fr' ? 'Type de manches' : 'Round Selection'}
        <select bind:value={gameStore.soloFilter}>
          <option value="mixed">{i18n.lang === 'fr' ? 'Standard (Lettres + Chiffres)' : 'Standard (Letters + Numbers)'}</option>
          <option value="letters_only">{i18n.lang === 'fr' ? 'Lettres uniquement' : 'Letters Only'}</option>
          <option value="numbers_only">{i18n.lang === 'fr' ? 'Chiffres uniquement' : 'Numbers Only'}</option>
        </select>
      </label>
    {:else}
      <label>
        {i18n.lang === 'fr' ? 'Nombre de joueurs (2–6)' : 'Number of Players (2–6)'}
        <input type="number" min="2" max="6" bind:value={playerCount} />
      </label>
    {/if}

    <label>
      {i18n.lang === 'fr' ? 'Règles' : 'Ruleset Preset'}
      <select bind:value={gameStore.ruleset}>
        <option value="classic1987">Classic 1987 (9 letters, 6/3 pts)</option>
        <option value="modern">Modern (10 letters, 10/7 pts)</option>
        <option value="junior">Junior (7 letters, 4 plaques, 2-digit target, 90s)</option>
      </select>
    </label>

    <label>
      {i18n.lang === 'fr' ? 'Chronomètre' : 'Timer Pacing'}
      <select bind:value={gameStore.timerPreset}>
        <option value="official">Official (45s)</option>
        <option value="relaxed">Relaxed (90s)</option>
        <option value="untimed">Untimed (Zen)</option>
      </select>
    </label>

    <label>
      {i18n.lang === 'fr' ? `Durée (${gameStore.roundSequence.length} manches)` : `Match Length (${gameStore.roundSequence.length} rounds)`}
      <select bind:value={gameStore.cycles}>
        <option value={1}>1 Cycle</option>
        <option value={3}>3 Cycles</option>
        <option value={4}>4 Cycles</option>
      </select>
    </label>
  </div>

  {#if gameStore.mode === 'pass_and_play'}
    <div class="names-box">
      <span class="names-title">{i18n.lang === 'fr' ? 'Noms des joueurs' : 'Player Names'}</span>
      <div class="names">
        {#each Array.from({ length: playerCount }) as _, idx}
          <input
            type="text"
            maxlength="24"
            aria-label={`Player ${idx + 1} name`}
            placeholder={`Player ${idx + 1}`}
            bind:value={playerNames[idx]}
          />
        {/each}
      </div>
    </div>
  {/if}

  <div class="actions">
    <button class="primary start-btn" onclick={handleStart}>
      {i18n.lang === 'fr' ? 'Démarrer la partie' : 'Start Match'}
    </button>
    <button onclick={onBack}>{i18n.lang === 'fr' ? 'Annuler' : 'Cancel'}</button>
  </div>
</section>

<style>
  .setup {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
    background: var(--bg-surface);
    padding: 1.25rem;
    border-radius: var(--radius-md);
    border: 2px solid var(--border-color);
    box-shadow: var(--shadow-card);
  }
  .setup-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }
  .head-btns {
    display: flex;
    gap: 0.5rem;
  }
  .setup-head h2 {
    margin-bottom: 0.2rem;
  }
  .sub {
    color: var(--text-muted);
    font-size: 0.92em;
    margin-bottom: 0;
  }
  .setup-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.9rem;
  }
  @media (min-width: 640px) {
    .setup-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-weight: 600;
  }
  .highlight-field select {
    border-color: var(--accent-primary);
    background-color: var(--accent-soft);
    font-weight: 700;
  }
  .names-box {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .names-title {
    font-weight: 700;
  }
  .names {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    gap: 0.6rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 0.25rem;
  }
  .start-btn {
    flex: 1;
    min-width: 12rem;
  }
  .primary {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
    font-weight: 700;
  }
</style>
