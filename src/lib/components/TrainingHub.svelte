<script lang="ts">
  import { getAllLocales } from '../../core/locale-registry';
  import { profileStore } from '../../state/profile.svelte';
  import HelpModal from './HelpModal.svelte';
  import { getLocaleConfig } from '../../core/locale-registry';
  import { autoDrawLetters, drawNumbersRound } from '../../core/draw-generator';
  import { mulberry32, seedFromDate } from '../../core/prng';
  import { solveNumbersAsync, solveWordsAsync } from '../../core/solver-client';
  import {
    generateAlgebraicDrill,
    generateArithmeticDrill,
    generateCrossGrid,
    type AlgebraicDrill,
    type ArithmeticDrill,
    type CrossGrid
  } from '../../core/trainers-math';

  let { onBack }: { onBack: () => void } = $props();

  let tab = $state<'anagram' | 'arith' | 'algebra' | 'daily' | 'grid'>('anagram');
  let showHelp = $state(false);

  // Anagram & frequency-tiered drill state
  let commonOnly = $state(true);
  let anagramRack = $state<string[]>([]);
  let anagramTargets = $state<string[]>([]);
  let anagramFound = $state<string[]>([]);
  let anagramInput = $state('');
  let anagramMsg = $state('');

  // 5-tier arithmetic drill state
  let arithTier = $state<1 | 2 | 3 | 4 | 5>(1);
  let arithDrill = $state<ArithmeticDrill>(generateArithmeticDrill(1));
  let arithAnswer = $state('');
  let arithMsg = $state('');

  // Algebraic laws trainer state
  let algMode = $state<'precedence' | 'associative' | 'trap' | 'distributive'>('precedence');
  let algDrill = $state<AlgebraicDrill>(generateAlgebraicDrill('precedence'));
  let algAnswer = $state('');
  let algChoice = $state<number | null>(null);
  let algMsg = $state('');

  // Date-seeded daily challenge state
  let dailyLetters = $state<string[]>([]);
  let dailyPlaques = $state<number[]>([]);
  let dailyTarget = $state(0);
  let dailySolverSummary = $state('');

  // Cross-multiplication grid state
  let gridMode = $state<'easy3' | 'std3' | 'expert4'>('std3');
  let grid = $state<CrossGrid>(generateCrossGrid('std3'));
  let userGrid = $state<string[][]>([]);
  let gridMsg = $state('');

  function initGrid(mode: 'easy3' | 'std3' | 'expert4'): void {
    gridMode = mode;
    const g = generateCrossGrid(mode);
    grid = g;
    userGrid = g.solution.map((row, r) =>
      row.map((val, c) => (g.anchors[r][c] ? String(val) : ''))
    );
    gridMsg = '';
  }

  initGrid('std3');

  async function newAnagramRack(): Promise<void> {
    anagramMsg = '';
    anagramFound = [];
    anagramInput = '';
    const cfg = getLocaleConfig(profileStore.activeLocale);
    const rack = autoDrawLetters(cfg, 8);
    const res = await solveWordsAsync(profileStore.activeLocale, rack, commonOnly);
    anagramRack = rack;
    anagramTargets = res.words.filter((w) => w.length >= 4).map((w) => w.word);
  }

  function submitAnagram(): void {
    const w = anagramInput.trim().toUpperCase();
    anagramInput = '';
    if (!w) return;
    if (anagramFound.includes(w)) {
      anagramMsg = 'Already found.';
      return;
    }
    if (anagramTargets.includes(w)) {
      anagramFound = [...anagramFound, w];
      anagramMsg = `Found ${w}! (${anagramFound.length}/${anagramTargets.length})`;
    } else {
      anagramMsg = `${w} is not in the ${commonOnly ? 'Common' : 'Full'} target list.`;
    }
  }

  function checkArith(): void {
    const ok = Number(arithAnswer) === arithDrill.answer;
    arithMsg = ok ? 'Correct!' : `Incorrect (expected ${arithDrill.answer})`;
    if (ok) {
      arithDrill = generateArithmeticDrill(arithTier);
      arithAnswer = '';
    }
  }

  function checkAlgebra(): void {
    const numOk = Number(algAnswer) === algDrill.answer;
    const choiceOk =
      algDrill.bestChoiceIndex === undefined || algChoice === algDrill.bestChoiceIndex;
    algMsg =
      numOk && choiceOk
        ? `Correct! ${algDrill.explanation}`
        : `Review: ${algDrill.explanation}`;
  }

  async function loadDailyChallenge(): Promise<void> {
    const isoDate = new Date().toISOString().slice(0, 10);
    const rng = mulberry32(seedFromDate(isoDate));
    const cfg = getLocaleConfig(profileStore.activeLocale);
    dailyLetters = autoDrawLetters(cfg, 10, rng);
    const num = drawNumbersRound(false, rng);
    dailyPlaques = num.plaques;
    dailyTarget = num.target;
    const wSol = await solveWordsAsync(profileStore.activeLocale, dailyLetters, false);
    const nSol = await solveNumbersAsync(dailyPlaques, dailyTarget);
    dailySolverSummary = `Seed ${isoDate} — Best word length: ${wSol.maxLength} | Best number: ${nSol.bestValue} (${nSol.steps.length} steps)`;
  }

  function verifyGrid(): void {
    for (let r = 0; r < grid.size; r++) {
      let rowProd = 1;
      for (let c = 0; c < grid.size; c++) {
        const v = Number(userGrid[r]?.[c]);
        if (!Number.isInteger(v) || v < 1 || v > 9) {
          gridMsg = 'Every cell must contain an integer from 1 to 9.';
          return;
        }
        rowProd *= v;
      }
      if (rowProd !== grid.rowProducts[r]) {
        gridMsg = `Row ${r + 1} product mismatch.`;
        return;
      }
    }
    for (let c = 0; c < grid.size; c++) {
      let colProd = 1;
      for (let r = 0; r < grid.size; r++) colProd *= Number(userGrid[r][c]);
      if (colProd !== grid.colProducts[c]) {
        gridMsg = `Column ${c + 1} product mismatch.`;
        return;
      }
    }
    gridMsg = 'Grid solved!';
  }
</script>

{#if showHelp}
  <HelpModal topic={tab} onClose={() => (showHelp = false)} />
{/if}

<section class="suite">
  <header class="head">
    <h2>Cognitive Training Suite</h2>
    <div class="bar">
      <select
        aria-label="Dictionary locale"
        value={profileStore.activeLocale}
        onchange={(e) => (profileStore.activeLocale = e.currentTarget.value as LocaleId)}
      >
        {#each getAllLocales() as loc}
          <option value={loc.id}>{loc.display_name} ({loc.short_code})</option>
        {/each}
      </select>
      <button onclick={() => (showHelp = true)} aria-label="Help" title="Help">?</button>
      <button onclick={onBack}>Back</button>
    </div>
  </header>

  <nav class="tabs">
    <button class={{ active: tab === 'anagram' }} onclick={() => (tab = 'anagram')}>Anagrams</button>
    <button class={{ active: tab === 'arith' }} onclick={() => (tab = 'arith')}>5-Tier Arithmetic</button>
    <button class={{ active: tab === 'algebra' }} onclick={() => (tab = 'algebra')}>Algebraic Laws</button>
    <button class={{ active: tab === 'daily' }} onclick={() => { tab = 'daily'; void loadDailyChallenge(); }}>
      Daily Challenge
    </button>
    <button class={{ active: tab === 'grid' }} onclick={() => (tab = 'grid')}>Cross-Grids</button>
  </nav>

  {#if tab === 'anagram'}
    <div class="panel">
      <div class="bar">
        <label>
          <input type="checkbox" bind:checked={commonOnly} />
          Common vocabulary only (Top 25,000)
        </label>
        <button class="primary" onclick={newAnagramRack}>Generate 8-Tile Rack</button>
      </div>
      {#if anagramRack.length > 0}
        <p class="rack">{anagramRack.join(' · ')}</p>
        <p>Found {anagramFound.length} of {anagramTargets.length} words (≥ 4 tiles)</p>
        <div class="bar">
          <input type="text" placeholder="Enter word..." bind:value={anagramInput} />
          <button class="primary" onclick={submitAnagram}>Check</button>
        </div>
        {#if anagramMsg}<p class="msg">{anagramMsg}</p>{/if}
      {/if}
    </div>
  {:else if tab === 'arith'}
    <div class="panel">
      <div class="bar">
        <label>
          Tier (1 = Age 10+ → 5 = Expert)
          <select
            value={arithTier}
            onchange={(e) => {
              arithTier = Number(e.currentTarget.value) as 1 | 2 | 3 | 4 | 5;
              arithDrill = generateArithmeticDrill(arithTier);
              arithMsg = '';
            }}
          >
            <option value={1}>Tier 1 — Foundational</option>
            <option value={2}>Tier 2 — Elementary</option>
            <option value={3}>Tier 3 — Intermediate</option>
            <option value={4}>Tier 4 — Numbers Game Prep</option>
            <option value={5}>Tier 5 — Expert</option>
          </select>
        </label>
      </div>
      <p class="expr">{arithDrill.prompt} = ?</p>
      <div class="bar">
        <input type="number" bind:value={arithAnswer} />
        <button class="primary" onclick={checkArith}>Submit</button>
      </div>
      {#if arithMsg}<p class="msg">{arithMsg}</p>{/if}
    </div>
  {:else if tab === 'algebra'}
    <div class="panel">
      <div class="bar">
        <select
          value={algMode}
          onchange={(e) => {
            algMode = e.currentTarget.value as 'precedence' | 'associative' | 'trap' | 'distributive';
            algDrill = generateAlgebraicDrill(algMode);
            algAnswer = '';
            algChoice = null;
            algMsg = '';
          }}
        >
          <option value="precedence">1. Operator Precedence</option>
          <option value="associative">2. Associative Regrouping</option>
          <option value="trap">3. Non-Associative Subtraction Trap</option>
          <option value="distributive">4. Distributive Shortcuts</option>
        </select>
        <button onclick={() => { algDrill = generateAlgebraicDrill(algMode); algAnswer = ''; algChoice = null; algMsg = ''; }}>
          New Expression
        </button>
      </div>
      <p class="expr">{algDrill.expression}</p>
      {#if algDrill.choices}
        <div class="bar">
          {#each algDrill.choices as ch, i}
            <button class={{ active: algChoice === i }} onclick={() => (algChoice = i)}>{ch}</button>
          {/each}
        </div>
      {/if}
      <div class="bar">
        <input type="number" placeholder="Result..." bind:value={algAnswer} />
        <button class="primary" onclick={checkAlgebra}>Verify</button>
      </div>
      {#if algMsg}<p class="msg">{algMsg}</p>{/if}
    </div>
  {:else if tab === 'daily'}
    <div class="panel">
      <p><strong>Letters (10):</strong> {dailyLetters.join(' ')}</p>
      <p><strong>Numbers (Target {dailyTarget}):</strong> {dailyPlaques.join(', ')}</p>
      {#if dailySolverSummary}<p class="msg">{dailySolverSummary}</p>{/if}
    </div>
  {:else}
    <div class="panel">
      <div class="bar">
        <button class={{ active: gridMode === 'easy3' }} onclick={() => initGrid('easy3')}>3×3 Easy</button>
        <button class={{ active: gridMode === 'std3' }} onclick={() => initGrid('std3')}>3×3 Standard</button>
        <button class={{ active: gridMode === 'expert4' }} onclick={() => initGrid('expert4')}>4×4 Expert</button>
      </div>
      <table class="cgrid">
        <tbody>
          {#each grid.solution as row, r}
            <tr>
              {#each row as _, c}
                <td>
                  <input
                    class="cell"
                    type="number"
                    min="1"
                    max="9"
                    disabled={grid.anchors[r][c]}
                    bind:value={userGrid[r][c]}
                  />
                </td>
              {/each}
              <td class="prod">= {grid.rowProducts[r]}</td>
            </tr>
          {/each}
          <tr>
            {#each grid.colProducts as cp}
              <td class="prod">={cp}</td>
            {/each}
            <td></td>
          </tr>
        </tbody>
      </table>
      <button class="primary" onclick={verifyGrid}>Check Grid</button>
      {#if gridMsg}<p class="msg">{gridMsg}</p>{/if}
    </div>
  {/if}
</section>

<style>
  .suite, .panel {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }
  .head, .tabs, .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    justify-content: space-between;
  }
  .panel {
    padding: 1rem;
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }
  .rack, .expr {
    font-size: 1.4em;
    font-weight: 700;
  }
  .cgrid {
    border-collapse: collapse;
    width: fit-content;
  }
  .cgrid td {
    border: 1px solid var(--border-color);
    padding: 0.25rem;
    text-align: center;
  }
  .cell {
    width: 3rem;
    height: 3rem;
    text-align: center;
    font-weight: 700;
  }
  .prod {
    font-weight: 700;
    padding: 0 0.5rem;
  }
  button, select, input[type="text"], input[type="number"] {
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
  .msg {
    font-weight: 700;
  }
</style>
