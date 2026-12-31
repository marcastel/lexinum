<script lang="ts">
  import { i18n } from './state/i18n.svelte';
  import { profileStore } from './state/profile.svelte';
  import { gameStore } from './state/game.svelte';
  import MatchSetup from './lib/components/MatchSetup.svelte';
  import GameBoard from './lib/components/GameBoard.svelte';
  import ResolutionModal from './lib/components/ResolutionModal.svelte';
  import TrainingHub from './lib/components/TrainingHub.svelte';
  import VocabNotebook from './lib/components/VocabNotebook.svelte';
  import SettingsView from './lib/components/SettingsView.svelte';

  let screen = $state<'home' | 'match' | 'train' | 'vocab' | 'settings'>('home');

  let inActiveGameStage = $derived(
    screen === 'match' &&
      (gameStore.phase === 'DRAW' ||
        gameStore.phase === 'REFLECTION' ||
        gameStore.phase === 'HANDOFF_CURTAIN' ||
        gameStore.phase === 'BLIND_ENTRY')
  );

  function exitMatchToHome(): void {
    gameStore.stopTimer();
    gameStore.phase = 'SETUP';
    screen = 'home';
  }
</script>

{#if inActiveGameStage}
  <div class="game-viewport">
    <GameBoard onExitMatch={exitMatchToHome} />
  </div>
{:else}
  <div class="app-frame">
    <header class="topbar">
      <div class="topbar-inner">
        <button class="brand-btn" onclick={() => { gameStore.stopTimer(); screen = 'home'; }}>
          <span class="brand-mark">LN</span>
          <span class="brand-name">{i18n.t('app_title')}</span>
        </button>

        <div class="topbar-controls">
          <button class="profile-chip" onclick={() => (screen = 'settings')} title="Switch profile">
            {profileStore.active.name}
          </button>

          <select
            aria-label="Interface language"
            value={i18n.lang}
            onchange={(e) => profileStore.setUiLang(e.currentTarget.value as 'en' | 'fr')}
          >
            <option value="en">EN</option>
            <option value="fr">FR</option>
          </select>
        </div>
      </div>
    </header>

    <main class="shell">
      {#if profileStore.sessionOnlyMode}
        <div class="alert-banner" role="status">
          {i18n.t('status_session_only')}
        </div>
      {/if}

      {#if screen === 'home'}
        <section class="hero">
          <div class="dashboard-grid">
            <button
              class="dash-card featured"
              onclick={() => { gameStore.phase = 'SETUP'; screen = 'match'; }}
            >
              <span class="dash-kicker">
                {i18n.lang === 'fr' ? 'Solo ou 2 à 6 joueurs' : 'Solo or 2–6 Players'}
              </span>
              <strong>{i18n.t('home_play')}</strong>
              <span>
                {i18n.lang === 'fr'
                  ? 'Règles Classique 1987, Moderne ou Junior avec solveur instantané.'
                  : 'Classic 1987, Modern, or Junior rulesets with instant solver review.'}
              </span>
            </button>

            <button class="dash-card" onclick={() => (screen = 'train')}>
              <span class="dash-kicker">
                {i18n.lang === 'fr' ? '5 modules cognitifs' : '5 Cognitive Modules'}
              </span>
              <strong>{i18n.t('home_train')}</strong>
              <span>
                {i18n.lang === 'fr'
                  ? 'Anagrammes, calcul mental 5 niveaux, lois algébriques, Défi du jour et grilles croisées.'
                  : 'Anagrams, 5-tier mental math, algebraic laws, Daily Challenge, and Cross-Grids.'}
              </span>
            </button>

            <button class="dash-card" onclick={() => (screen = 'vocab')}>
              <span class="dash-kicker">
                {i18n.lang === 'fr' ? 'Répétition espacée' : 'Spaced Repetition'}
              </span>
              <strong>{i18n.t('home_vocab')}</strong>
              <span>
                {i18n.lang === 'fr'
                  ? 'Listes de vocabulaire par langue avec recherche dict:// et dictionnaires web.'
                  : 'Per-language vocabulary lists with dict:// and web dictionary lookups.'}
              </span>
            </button>

            <button class="dash-card" onclick={() => (screen = 'settings')}>
              <span class="dash-kicker">
                {i18n.lang === 'fr' ? 'Hors-ligne & accessibilité' : 'Offline & Accessibility'}
              </span>
              <strong>{i18n.t('home_settings')}</strong>
              <span>
                {i18n.lang === 'fr'
                  ? 'Profils locaux, disposition des cartes, thèmes contraste élevé et packs .dawg.'
                  : 'Manage local profiles, card board layout, high-contrast themes, and .dawg packs.'}
              </span>
            </button>
          </div>
        </section>
      {:else if screen === 'train'}
        <TrainingHub onBack={() => (screen = 'home')} />
      {:else if screen === 'vocab'}
        <VocabNotebook onBack={() => (screen = 'home')} />
      {:else if screen === 'settings'}
        <SettingsView onBack={() => (screen = 'home')} />
      {:else if gameStore.phase === 'SETUP'}
        <MatchSetup onBack={() => (screen = 'home')} />
      {:else if gameStore.phase === 'RESOLUTION'}
        <ResolutionModal />
      {:else if gameStore.phase === 'MATCH_SUMMARY'}
        <section class="card summary">
          <h2>{i18n.lang === 'fr' ? 'Classement de la partie' : 'Match Standings'}</h2>
          <ol class="standings">
            {#each [...gameStore.players].sort((a, b) => b.score - a.score) as p, idx}
              <li class={['standing-row', { winner: idx === 0 }]}>
                <span>#{idx + 1} <strong>{p.name}</strong></span>
                <span class="score-pill">{p.score} pts</span>
              </li>
            {/each}
          </ol>
          <div class="summary-actions">
            <button class="primary" onclick={() => (gameStore.phase = 'SETUP')}>
              {i18n.lang === 'fr' ? 'Rejouer' : 'Play Again'}
            </button>
            <button onclick={() => (screen = 'home')}>
              {i18n.lang === 'fr' ? 'Accueil' : 'Return Home'}
            </button>
          </div>
        </section>
      {/if}
    </main>
  </div>
{/if}

<style>
  .game-viewport {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    background: var(--bg-primary);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding:
      env(safe-area-inset-top, 0px)
      env(safe-area-inset-right, 0px)
      env(safe-area-inset-bottom, 0px)
      env(safe-area-inset-left, 0px);
  }

  .app-frame {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    padding-bottom: 1.5rem;
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--bg-surface);
    border-bottom: 2px solid var(--border-color);
  }

  .topbar-inner {
    max-width: 72rem;
    margin: 0 auto;
    padding: 0.5rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .brand-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    border: none;
    background: transparent;
    padding: 0.25rem 0.4rem;
    font-size: 1.25em;
    font-weight: 800;
  }

  .brand-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.1rem;
    height: 2.1rem;
    border-radius: var(--radius-sm);
    background: var(--accent-primary);
    color: var(--accent-text);
    font-size: 0.85em;
    letter-spacing: 0.04em;
  }

  .topbar-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .profile-chip {
    background: var(--accent-soft);
    border-color: var(--accent-primary);
    font-size: 0.9em;
    padding: 0.35rem 0.75rem;
  }

  .shell {
    width: 100%;
    max-width: 72rem;
    margin: 0 auto;
    padding: 1rem;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .alert-banner {
    padding: 0.65rem 0.9rem;
    margin-bottom: 1rem;
    border-radius: var(--radius-sm);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
    font-size: 0.9em;
    font-weight: 600;
  }

  .dashboard-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  @media (min-width: 640px) {
    .dashboard-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  .dash-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
    gap: 0.45rem;
    padding: 1.4rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
    box-shadow: var(--shadow-card);
  }

  .dash-card.featured {
    border-color: var(--accent-primary);
    background: var(--accent-soft);
  }

  .dash-kicker {
    font-size: 0.8em;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-weight: 700;
    color: var(--accent-primary);
  }

  .dash-card strong {
    font-size: 1.25em;
  }

  .dash-card span:last-child {
    font-size: 0.94em;
    color: var(--text-muted);
    font-weight: 400;
  }

  .card {
    padding: 1.25rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
    box-shadow: var(--shadow-card);
  }

  .standings {
    list-style: none;
    padding: 0;
    margin: 1rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .standing-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-sm);
    border: 2px solid var(--border-color);
    background: var(--bg-elevated);
  }

  .standing-row.winner {
    border-color: var(--accent-primary);
    background: var(--accent-soft);
  }

  .score-pill {
    font-weight: 800;
    font-family: var(--font-mono);
  }

  .summary-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .primary {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
    font-weight: 700;
  }
</style>
