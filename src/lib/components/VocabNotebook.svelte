<script lang="ts">
  import { getAllLocales } from '../../core/locale-registry';
  import { i18n } from '../../state/i18n.svelte';
  import { profileStore } from '../../state/profile.svelte';
  import {
    buildDictionaryLinks,
    deleteVocabWord,
    listVocabByLocale,
    recordVocabAttempt,
    saveVocabWord
  } from '../../storage/vocab-repo';
  import type { LocaleId, PartOfSpeech, VocabEntry } from '../../core/types';

  let { onBack }: { onBack: () => void } = $props();
  const locales = getAllLocales();

  let selectedLocale = $state<LocaleId>(profileStore.activeLocale);
  let layoutMode = $state<'compact' | 'list' | 'detailed'>('list');
  let entries = $state<VocabEntry[]>([]);
  let filter = $state<'all' | 'due' | 'weak'>('all');
  let search = $state('');
  let drillMode = $state<'list' | 'cloze' | 'mcq'>('list');
  let drillIdx = $state(0);
  let guess = $state('');
  let feedback = $state('');

  let editingKey = $state<string | null>(null);
  let editCanonical = $state('');
  let editPos = $state<PartOfSpeech>('Noun');
  let editNote = $state('');

  async function reload(): Promise<void> {
    entries = await listVocabByLocale(profileStore.active.id, selectedLocale);
  }

  $effect(() => {
    void profileStore.active.id;
    void selectedLocale;
    void reload();
  });

  function changeNotebookLocale(next: LocaleId): void {
    selectedLocale = next;
    profileStore.activeLocale = next;
    editingKey = null;
    drillIdx = 0;
    feedback = '';
  }

  function startEdit(item: VocabEntry): void {
    editingKey = item.normalizedKey;
    editCanonical = item.canonicalWord;
    editPos = item.partOfSpeech;
    editNote = item.userNote;
  }

  async function commitEdit(item: VocabEntry): Promise<void> {
    await saveVocabWord({
      profileId: item.profileId,
      locale: item.locale,
      rawWord: item.normalizedKey,
      canonicalWord: editCanonical,
      partOfSpeech: editPos,
      userNote: editNote
    });
    editingKey = null;
    await reload();
  }

  function truncateNote(note: string, maxLen = 42): string {
    const clean = note.trim();
    if (!clean) return '—';
    return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
  }

  let filtered = $derived.by(() => {
    const now = Date.now();
    const q = search.trim().toUpperCase();
    return entries.filter((e) => {
      if (filter === 'due' && now < e.nextReviewTimestamp) return false;
      if (filter === 'weak' && e.masteryLevel > 2) return false;
      if (q && !e.normalizedKey.includes(q) && !e.userNote.toUpperCase().includes(q)) return false;
      return true;
    });
  });

  let activeCard = $derived(filtered[drillIdx] ?? null);
  let mcqReady = $derived(entries.filter((e) => e.userNote.trim().length > 0).length >= 4);

  let mcqOptions = $derived.by(() => {
    if (!activeCard || !mcqReady) return [];
    const others = entries
      .filter((e) => e.normalizedKey !== activeCard.normalizedKey && e.userNote.trim().length > 0)
      .slice(0, 3)
      .map((e) => e.userNote);
    return [activeCard.userNote, ...others].sort();
  });

  function maskedWord(tiles: string[]): string {
    if (tiles.length <= 2) return tiles.join(' ');
    return [tiles[0], ...tiles.slice(1, -1).map(() => '_'), tiles[tiles.length - 1]].join(' ');
  }

  async function submitCloze(): Promise<void> {
    if (!activeCard) return;
    const ok = guess.trim().toUpperCase() === activeCard.normalizedKey;
    await recordVocabAttempt(activeCard, ok);
    feedback = ok
      ? (i18n.lang === 'fr' ? 'Correct !' : 'Correct!')
      : `${i18n.lang === 'fr' ? 'Attendu' : 'Expected'}: ${activeCard.canonicalWord}`;
    guess = '';
    await reload();
  }

  async function submitMcq(choice: string): Promise<void> {
    if (!activeCard) return;
    const ok = choice === activeCard.userNote;
    await recordVocabAttempt(activeCard, ok);
    feedback = ok
      ? (i18n.lang === 'fr' ? 'Correct !' : 'Correct!')
      : `${i18n.lang === 'fr' ? 'Attendu' : 'Expected'}: ${activeCard.userNote}`;
    await reload();
  }
</script>

<section class="notebook">
  <header class="head">
    <h2>{i18n.t('home_vocab')}</h2>
    <button onclick={onBack}>{i18n.lang === 'fr' ? 'Retour' : 'Back'}</button>
  </header>

  <div class="locale-selector-card">
    <label class="locale-label">
      <span>{i18n.lang === 'fr' ? 'Langue et liste spécifique :' : 'Language & Specific Word List:'}</span>
      <select
        aria-label="Vocabulary language list"
        value={selectedLocale}
        onchange={(e) => changeNotebookLocale(e.currentTarget.value as LocaleId)}
      >
        {#each locales as loc}
          <option value={loc.id}>{loc.short_code} · {loc.display_name} ({loc.id})</option>
        {/each}
      </select>
    </label>
    <span class="count-pill">
      {entries.length} {i18n.lang === 'fr' ? 'mots' : 'words'}
    </span>
  </div>

  <div class="bar">
    <div class="btn-group">
      <button class={{ active: drillMode === 'list' }} onclick={() => { drillMode = 'list'; feedback = ''; }}>
        {i18n.lang === 'fr' ? 'Liste' : 'Words'} ({filtered.length})
      </button>
      <button class={{ active: drillMode === 'cloze' }} onclick={() => { drillMode = 'cloze'; drillIdx = 0; feedback = ''; }}>
        {i18n.lang === 'fr' ? 'Rappel masqué' : 'Masked Recall'}
      </button>
      <button
        disabled={!mcqReady}
        class={{ active: drillMode === 'mcq' }}
        onclick={() => { drillMode = 'mcq'; drillIdx = 0; feedback = ''; }}
      >
        {i18n.lang === 'fr' ? 'QCM' : 'MCQ'} {mcqReady ? '' : '(4+)'}
      </button>
    </div>

    {#if drillMode === 'list'}
      <div class="btn-group" role="group" aria-label="Layout mode">
        <button class={{ active: layoutMode === 'compact' }} onclick={() => (layoutMode = 'compact')}>
          {i18n.lang === 'fr' ? 'Compact' : 'Compact'}
        </button>
        <button class={{ active: layoutMode === 'list' }} onclick={() => (layoutMode = 'list')}>
          {i18n.lang === 'fr' ? 'Tableau' : 'List'}
        </button>
        <button class={{ active: layoutMode === 'detailed' }} onclick={() => (layoutMode = 'detailed')}>
          {i18n.lang === 'fr' ? 'Détaillé' : 'Detailed'}
        </button>
      </div>
    {/if}
  </div>

  {#if drillMode === 'list'}
    <div class="bar">
      <select bind:value={filter}>
        <option value="all">{i18n.lang === 'fr' ? 'Tous les mots' : 'All Saved'}</option>
        <option value="due">{i18n.lang === 'fr' ? 'À réviser (SM-2)' : 'Due for Review'}</option>
        <option value="weak">{i18n.lang === 'fr' ? 'À renforcer (0–2)' : 'Needs Practice (0–2)'}</option>
      </select>
      <input
        type="search"
        placeholder={i18n.lang === 'fr' ? 'Rechercher...' : 'Search...'}
        bind:value={search}
      />
    </div>

    {#if editingKey}
      { const target = $derived(entries.find((e) => e.normalizedKey === editingKey)); }
      {#if target}
        <div class="edit-panel">
          <h3>{i18n.lang === 'fr' ? 'Modifier l’entrée :' : 'Edit Entry:'} {target.normalizedKey}</h3>
          <div class="edit-grid">
            <label>
              {i18n.lang === 'fr' ? 'Orthographe canonique' : 'Canonical Spelling'}
              <input type="text" bind:value={editCanonical} />
            </label>
            <label>
              {i18n.lang === 'fr' ? 'Catégorie grammaticale' : 'Part of Speech'}
              <select bind:value={editPos}>
                <option value="Noun">Noun</option>
                <option value="Verb">Verb</option>
                <option value="Adjective">Adjective</option>
                <option value="Adverb">Adverb</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>
          <label>
            {i18n.lang === 'fr' ? 'Note personnelle' : 'Personal Note'}
            <textarea rows="2" bind:value={editNote}></textarea>
          </label>
          <div class="btn-group">
            <button class="primary" onclick={() => commitEdit(target)}>
              {i18n.lang === 'fr' ? 'Enregistrer' : 'Save'}
            </button>
            <button onclick={() => (editingKey = null)}>
              {i18n.lang === 'fr' ? 'Annuler' : 'Cancel'}
            </button>
          </div>
        </div>
      {/if}
    {/if}

    {#if filtered.length === 0}
      <p class="empty-box">
        {i18n.lang === 'fr'
          ? `Aucun mot enregistré pour ${selectedLocale}.`
          : `No saved words for ${selectedLocale}.`}
      </p>
    {:else if layoutMode === 'compact'}
      <div class="compact-cloud">
        {#each filtered as item}
          <button class="word-pill" onclick={() => startEdit(item)} title={item.userNote || item.canonicalWord}>
            {item.canonicalWord}
          </button>
        {/each}
      </div>
    {:else if layoutMode === 'list'}
      <div class="table-wrap">
        <table class="vocab-table">
          <thead>
            <tr>
              <th>{i18n.lang === 'fr' ? 'Mot' : 'Word'}</th>
              <th>{i18n.lang === 'fr' ? 'Note' : 'Note'}</th>
              <th class="actions-col">{i18n.lang === 'fr' ? 'Actions' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {#each filtered as item}
              { const links = $derived(buildDictionaryLinks(item.locale, item.canonicalWord)); }
              <tr>
                <td><strong>{item.canonicalWord}</strong></td>
                <td class="note-cell">{truncateNote(item.userNote)}</td>
                <td class="actions-cell">
                  <a class="icon-btn" href={links.dictUri} title="Local Dictionary (dict://)" aria-label="Local Dictionary">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  </a>
                  <a class="icon-btn" href={links.webUri} target="_blank" rel="noopener noreferrer" title="Online Dictionary (Web)" aria-label="Online Dictionary">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                      <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                  </a>
                  <button class="icon-btn" onclick={() => startEdit(item)} title="Edit" aria-label="Edit">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                  </button>
                  <button
                    class="icon-btn danger"
                    onclick={async () => { await deleteVocabWord(item.profileId, item.locale, item.normalizedKey); await reload(); }}
                    title="Delete"
                    aria-label="Delete"
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
                    </svg>
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <ul class="cards">
        {#each filtered as item}
          { const links = $derived(buildDictionaryLinks(item.locale, item.canonicalWord)); }
          <li class="card">
            <div class="card-main">
              <div>
                <strong>{item.canonicalWord}</strong> ({item.partOfSpeech}) — {i18n.lang === 'fr' ? 'Maîtrise' : 'Mastery'} {item.masteryLevel}/5
                {#if item.rsDualScript}
                  <div>RS: {item.rsDualScript.latin} / {item.rsDualScript.cyrillic}</div>
                {/if}
                <p class="detail-note">{item.userNote || (i18n.lang === 'fr' ? '(Aucune note personnelle)' : '(No personal note)')}</p>
              </div>

              <div class="actions-cell">
                <a class="icon-btn" href={links.dictUri} title="Local Dictionary (dict://)" aria-label="Local Dictionary">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                </a>
                <a class="icon-btn" href={links.webUri} target="_blank" rel="noopener noreferrer" title="Online Dictionary (Web)" aria-label="Online Dictionary">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                </a>
                <button class="icon-btn" onclick={() => startEdit(item)} title="Edit" aria-label="Edit">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
                <button
                  class="icon-btn danger"
                  onclick={async () => { await deleteVocabWord(item.profileId, item.locale, item.normalizedKey); await reload(); }}
                  title="Delete"
                  aria-label="Delete"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
                  </svg>
                </button>
              </div>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  {:else if !activeCard}
    <p class="empty-box">{i18n.lang === 'fr' ? 'Aucune carte disponible pour ce filtre.' : 'No cards available for this filter.'}</p>
  {:else if drillMode === 'cloze'}
    <div class="drill">
      <p><strong>{i18n.lang === 'fr' ? 'Indice :' : 'Clue:'}</strong> {activeCard.userNote || '—'} [{activeCard.partOfSpeech}]</p>
      <p class="mask">{maskedWord(activeCard.tiles)}</p>
      <input type="text" placeholder={i18n.lang === 'fr' ? 'Saisir le mot complet...' : 'Type full word...'} bind:value={guess} />
      <div class="btn-group">
        <button class="primary" onclick={submitCloze}>{i18n.lang === 'fr' ? 'Vérifier' : 'Check'}</button>
        <button onclick={() => { drillIdx = (drillIdx + 1) % filtered.length; feedback = ''; }}>
          {i18n.lang === 'fr' ? 'Carte suivante' : 'Next Card'}
        </button>
      </div>
      {#if feedback}<p class="fb">{feedback}</p>{/if}
    </div>
  {:else}
    <div class="drill">
      <p class="mask">{activeCard.canonicalWord}</p>
      <div class="choices">
        {#each mcqOptions as opt}
          <button onclick={() => submitMcq(opt)}>{opt}</button>
        {/each}
      </div>
      <button onclick={() => { drillIdx = (drillIdx + 1) % filtered.length; feedback = ''; }}>
        {i18n.lang === 'fr' ? 'Carte suivante' : 'Next Card'}
      </button>
      {#if feedback}<p class="fb">{feedback}</p>{/if}
    </div>
  {/if}
</section>

<style>
  .notebook, .drill, .choices, .edit-panel {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .head, .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }
  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .locale-selector-card {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.85rem 1rem;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 2px solid var(--accent-primary);
  }
  .locale-label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    font-weight: 700;
  }
  .count-pill {
    font-weight: 800;
    padding: 0.25rem 0.7rem;
    border-radius: 999px;
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
  }
  .edit-panel {
    padding: 1rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--accent-primary);
  }
  .edit-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: 0.65rem;
  }
  .edit-panel label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-weight: 600;
  }
  .compact-cloud {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.9rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }
  .word-pill {
    min-height: 44px;
    padding: 0.35rem 0.85rem;
    font-weight: 700;
    background: var(--bg-elevated);
  }
  .table-wrap {
    width: 100%;
    overflow-x: auto;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }
  .vocab-table {
    width: 100%;
    border-collapse: collapse;
  }
  .vocab-table th, .vocab-table td {
    padding: 0.55rem 0.75rem;
    border-bottom: 1px solid var(--border-color);
    text-align: left;
  }
  .note-cell {
    color: var(--text-muted);
  }
  .actions-col {
    text-align: right;
  }
  .actions-cell {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.35rem;
  }
  .icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    border-radius: var(--radius-sm);
    border: 2px solid var(--border-color);
    background: var(--bg-elevated);
    color: var(--text-primary);
    text-decoration: none;
    cursor: pointer;
  }
  .icon-btn:hover {
    border-color: var(--accent-primary);
  }
  .icon-btn.danger:hover {
    border-color: var(--danger-border);
    color: var(--danger-text);
  }
  .cards {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .card, .drill, .empty-box {
    padding: 0.9rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-color);
  }
  .card-main {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }
  .detail-note {
    margin-top: 0.35rem;
    margin-bottom: 0;
    color: var(--text-muted);
  }
  .mask {
    font-size: 1.4em;
    font-weight: 700;
    letter-spacing: 0.1em;
  }
  button.active, .primary {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
    font-weight: 700;
  }
  .fb {
    font-weight: 700;
  }
</style>
