<script lang="ts">
  import { gameStore } from '../../state/game.svelte';
  import { i18n } from '../../state/i18n.svelte';
  import { profileStore } from '../../state/profile.svelte';
  import { playCue } from '../../core/audio';
  import { getLocaleConfig } from '../../core/locale-registry';
  import { normalizeKeyboardLetter } from '../../core/scoring';
  import HelpModal from './HelpModal.svelte';

  let { onExitMatch }: { onExitMatch: () => void } = $props();

  type DragSource = { row: 'upper' | 'lower'; index: number };
  let dragged = $state<DragSource | null>(null);
  let dragOverTarget = $state<string | null>(null);
  let hintLevel = $state<number>(0);
  let showHelp = $state<boolean>(false);

  let localeInfo = $derived(getLocaleConfig(gameStore.localeId));

  $effect(() => {
    void gameStore.roundIndex;
    void gameStore.phase;
    hintLevel = 0;
  });

  let hintText = $derived.by(() => {
    if (hintLevel === 0) return '';
    if (gameStore.roundKind === 'letters') {
      const sol = gameStore.wordSolution;
      if (!sol || sol.words.length === 0) {
        return i18n.lang === 'fr'
          ? `Aucun mot trouvé dans le dictionnaire ${localeInfo.display_name}.`
          : `No word found in ${localeInfo.display_name} dictionary.`;
      }
      const best = sol.words[0].word;
      if (hintLevel === 1) {
        return i18n.lang === 'fr'
          ? `Indice 1/3 : Le meilleur mot comporte ${sol.maxLength} lettres.`
          : `Hint 1/3: Best possible word has ${sol.maxLength} letters.`;
      }
      if (hintLevel === 2) {
        return i18n.lang === 'fr'
          ? `Indice 2/3 : Un mot de ${best.length} lettres commence par « ${best[0]} ».`
          : `Hint 2/3: A ${best.length}-letter word starts with "${best[0]}".`;
      }
      return i18n.lang === 'fr'
        ? `Indice 3/3 : Exemple optimal → ${best}`
        : `Hint 3/3: Optimal example → ${best}`;
    } else {
      const sol = gameStore.numberSolution;
      if (!sol) return '';
      if (sol.steps.length === 0) {
        return i18n.lang === 'fr'
          ? `Indice : La plaque ${sol.bestValue} donne déjà le résultat !`
          : `Hint: Plaque ${sol.bestValue} already matches!`;
      }
      const shown = sol.steps
        .slice(0, hintLevel)
        .map((s) => `${s.a} ${s.op} ${s.b} = ${s.result}`)
        .join('  |  ');
      return i18n.lang === 'fr'
        ? `Indice (${Math.min(hintLevel, sol.steps.length)}/${sol.steps.length} étapes) : ${shown}`
        : `Hint (${Math.min(hintLevel, sol.steps.length)}/${sol.steps.length} steps): ${shown}`;
    }
  });

  let secondsLeft = $derived(Math.ceil(gameStore.remainingMs / 1000));
  let progressPct = $derived(
    gameStore.timerPreset === 'untimed' || gameStore.totalDurationMs <= 0
      ? 100
      : Math.max(0, Math.min(100, (gameStore.remainingMs / gameStore.totalDurationMs) * 100))
  );
  let isInteractive = $derived(
    (gameStore.mode === 'solo' || gameStore.phase === 'BLIND_ENTRY') &&
      (gameStore.timerPreset === 'untimed' || gameStore.timerRunning || gameStore.phase === 'BLIND_ENTRY')
  );
  let useTwoRows = $derived(profileStore.active.twoRowBoard ?? true);
  let allowDnd = $derived((profileStore.active.dragAndDrop ?? true) && isInteractive);

  function pickTile(index: number): void {
    if (!isInteractive) return;
    playCue('click', profileStore.active.soundEnabled);
    const tile = gameStore.upperTiles[index];
    if (tile === undefined) return;
    if (useTwoRows) {
      gameStore.upperTiles = gameStore.upperTiles.filter((_, i) => i !== index);
      gameStore.lowerTiles = [...gameStore.lowerTiles, tile];
    } else {
      gameStore.lowerTiles = [...gameStore.lowerTiles, tile];
    }
  }

  function returnTile(index: number): void {
    if (!isInteractive) return;
    playCue('click', profileStore.active.soundEnabled);
    const tile = gameStore.lowerTiles[index];
    if (tile === undefined) return;
    gameStore.lowerTiles = gameStore.lowerTiles.filter((_, i) => i !== index);
    if (useTwoRows) {
      gameStore.upperTiles = [...gameStore.upperTiles, tile];
    }
  }

  function shuffleUpper(): void {
    playCue('click', profileStore.active.soundEnabled);
    const copy = [...gameStore.upperTiles];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    gameStore.upperTiles = copy;
  }

  function onDragStart(row: 'upper' | 'lower', index: number, ev: DragEvent): void {
    if (!allowDnd) return;
    dragged = { row, index };
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', `${row}:${index}`);
    }
  }

  function onDropOnRow(targetRow: 'upper' | 'lower', targetIndex?: number): void {
    dragOverTarget = null;
    if (!allowDnd || !dragged) return;
    const { row: srcRow, index: srcIdx } = dragged;
    dragged = null;

    if (srcRow === 'upper' && targetRow === 'lower') {
      const tile = gameStore.upperTiles[srcIdx];
      if (tile === undefined) return;
      playCue('click', profileStore.active.soundEnabled);
      if (useTwoRows) {
        gameStore.upperTiles = gameStore.upperTiles.filter((_, i) => i !== srcIdx);
      }
      const nextLower = [...gameStore.lowerTiles];
      const insertAt = targetIndex !== undefined ? targetIndex : nextLower.length;
      nextLower.splice(insertAt, 0, tile);
      gameStore.lowerTiles = nextLower;
      return;
    }

    if (srcRow === 'lower' && targetRow === 'upper') {
      returnTile(srcIdx);
      return;
    }

    if (srcRow === 'lower' && targetRow === 'lower') {
      const next = [...gameStore.lowerTiles];
      const [moved] = next.splice(srcIdx, 1);
      if (moved === undefined) return;
      const insertAt = targetIndex !== undefined ? targetIndex : next.length;
      next.splice(insertAt, 0, moved);
      gameStore.lowerTiles = next;
      playCue('click', profileStore.active.soundEnabled);
      return;
    }

    if (srcRow === 'upper' && targetRow === 'upper' && targetIndex !== undefined) {
      const next = [...gameStore.upperTiles];
      const [moved] = next.splice(srcIdx, 1);
      if (moved === undefined) return;
      next.splice(targetIndex, 0, moved);
      gameStore.upperTiles = next;
      playCue('click', profileStore.active.soundEnabled);
    }
  }

  function handleKeydown(ev: KeyboardEvent): void {
    if (!isInteractive || gameStore.roundKind !== 'letters') return;
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
    if (ev.key === 'Backspace') {
      if (gameStore.lowerTiles.length > 0) returnTile(gameStore.lowerTiles.length - 1);
      return;
    }
    if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const mapped = normalizeKeyboardLetter(localeInfo, ev.key);
      if (mapped && mapped.length === 1) {
        const idx = gameStore.upperTiles.indexOf(mapped[0]);
        if (idx !== -1) pickTile(idx);
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if showHelp}
  <HelpModal topic={gameStore.roundKind} onClose={() => (showHelp = false)} />
{/if}

<section class="stage-root">
  <header class="stage-hud">
    <div class="hud-left">
      <button class="hud-btn exit-btn" onclick={onExitMatch} title="Leave match">✕</button>
      <span class="round-tag">
        {i18n.t('round_banner', { current: gameStore.roundIndex + 1, total: gameStore.roundSequence.length })}
      </span>
      <span class="locale-badge">
        {localeInfo.display_name} ({localeInfo.id})
      </span>
    </div>

    <div class="hud-center">
      {#each gameStore.players as p}
        <span class="score-chip">{p.name}: <strong>{p.score}</strong></span>
      {/each}
    </div>

    <div class="hud-right">
      <span class={['timer-readout', { urgent: gameStore.timerPreset !== 'untimed' && secondsLeft <= 10 }]}>
        {gameStore.timerPreset === 'untimed' ? '∞' : `${secondsLeft}s`}
      </span>
      {#if gameStore.phase === 'REFLECTION' && gameStore.timerPreset !== 'untimed'}
        {#if gameStore.timerRunning}
          <button class="hud-btn" onclick={() => gameStore.pauseTimer()}>Pause</button>
        {:else}
          <button class="hud-btn primary" onclick={() => gameStore.startTimer()}>Start</button>
        {/if}
        <button class="hud-btn" onclick={() => gameStore.resetAndStartTimer()}>Reset</button>
      {/if}
      <button class="hud-btn" onclick={() => (showHelp = true)} aria-label="Help" title="Help">?</button>
    </div>

    {#if gameStore.timerPreset !== 'untimed'}
      <div class="timer-bar" aria-hidden="true">
        <div class="timer-bar-fill" style={`width: ${progressPct}%`}></div>
      </div>
    {/if}
  </header>

  {#if gameStore.loadingError}
    <p class="notice error">{gameStore.loadingError}</p>
  {/if}
  {#if hintText}
    <div class="hint-banner" role="status">{hintText}</div>
  {/if}

  <div class="table-felt">
    {#if gameStore.phase === 'DRAW'}
      <div class="felt-section">
        <div class="section-meta">
          <span>
            {i18n.lang === 'fr' ? 'Tirage' : 'Draw'} {gameStore.drawnRack.length} / {gameStore.targetTileCount}
            · <strong>{localeInfo.display_name}</strong>
          </span>
          <span>V: {gameStore.vowelCount} · C: {gameStore.consonantCount}</span>
        </div>

        <div class="card-grid" style={`--cols: ${gameStore.targetTileCount}`}>
          {#each gameStore.drawnRack as tile, idx}
            <div class="game-card dealt">
              <span class="pip-tl">{idx + 1}</span>
              <span class="card-glyph">{tile}</span>
              <span class="pip-br">{tile}</span>
            </div>
          {/each}
          {#each Array.from({ length: Math.max(0, gameStore.targetTileCount - gameStore.drawnRack.length) }) as _, idx}
            <div class="game-card empty-slot" aria-hidden="true">
              <span class="pip-tl">{gameStore.drawnRack.length + idx + 1}</span>
            </div>
          {/each}
        </div>
      </div>

      <footer class="dock-bar">
        <button disabled={!gameStore.canDrawVowel} onclick={() => gameStore.drawTile('vowel')}>
          + {i18n.t('btn_vowel')}
        </button>
        <button disabled={!gameStore.canDrawConsonant} onclick={() => gameStore.drawTile('consonant')}>
          + {i18n.t('btn_consonant')}
        </button>
        <button class="primary grow" onclick={() => gameStore.autoDrawAll()}>
          {i18n.t('btn_auto_draw')}
        </button>
      </footer>
    {:else if gameStore.phase === 'HANDOFF_CURTAIN'}
      <div class="curtain-panel">
        <span class="curtain-pill">Privacy Handoff</span>
        <h2>Pass device to {gameStore.players[gameStore.handoffPlayerIdx].name}</h2>
        <label class="claim-box">
          {gameStore.roundKind === 'letters' ? 'Declared word length' : 'Declared result'}
          <input type="number" min="0" max="999" bind:value={gameStore.claimedInput} />
        </label>
        <button class="primary" onclick={() => gameStore.beginBlindEntry()}>
          Ready — Reveal Board
        </button>
      </div>
    {:else if gameStore.roundKind === 'letters'}
      {#if !isInteractive && gameStore.phase === 'REFLECTION' && gameStore.timerPreset !== 'untimed'}
        <div class="curtain-panel">
          <h2>Timer Paused</h2>
          <p>Cards are concealed while the clock is paused.</p>
          <button class="primary" onclick={() => gameStore.startTimer()}>Resume Round</button>
        </div>
      {:else}
        <div class="felt-rows">
          <div class="row-zone">
            <div class="row-header">
              <span>
                {i18n.lang === 'fr' ? 'Tirage' : 'Draw Rack'} ·
                <strong class="lang-reminder">{localeInfo.display_name} ({localeInfo.short_code})</strong>
              </span>
              <div class="mini-toggles">
                <label class="chip-toggle">
                  <input
                    type="checkbox"
                    checked={profileStore.active.twoRowBoard ?? true}
                    onchange={() => profileStore.toggleTwoRowBoard()}
                  />
                  2-Row
                </label>
                <label class="chip-toggle">
                  <input
                    type="checkbox"
                    checked={profileStore.active.dragAndDrop ?? true}
                    onchange={() => profileStore.toggleDragAndDrop()}
                  />
                  Drag
                </label>
              </div>
            </div>

            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class={['card-grid', { 'drop-highlight': dragOverTarget === 'upper' }]}
              style={`--cols: ${gameStore.targetTileCount}`}
              ondragover={(e) => { if (allowDnd) { e.preventDefault(); dragOverTarget = 'upper'; } }}
              ondragleave={() => { if (dragOverTarget === 'upper') dragOverTarget = null; }}
              ondrop={(e) => { e.preventDefault(); onDropOnRow('upper'); }}
            >
              {#each (isInteractive ? gameStore.upperTiles : gameStore.drawnRack) as tile, idx}
                <button
                  class="game-card"
                  disabled={!isInteractive}
                  draggable={allowDnd}
                  ondragstart={(e) => onDragStart('upper', idx, e)}
                  ondragover={(e) => { if (allowDnd) e.preventDefault(); }}
                  ondrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOnRow('upper', idx); }}
                  onclick={() => pickTile(idx)}
                >
                  <span class="pip-tl">{tile}</span>
                  <span class="card-glyph">{tile}</span>
                  <span class="pip-br">{tile}</span>
                </button>
              {/each}
            </div>
          </div>

          {#if useTwoRows && isInteractive}
            <div class="row-zone">
              <div class="row-header">
                <span>
                  {i18n.lang === 'fr' ? 'Mot proposé' : 'Word Row'} ({gameStore.lowerTiles.length} {i18n.lang === 'fr' ? 'lettres' : 'cards'})
                </span>
                <span class="sub-hint">{allowDnd ? 'Drag to reorder · Tap to return' : 'Tap to return'}</span>
              </div>

              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class={['card-grid word-zone', { 'drop-highlight': dragOverTarget === 'lower' }]}
                style={`--cols: ${gameStore.targetTileCount}`}
                ondragover={(e) => { if (allowDnd) { e.preventDefault(); dragOverTarget = 'lower'; } }}
                ondragleave={() => { if (dragOverTarget === 'lower') dragOverTarget = null; }}
                ondrop={(e) => { e.preventDefault(); onDropOnRow('lower'); }}
              >
                {#if gameStore.lowerTiles.length === 0}
                  <div class="empty-prompt">
                    {allowDnd
                      ? (i18n.lang === 'fr' ? 'Glissez les cartes ici ou cliquez dessus pour former votre mot' : 'Drag cards here or tap cards above')
                      : (i18n.lang === 'fr' ? 'Cliquez sur les cartes ci-dessus pour former votre mot' : 'Tap cards above to form your word')}
                  </div>
                {:else}
                  {#each gameStore.lowerTiles as tile, idx}
                    <button
                      class="game-card word-card"
                      draggable={allowDnd}
                      ondragstart={(e) => onDragStart('lower', idx, e)}
                      ondragover={(e) => { if (allowDnd) e.preventDefault(); }}
                      ondrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOnRow('lower', idx); }}
                      onclick={() => returnTile(idx)}
                    >
                      <span class="pip-tl">{idx + 1}</span>
                      <span class="card-glyph">{tile}</span>
                      <span class="pip-br">{tile}</span>
                    </button>
                  {/each}
                {/if}
              </div>
            </div>
          {:else if !useTwoRows && isInteractive}
            <div class="single-word-strip">
              <span>{i18n.lang === 'fr' ? 'Mot' : 'Word'} ({gameStore.lowerTiles.length}):</span>
              <strong>{gameStore.lowerTiles.join('') || '—'}</strong>
            </div>
          {/if}
        </div>

        <footer class="dock-bar">
          {#if isInteractive}
            <button onclick={() => { gameStore.upperTiles = [...gameStore.drawnRack]; gameStore.lowerTiles = []; }}>
              {i18n.t('btn_clear')}
            </button>
            <button onclick={() => gameStore.lowerTiles.length > 0 && returnTile(gameStore.lowerTiles.length - 1)}>
              {i18n.t('btn_undo')}
            </button>
            <button onclick={shuffleUpper}>{i18n.t('btn_shuffle')}</button>
            <button class="hint-btn" onclick={() => (hintLevel += 1)}>
              {i18n.lang === 'fr' ? 'Indice' : 'Hint'}
            </button>
            <button
              class="primary grow"
              onclick={() =>
                gameStore.phase === 'BLIND_ENTRY'
                  ? gameStore.lockInBlindEntry()
                  : gameStore.onReflectionComplete()}
            >
              {i18n.t('btn_validate')}
            </button>
          {:else}
            <button class="primary grow" onclick={() => gameStore.onReflectionComplete()}>
              End Reflection &amp; Enter Claims
            </button>
          {/if}
        </footer>
      {/if}
    {:else}
      <div class="felt-rows numbers-stage">
        <div class="target-strip">
          <span class="target-lbl">Target</span>
          <strong class="target-num">{gameStore.targetNumber}</strong>
        </div>

        <div class="card-grid plaques-grid" style={`--cols: ${gameStore.boardPlaques.length}`}>
          {#each gameStore.boardPlaques as p}
            <button
              class={[
                'game-card plaque-card',
                {
                  selected: gameStore.selectedPlaqueId === p.id,
                  declared: gameStore.declaredPlaqueId === p.id
                }
              ]}
              disabled={!isInteractive || p.consumed}
              onclick={() => gameStore.tapPlaque(p.id)}
            >
              <span class="pip-tl">{p.isIntermediate ? 'RES' : 'NUM'}</span>
              <span class="card-glyph">{p.value}</span>
            </button>
          {/each}
        </div>

        {#if isInteractive}
          <div class="op-strip">
            {#each (['+', '-', '×', '÷'] as const) as op}
              <button
                class={['op-btn', { selected: gameStore.selectedOp === op }]}
                onclick={() => gameStore.tapOperator(op)}
              >
                {op}
              </button>
            {/each}
          </div>

          {#if gameStore.inlineNotice}
            <p class="notice error">{i18n.t(gameStore.inlineNotice)}</p>
          {/if}

          {#if gameStore.steps.length > 0}
            <div class="steps-strip">
              {#each gameStore.steps as s, idx}
                <span class="step-pill">{idx + 1}) {s.a} {s.op} {s.b} = <strong>{s.result}</strong></span>
              {/each}
            </div>
          {/if}
        {/if}
      </div>

      <footer class="dock-bar">
        {#if isInteractive}
          <button onclick={() => gameStore.resetNumbersBoard()}>{i18n.t('btn_clear')}</button>
          <button onclick={() => gameStore.undoNumberStep()}>{i18n.t('btn_undo')}</button>
          <button class="hint-btn" onclick={() => (hintLevel += 1)}>
            {i18n.lang === 'fr' ? 'Indice' : 'Hint'}
          </button>
          <button
            class="primary grow"
            onclick={() =>
              gameStore.phase === 'BLIND_ENTRY'
                ? gameStore.lockInBlindEntry()
                : gameStore.onReflectionComplete()}
          >
            {i18n.t('btn_validate')} ({gameStore.getCurrentDeclaredNumber()})
          </button>
        {:else}
          <button class="primary grow" onclick={() => gameStore.onReflectionComplete()}>
            End Reflection &amp; Enter Claims
          </button>
        {/if}
      </footer>
    {/if}
  </div>
</section>

<style>
  .stage-root {
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: 96rem;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .stage-hud {
    flex-shrink: 0;
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.4rem 0.75rem;
    background: var(--bg-surface);
    border-bottom: 2px solid var(--border-color);
  }

  .hud-left, .hud-center, .hud-right {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .exit-btn {
    min-width: 40px;
    min-height: 40px;
    padding: 0;
    font-weight: 800;
  }

  .hud-btn {
    min-height: 40px;
    min-width: 44px;
    padding: 0.2rem 0.65rem;
    font-size: 0.85em;
  }

  .round-tag {
    font-weight: 800;
    font-size: 0.92em;
  }

  .locale-badge {
    font-size: 0.8em;
    font-weight: 800;
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-primary);
    color: var(--text-primary);
  }

  .lang-reminder {
    color: var(--accent-primary);
  }

  .score-chip {
    font-size: 0.88em;
    color: var(--text-muted);
  }

  .timer-readout {
    font-family: var(--font-mono);
    font-weight: 900;
    padding: 0.2rem 0.65rem;
    border-radius: 999px;
    background: var(--accent-soft);
    border: 2px solid var(--accent-primary);
  }

  .timer-readout.urgent {
    background: var(--danger-bg);
    border-color: var(--danger-border);
    color: var(--danger-text);
  }

  .timer-bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -2px;
    height: 4px;
    background: var(--bg-elevated);
  }

  .timer-bar-fill {
    height: 100%;
    background: var(--accent-primary);
    transition: width 120ms linear;
  }

  .table-felt {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 0.5rem 0.75rem;
    gap: 0.5rem;
    overflow-y: auto;
  }

  .felt-section, .felt-rows {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.6rem;
  }

  .row-zone {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .row-header, .section-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.82em;
    font-weight: 700;
    color: var(--text-muted);
  }

  .mini-toggles {
    display: flex;
    gap: 0.4rem;
  }

  .chip-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    cursor: pointer;
  }

  .card-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.4rem;
    padding: 0.5rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px dashed var(--border-color);
    min-height: 5.5rem;
    align-items: center;
  }

  @media (orientation: landscape), (min-width: 640px) {
    .card-grid {
      grid-template-columns: repeat(var(--cols, 9), minmax(0, 1fr));
      gap: clamp(0.3rem, 0.9vw, 0.7rem);
      padding: clamp(0.4rem, 1vh, 0.85rem);
      min-height: clamp(4.8rem, 22vh, 11rem);
    }
  }

  .card-grid.word-zone {
    border-style: solid;
    border-color: var(--accent-primary);
  }

  .card-grid.drop-highlight {
    background: var(--accent-soft);
  }

  .empty-prompt {
    grid-column: 1 / -1;
    text-align: center;
    color: var(--text-muted);
    font-size: 0.9em;
    padding: 0.75rem;
  }

  .game-card {
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 3.6rem;
    max-height: 11.5rem;
    aspect-ratio: 3 / 4;
    padding: 0.25rem;
    border-radius: 12px;
    background:
      radial-gradient(circle at 20% 15%, rgba(255, 255, 255, 0.55), transparent 60%),
      linear-gradient(155deg, var(--tile-bg) 0%, var(--bg-surface) 100%);
    border: 2px solid var(--tile-border);
    color: var(--tile-text);
    box-shadow:
      0 4px 0 var(--tile-border),
      0 8px 16px rgba(0, 0, 0, 0.22),
      inset 0 0 0 2px rgba(255, 255, 255, 0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    user-select: none;
    touch-action: manipulation;
  }

  .game-card:hover:not(:disabled) {
    transform: translateY(-4px);
  }

  .game-card:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--tile-border);
  }

  .pip-tl {
    position: absolute;
    top: 0.25rem;
    left: 0.38rem;
    font-size: clamp(0.62rem, 1.3vw, 0.85rem);
    font-weight: 800;
    opacity: 0.75;
  }

  .pip-br {
    position: absolute;
    bottom: 0.25rem;
    right: 0.38rem;
    font-size: clamp(0.62rem, 1.3vw, 0.85rem);
    font-weight: 800;
    opacity: 0.55;
    transform: rotate(180deg);
  }

  .card-glyph {
    font-size: clamp(1.35rem, 4.2vw, 2.75rem);
    font-weight: 900;
    line-height: 1;
  }

  .game-card.word-card {
    border-color: var(--accent-primary);
    box-shadow:
      0 4px 0 var(--accent-primary),
      0 8px 16px rgba(0, 0, 0, 0.22);
  }

  .game-card.empty-slot {
    background: transparent;
    border-style: dashed;
    border-color: var(--border-color);
    box-shadow: none;
  }

  .game-card:disabled {
    opacity: 0.28;
    box-shadow: none;
  }

  @media (orientation: landscape) and (max-height: 520px) {
    .table-felt {
      padding: 0.25rem 0.5rem;
      gap: 0.25rem;
    }
    .felt-rows {
      gap: 0.25rem;
    }
    .row-header {
      font-size: 0.74em;
    }
    .card-grid {
      min-height: 3.4rem;
      padding: 0.25rem;
    }
    .game-card {
      aspect-ratio: auto;
      min-height: 2.9rem;
      max-height: 4.5rem;
      border-radius: 8px;
    }
    .pip-br {
      display: none;
    }
    .card-glyph {
      font-size: clamp(1.1rem, 3.2vw, 1.65rem);
    }
  }

  .target-strip {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
    padding: 0.45rem 1rem;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 2px solid var(--accent-primary);
  }

  .target-lbl {
    font-size: 0.85em;
    text-transform: uppercase;
    font-weight: 800;
  }

  .target-num {
    font-size: clamp(1.65rem, 5vw, 2.5rem);
    font-family: var(--font-mono);
    line-height: 1;
  }

  .plaques-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (orientation: landscape), (min-width: 640px) {
    .plaques-grid {
      grid-template-columns: repeat(var(--cols, 6), minmax(0, 1fr));
    }
  }

  .plaque-card {
    aspect-ratio: 4 / 3;
    font-family: var(--font-mono);
  }

  .plaque-card.selected {
    outline: 3px solid var(--accent-primary);
    transform: translateY(-3px);
  }

  .plaque-card.declared {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
  }

  .op-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.5rem;
  }

  .op-btn {
    font-size: 1.35em;
    font-weight: 900;
    min-height: 48px;
  }

  .op-btn.selected {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
  }

  .steps-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .step-pill {
    padding: 0.3rem 0.65rem;
    border-radius: var(--radius-sm);
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    font-family: var(--font-mono);
    font-size: 0.9em;
  }

  .single-word-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.6rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--bg-surface);
    border: 2px solid var(--accent-primary);
    font-size: 1.15em;
  }

  .curtain-panel {
    margin: auto;
    width: 100%;
    max-width: 28rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.85rem;
    padding: 1.5rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }

  .curtain-pill {
    padding: 0.2rem 0.7rem;
    border-radius: 999px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-primary);
    font-size: 0.82em;
    font-weight: 700;
  }

  .claim-box {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    width: 100%;
    font-weight: 700;
  }

  .dock-bar {
    flex-shrink: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding-top: 0.25rem;
  }

  .dock-bar .grow {
    flex: 1;
    min-width: 9rem;
  }

  .notice.error {
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--danger-bg);
    border: 2px solid var(--danger-border);
    color: var(--danger-text);
    font-weight: 700;
    margin: 0;
  }

  .primary {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
    font-weight: 700;
  }

  .hint-btn {
    border-color: var(--tile-border);
    background: var(--tile-bg);
    color: var(--tile-text);
    font-weight: 800;
  }

  .hint-banner {
    padding: 0.45rem 0.75rem;
    background: var(--accent-soft);
    border-bottom: 2px solid var(--accent-primary);
    font-weight: 700;
    font-size: 0.92em;
    text-align: center;
  }
</style>
