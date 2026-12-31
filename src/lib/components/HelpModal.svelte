<script lang="ts">
  import { i18n } from '../../state/i18n.svelte';

  export type HelpTopic =
    | 'setup'
    | 'letters'
    | 'numbers'
    | 'anagram'
    | 'arith'
    | 'algebra'
    | 'daily'
    | 'grid';

  let { topic, onClose }: { topic: HelpTopic; onClose: () => void } = $props();

  let content = $derived.by(() => {
    const fr = i18n.lang === 'fr';
    switch (topic) {
      case 'setup':
        return {
          title: fr ? 'Aide — Configuration de la partie' : 'Help — Match Setup',
          bullets: fr
            ? [
                'Langue du jeu : choisit l’alphabet, la pondération du tirage et le dictionnaire de validation.',
                'Solo vs Pass & Play : jouez seul contre le solveur ou à 2–6 joueurs sur le même appareil avec écran de confidentialité.',
                'Classique 1987 : 9 lettres, 6 pts compte exact / 3 pts approche. Moderne : 10 lettres, 10 pts / 7 pts.',
                'Junior : 7 lettres, 4 plaques, cible à 2 chiffres et chronomètre détendu de 90 secondes.'
              ]
            : [
                'Game Language: selects the alphabet, weighted letter frequencies, and validation dictionary.',
                'Solo vs Pass & Play: play solo against the solver or 2–6 players on one device with a blind handoff screen.',
                'Classic 1987: 9 letters, 6 pts exact / 3 pts closest. Modern: 10 letters, 10 pts / 7 pts.',
                'Junior: 7 letters, 4 plaques, 2-digit target, and a relaxed 90-second timer.'
              ]
        };
      case 'letters':
        return {
          title: fr ? 'Règles — Le Mot le Plus Long' : 'Rules — Longest Word',
          bullets: fr
            ? [
                'Tirez des voyelles et des consonnes jusqu’à compléter le tirage (ou utilisez Tirage auto).',
                'Formez le mot valide le plus long possible en utilisant chaque carte tirée au maximum une fois.',
                'Glissez-déposez les cartes entre la rangée du haut et la rangée du bas pour réorganiser vos lettres, ou cliquez/tapez au clavier.',
                'Utilisez le bouton Indice en bas de l’écran pour obtenir progressivement la longueur maximale, la première lettre ou un exemple.'
              ]
            : [
                'Draw vowels and consonants to fill the rack (or use Auto-draw).',
                'Build the longest valid dictionary word using each drawn card at most once.',
                'Drag and drop cards between Row 1 and Row 2 to rearrange letters, or tap/type on your keyboard.',
                'Use the Hint button in the bottom dock to progressively reveal the max length, starting letter, or an optimal word.'
              ]
        };
      case 'numbers':
        return {
          title: fr ? 'Règles — Le Compte est Bon' : 'Rules — Numbers Round',
          bullets: fr
            ? [
                'Atteignez le nombre cible (ou approchez-vous au plus près) à l’aide des 4 opérations (+, −, ×, ÷).',
                'Touchez une première carte, puis un opérateur, puis une seconde carte pour créer une carte résultat intermédiaire.',
                'Chaque carte ne peut être utilisée qu’une seule fois. Seuls les entiers strictement positifs et les divisions exactes sont autorisés.',
                'Utilisez le bouton Indice en bas de l’écran pour révéler les étapes du solveur optimal.'
              ]
            : [
                'Reach the target number (or get as close as possible) using +, −, ×, and ÷.',
                'Tap a first card, choose an operator, and tap a second card to create an intermediate result card.',
                'Each card can be used at most once. Only strictly positive integers and exact divisions without remainder are valid.',
                'Use the Hint button in the bottom dock to reveal optimal solver steps one at a time.'
              ]
        };
      case 'anagram':
        return {
          title: fr ? 'Entraînement — Anagrammes' : 'Training — Anagrams',
          bullets: fr
            ? [
                'Trouvez un maximum de mots de 4 lettres ou plus à partir du tirage de 8 cartes.',
                'Activez « Vocabulaire courant » pour cibler les 25 000 mots les plus fréquents, ou désactivez-le pour tout le dictionnaire.'
              ]
            : [
                'Find as many 4+ letter words as possible from the 8-card rack.',
                'Toggle "Common vocabulary only" to focus on the top 25,000 words, or uncheck it to include the entire dictionary.'
              ]
        };
      case 'arith':
        return {
          title: fr ? 'Entraînement — Calcul mental (5 niveaux)' : 'Training — 5-Tier Arithmetic',
          bullets: fr
            ? [
                'Progressez du Niveau 1 (additions et tables simples) au Niveau 5 (produits à deux chiffres rapides).',
                'Idéal pour automatiser les combinaisons fréquentes du Compte est Bon.'
              ]
            : [
                'Progress from Tier 1 (foundational sums & tables) to Tier 5 (rapid two-digit products).',
                'Designed to build instant number sense for Numbers rounds.'
              ]
        };
      case 'algebra':
        return {
          title: fr ? 'Entraînement — Lois algébriques & parenthèses' : 'Training — Algebraic Laws',
          bullets: fr
            ? [
                '1. Priorité des parenthèses : calculez d’abord l’intérieur des parenthèses.',
                '2. Regroupement associatif : repérez les paires faciles comme 25 × 4 = 100.',
                '3. Piège de soustraction : a − (b − c) ≠ (a − b) − c.',
                '4. Distributivité : décomposez a × (100 + k) en (a × 100) + (a × k).'
              ]
            : [
                '1. Operator precedence: always evaluate inside parentheses first.',
                '2. Associative regrouping: spot friendly pairs such as 25 × 4 = 100.',
                '3. Non-associative subtraction trap: a − (b − c) ≠ (a − b) − c.',
                '4. Distributive shortcuts: split a × (100 + k) into (a × 100) + (a × k).'
              ]
        };
      case 'daily':
        return {
          title: fr ? 'Défi du jour' : 'Daily Challenge',
          bullets: fr
            ? [
                'Un tirage déterministe identique pour tous les joueurs à la date du jour (AAAA-MM-JJ).',
                'Comparez vos trouvailles avec la solution optimale du solveur.'
              ]
            : [
                'A deterministic draw seeded by today’s date (YYYY-MM-DD), identical for every player.',
                'Compare your solution against the solver’s optimal benchmark.'
              ]
        };
      case 'grid':
        return {
          title: fr ? 'Grilles multiplicatives croisées' : 'Cross-Multiplication Grids',
          bullets: fr
            ? [
                'Remplissez chaque case avec un chiffre de 1 à 9 afin que le produit de chaque ligne et de chaque colonne corresponde aux cibles.',
                'Les cases pré-remplies servent de points d’ancrage.'
              ]
            : [
                'Fill every cell with a digit from 1 to 9 so that each row product and column product matches the edge targets.',
                'Pre-filled anchor cells remain locked.'
              ]
        };
    }
  });
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onClose(); }} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onClose}>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header class="dialog-head">
      <h2 id="help-title">{content.title}</h2>
      <button onclick={onClose} aria-label="Close help">✕</button>
    </header>
    <ul class="help-list">
      {#each content.bullets as line}
        <li>{line}</li>
      {/each}
    </ul>
    <button class="primary close-btn" onclick={onClose}>
      {i18n.lang === 'fr' ? 'Compris' : 'Got it'}
    </button>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: rgba(15, 23, 42, 0.65);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .dialog {
    width: 100%;
    max-width: 34rem;
    max-height: 85dvh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 2px solid var(--accent-primary);
    box-shadow: var(--shadow-card);
  }
  .dialog-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
  }
  .dialog-head h2 {
    margin-bottom: 0;
    font-size: 1.2em;
  }
  .help-list {
    margin: 0;
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .close-btn {
    width: 100%;
  }
  .primary {
    background: var(--accent-primary);
    color: var(--accent-text);
    border-color: var(--accent-primary);
    font-weight: 700;
  }
</style>
