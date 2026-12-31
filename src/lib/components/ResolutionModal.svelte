<script lang="ts">
  import { gameStore } from '../../state/game.svelte';
  import WordInspectionSheet from './WordInspectionSheet.svelte';

  let inspectedWord = $state<string | null>(null);
</script>

{#if gameStore.resolution}
  <section class="modal">
    <h2>Round {gameStore.roundIndex + 1} Resolution</h2>
    <div class="table-wrap"><table>
      <thead>
        <tr>
          <th>Player</th>
          <th>Submission</th>
          <th>Status</th>
          <th>Points</th>
        </tr>
      </thead>
      <tbody>
        {#each gameStore.resolution.rows as row}
          <tr>
            <td>{row.name}</td>
            <td>
              {#if gameStore.resolution.kind === 'letters' && row.submission !== '—'}
                <button class="word-btn" onclick={() => (inspectedWord = row.submission)}>
                  {row.submission}
                </button>
              {:else}
                {row.submission}
              {/if}
            </td>
            <td>{row.valid ? 'Valid' : 'Invalid'} {row.note ? `(${row.note})` : ''}</td>
            <td>+{row.points}</td>
          </tr>
        {/each}
      </tbody>
    </table></div>

    {#if gameStore.resolution.solverWords}
      <div class="solver-box">
        <h3>
          Solver Best ({gameStore.resolution.solverWords.maxLength} letters,
          {gameStore.resolution.solverWords.elapsedMs.toFixed(1)} ms — tap any word to inspect)
        </h3>
        <div class="word-chips">
          {#each gameStore.resolution.solverWords.words.slice(0, 20) as w}
            <button class="word-btn" onclick={() => (inspectedWord = w.word)}>{w.word}</button>
          {/each}
        </div>
      </div>
    {/if}

    {#if inspectedWord}
      <WordInspectionSheet
        word={inspectedWord}
        locale={gameStore.localeId}
        onClose={() => (inspectedWord = null)}
      />
    {/if}

    {#if gameStore.resolution.solverNumbers}
      <div class="solver-box">
        <h3>
          Solver Optimal ({gameStore.resolution.solverNumbers.bestValue},
          {gameStore.resolution.solverNumbers.elapsedMs.toFixed(1)} ms)
        </h3>
        <ul>
          {#each gameStore.resolution.solverNumbers.steps as s}
            <li>{s.a} {s.op} {s.b} = {s.result}</li>
          {/each}
        </ul>
      </div>
    {/if}

    <button class="primary" onclick={() => { inspectedWord = null; void gameStore.nextRoundOrSummary(); }}>
      {gameStore.roundIndex + 1 < gameStore.roundSequence.length ? 'Next Round' : 'Match Summary'}
    </button>
  </section>
{/if}

<style>
  .modal {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.25rem;
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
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
  .solver-box {
    padding: 0.75rem;
    border: 1px solid var(--border-color);
  }
  .word-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .word-btn {
    min-height: 48px;
    padding: 0.35rem 0.65rem;
    border: 1px solid var(--border-color);
    background: var(--bg-primary);
    color: var(--text-primary);
    font-weight: 700;
    cursor: pointer;
  }
  .primary {
    min-height: 48px;
    background: var(--accent-primary);
    color: #ffffff;
    border: none;
    font-weight: 700;
    cursor: pointer;
  }
  .table-wrap { width: 100%; overflow-x: auto; }
</style>
