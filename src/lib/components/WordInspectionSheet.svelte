<script lang="ts">
  import { buildDictionaryLinks, saveVocabWord } from '../../storage/vocab-repo';
  import { profileStore } from '../../state/profile.svelte';
  import type { LocaleId, PartOfSpeech } from '../../core/types';

  let {
    word,
    locale,
    onClose
  }: {
    word: string;
    locale: LocaleId;
    onClose: () => void;
  } = $props();

  let canonical = $state("");
  $effect(() => { canonical = word; });
  let pos = $state<PartOfSpeech>('Noun');
  let note = $state('');
  let savedMessage = $state('');

  let links = $derived(buildDictionaryLinks(locale, canonical || word));

  async function handleSave(): Promise<void> {
    await saveVocabWord({
      profileId: profileStore.active.id,
      locale,
      rawWord: word,
      canonicalWord: canonical,
      partOfSpeech: pos,
      userNote: note
    });
    savedMessage = 'Saved to personal vocabulary.';
  }
</script>

<aside class="sheet" aria-label="Word inspection">
  <header class="sheet-head">
    <h3>Inspect: {word}</h3>
    <button onclick={onClose}>Close</button>
  </header>

  <div class="links">
    <a class="btn-link" href={links.dictUri}>Open in Local Dictionary (dict://)</a>
    <a class="btn-link" href={links.webUri} target="_blank" rel="noopener noreferrer">
      Open in Web Dictionary (HTTPS)
    </a>
  </div>

  <label>
    Canonical Orthography (with diacritics)
    <input type="text" bind:value={canonical} />
  </label>

  <label>
    Grammatical Category
    <select bind:value={pos}>
      <option value="Noun">Noun</option>
      <option value="Verb">Verb</option>
      <option value="Adjective">Adjective</option>
      <option value="Adverb">Adverb</option>
      <option value="Other">Other</option>
    </select>
  </label>

  <label>
    Personal Definition / Gloss
    <textarea rows="3" placeholder="Enter your definition or translation..." bind:value={note}></textarea>
  </label>

  {#if savedMessage}
    <p class="ok">{savedMessage}</p>
  {/if}

  <button class="primary" onclick={handleSave}>Save to Personal Vocabulary</button>
</aside>

<style>
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem;
    margin-top: 0.75rem;
    background: var(--bg-surface);
    border: 2px solid var(--accent-primary);
  }
  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .btn-link {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    padding: 0 0.75rem;
    border: 2px solid var(--border-color);
    color: var(--text-primary);
    text-decoration: none;
    font-weight: 600;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-weight: 600;
  }
  input, select, textarea, button {
    min-height: 48px;
    font-size: inherit;
    padding: 0.4rem;
  }
  .primary {
    background: var(--accent-primary);
    color: #ffffff;
    border: none;
    font-weight: 700;
    cursor: pointer;
  }
  .ok {
    font-weight: 700;
    color: var(--accent-primary);
  }
</style>
