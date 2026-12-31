import { autoDrawLetters, drawNumbersRound, drawSingleTile, getQuotas } from '../core/draw-generator';
import { getLocaleConfig } from '../core/locale-registry';
import { solveNumbersAsync, solveWordsAsync } from '../core/solver-client';
import {
  scoreMultiplayerLetters,
  scoreSoloLetters,
  scoreSoloNumbers,
  validateNumbersSteps,
  type PlayerLettersEntry
} from '../core/scoring';
import type {
  CalcStep,
  LocaleId,
  NumberSolveResult,
  RoundKind,
  RulesetPreset,
  TimerPreset,
  WordSolveResult
} from '../core/types';

export type MatchPhase =
  | 'SETUP'
  | 'DRAW'
  | 'REFLECTION'
  | 'HANDOFF_CURTAIN'
  | 'BLIND_ENTRY'
  | 'RESOLUTION'
  | 'MATCH_SUMMARY';

export interface ActivePlaque {
  id: number;
  value: number;
  consumed: boolean;
  isIntermediate: boolean;
}

export interface PlayerSlot {
  name: string;
  score: number;
}

export interface RoundResolution {
  kind: RoundKind;
  rows: { name: string; submission: string; valid: boolean; points: number; note?: string }[];
  solverWords?: WordSolveResult;
  solverNumbers?: NumberSolveResult;
}

class GameStore {
  phase = $state<MatchPhase>('SETUP');
  localeId = $state<LocaleId>('fr-FR');
  mode = $state<'solo' | 'pass_and_play'>('solo');
  soloFilter = $state<'mixed' | 'letters_only' | 'numbers_only'>('mixed');
  ruleset = $state<RulesetPreset>('classic1987');
  timerPreset = $state<TimerPreset>('official');
  cycles = $state<number>(1);

  players = $state<PlayerSlot[]>([{ name: 'Player 1', score: 0 }]);
  roundIndex = $state<number>(0);
  roundKind = $state<RoundKind>('letters');

  // Letters state
  targetTileCount = $state<number>(9);
  drawnRack = $state<string[]>([]);
  upperTiles = $state<string[]>([]);
  lowerTiles = $state<string[]>([]);
  drawCounts = new Map<string, number>();

  // Numbers state
  initialPlaques = $state<number[]>([]);
  boardPlaques = $state<ActivePlaque[]>([]);
  targetNumber = $state<number>(0);
  steps = $state<CalcStep[]>([]);
  selectedPlaqueId = $state<number | null>(null);
  selectedOp = $state<'+' | '-' | '×' | '÷' | null>(null);
  declaredPlaqueId = $state<number | null>(null);
  inlineNotice = $state<string>('');

  // Timer & solver state
  remainingMs = $state<number>(45000);
  timerRunning = $state<boolean>(false);
  totalDurationMs = $state<number>(45000);
  wordSolution = $state<WordSolveResult | null>(null);
  numberSolution = $state<NumberSolveResult | null>(null);
  loadingError = $state<string>('');

  // Pass-and-play blind submission state
  handoffPlayerIdx = $state<number>(0);
  claimedInput = $state<number>(0);
  mpLettersEntries: PlayerLettersEntry[] = [];
  mpNumbersEntries: { playerIndex: number; name: string; claimed: number; steps: CalcStep[]; actual: number }[] = [];

  resolution = $state<RoundResolution | null>(null);
  private rafId: number | null = null;
  private lastTick = 0;

  roundSequence = $derived.by(() => {
    const base: RoundKind[] =
      this.mode === 'solo' && this.soloFilter === 'letters_only'
        ? ['letters', 'letters', 'letters']
        : this.mode === 'solo' && this.soloFilter === 'numbers_only'
          ? ['numbers', 'numbers', 'numbers']
          : this.mode === 'pass_and_play' && this.players.length === 3
            ? ['letters', 'letters', 'letters', 'numbers']
            : ['letters', 'letters', 'numbers'];
    const seq: RoundKind[] = [];
    for (let c = 0; c < this.cycles; c++) seq.push(...base);
    return seq;
  });

  vowelCount = $derived.by(() => {
    const cfg = getLocaleConfig(this.localeId);
    const vSet = new Set(cfg.alphabet.filter((g) => g.type === 'vowel').map((g) => g.glyph));
    return this.drawnRack.filter((t) => vSet.has(t)).length;
  });

  consonantCount = $derived(this.drawnRack.length - this.vowelCount);

  canDrawVowel = $derived.by(() => {
    const q = getQuotas(this.targetTileCount);
    return this.drawnRack.length < this.targetTileCount && this.vowelCount < q.maxV;
  });

  canDrawConsonant = $derived.by(() => {
    const q = getQuotas(this.targetTileCount);
    return this.drawnRack.length < this.targetTileCount && this.consonantCount < q.maxC;
  });

  configurePlayers(count: number, names: string[]): void {
    this.players = Array.from({ length: count }, (_, i) => ({
      name: names[i]?.trim() || `Player ${i + 1}`,
      score: 0
    }));
  }

  async startMatch(localeId: LocaleId): Promise<void> {
    this.localeId = localeId;
    this.loadingError = '';
    this.roundIndex = 0;
    this.players = this.players.map((p) => ({ ...p, score: 0 }));
    await this.beginRound();
  }

  async beginRound(): Promise<void> {
    this.stopTimer();
    this.inlineNotice = '';
    this.resolution = null;
    this.wordSolution = null;
    this.numberSolution = null;

    const kind = this.roundSequence[this.roundIndex] ?? 'letters';
    this.roundKind = kind;
    const isJunior = this.ruleset === 'junior';
    const dur =
      this.timerPreset === 'untimed'
        ? 0
        : isJunior || this.timerPreset === 'relaxed'
          ? 90000
          : 45000;
    this.totalDurationMs = dur;
    this.remainingMs = dur;

    if (kind === 'letters') {
      this.targetTileCount = isJunior ? 7 : this.ruleset === 'classic1987' ? 9 : 10;
      this.drawnRack = [];
      this.upperTiles = [];
      this.lowerTiles = [];
      this.drawCounts.clear();
      this.phase = 'DRAW';
    } else {
      const draw = drawNumbersRound(isJunior);
      this.initialPlaques = draw.plaques;
      this.targetNumber = draw.target;
      this.resetNumbersBoard();
      this.phase = 'REFLECTION';
      this.startTimer();
      try {
        this.numberSolution = await solveNumbersAsync(draw.plaques, draw.target);
      } catch (e) {
        this.loadingError = String(e);
      }
    }
  }

  async drawTile(kind: 'vowel' | 'consonant'): Promise<void> {
    if (this.phase !== 'DRAW' || this.drawnRack.length >= this.targetTileCount) return;
    const cfg = getLocaleConfig(this.localeId);
    const tile = drawSingleTile(cfg, kind, this.drawCounts);
    this.drawnRack = [...this.drawnRack, tile];
    if (this.drawnRack.length === this.targetTileCount) {
      await this.finalizeLettersDraw();
    }
  }

  async autoDrawAll(): Promise<void> {
    if (this.phase !== 'DRAW') return;
    const cfg = getLocaleConfig(this.localeId);
    this.drawnRack = autoDrawLetters(cfg, this.targetTileCount);
    await this.finalizeLettersDraw();
  }

  private async finalizeLettersDraw(): Promise<void> {
    this.upperTiles = [...this.drawnRack];
    this.lowerTiles = [];
    this.phase = "REFLECTION";
    this.startTimer();
    try {
      this.wordSolution = await solveWordsAsync(this.localeId, this.drawnRack, false);
    } catch (e) {
      this.loadingError = String(e);
    }
  }

  resetNumbersBoard(): void {
    this.boardPlaques = this.initialPlaques.map((v, idx) => ({
      id: idx + 1,
      value: v,
      consumed: false,
      isIntermediate: false
    }));
    this.steps = [];
    this.selectedPlaqueId = null;
    this.selectedOp = null;
    this.declaredPlaqueId = null;
    this.inlineNotice = '';
  }

  undoNumberStep(): void {
    if (this.steps.length === 0) return;
    const prevSteps = this.steps.slice(0, -1);
    this.resetNumbersBoard();
    for (const s of prevSteps) {
      const pA = this.boardPlaques.find((p) => !p.consumed && p.value === s.a);
      if (pA) this.tapPlaque(pA.id);
      this.tapOperator(s.op);
      const pB = this.boardPlaques.find((p) => !p.consumed && p.value === s.b);
      if (pB) this.tapPlaque(pB.id);
    }
  }

  tapPlaque(id: number): void {
    const target = this.boardPlaques.find((p) => p.id === id && !p.consumed);
    if (!target) return;
    this.inlineNotice = '';

    if (this.selectedPlaqueId === null) {
      this.selectedPlaqueId = id;
      this.declaredPlaqueId = id;
      return;
    }
    if (this.selectedPlaqueId === id) {
      this.selectedPlaqueId = null;
      this.selectedOp = null;
      return;
    }
    if (!this.selectedOp) {
      this.selectedPlaqueId = id;
      this.declaredPlaqueId = id;
      return;
    }

    const first = this.boardPlaques.find((p) => p.id === this.selectedPlaqueId)!;
    const a = first.value;
    const b = target.value;
    const op = this.selectedOp;

    if (op === '-' && a - b <= 0) {
      this.inlineNotice = 'err_negative_sub';
      this.selectedPlaqueId = null;
      this.selectedOp = null;
      return;
    }
    if (op === '÷' && (b === 0 || a % b !== 0)) {
      this.inlineNotice = 'err_non_exact_div';
      this.selectedPlaqueId = null;
      this.selectedOp = null;
      return;
    }

    const result =
      op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : (a / b) | 0;
    const newId = this.boardPlaques.length + 1;
    this.boardPlaques = this.boardPlaques
      .map((p) => (p.id === first.id || p.id === target.id ? { ...p, consumed: true } : p))
      .concat({ id: newId, value: result, consumed: false, isIntermediate: true });

    this.steps = [...this.steps, { a, op, b, result }];
    this.selectedPlaqueId = null;
    this.selectedOp = null;
    this.declaredPlaqueId = newId;
  }

  tapOperator(op: '+' | '-' | '×' | '÷'): void {
    if (this.selectedPlaqueId !== null) this.selectedOp = op;
  }

  getCurrentDeclaredNumber(): number {
    if (this.declaredPlaqueId !== null) {
      const p = this.boardPlaques.find((x) => x.id === this.declaredPlaqueId && !x.consumed);
      if (p) return p.value;
    }
    if (this.steps.length > 0) return this.steps[this.steps.length - 1].result;
    let best = this.initialPlaques[0];
    for (const v of this.initialPlaques) {
      if (Math.abs(this.targetNumber - v) < Math.abs(this.targetNumber - best)) best = v;
    }
    return best;
  }

  startTimer(): void {
    if (this.timerPreset === 'untimed' || this.timerRunning) return;
    this.timerRunning = true;
    this.lastTick = performance.now();
    const loop = (now: number) => {
      const dt = now - this.lastTick;
      this.lastTick = now;
      this.remainingMs = Math.max(0, this.remainingMs - dt);
      if (this.remainingMs <= 0) {
        this.onReflectionComplete();
        return;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  pauseTimer(): void {
    this.timerRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  stopTimer(): void {
    this.pauseTimer();
  }

  resetAndStartTimer(): void {
    this.pauseTimer();
    if (this.totalDurationMs > 0) {
      this.remainingMs = this.totalDurationMs;
      this.startTimer();
    }
  }

  onReflectionComplete(): void {
    this.stopTimer();
    if (this.mode === 'solo') {
      this.resolveSoloRound();
    } else {
      this.handoffPlayerIdx = 0;
      this.mpLettersEntries = [];
      this.mpNumbersEntries = [];
      this.claimedInput = this.roundKind === 'letters' ? 0 : this.targetNumber;
      this.phase = 'HANDOFF_CURTAIN';
    }
  }

  beginBlindEntry(): void {
    this.upperTiles = [...this.drawnRack];
    this.lowerTiles = [];
    if (this.roundKind === 'numbers') this.resetNumbersBoard();
    this.phase = 'BLIND_ENTRY';
  }

  lockInBlindEntry(): void {
    const idx = this.handoffPlayerIdx;
    const player = this.players[idx];
    if (this.roundKind === 'letters') {
      this.mpLettersEntries.push({
        playerIndex: idx,
        name: player.name,
        claimedLength: Number(this.claimedInput) || 0,
        submittedTiles: [...this.lowerTiles]
      });
    } else {
      this.mpNumbersEntries.push({
        playerIndex: idx,
        name: player.name,
        claimed: Number(this.claimedInput) || 0,
        steps: [...this.steps],
        actual: this.getCurrentDeclaredNumber()
      });
    }

    if (idx + 1 < this.players.length) {
      this.handoffPlayerIdx = idx + 1;
      this.claimedInput = this.roundKind === 'letters' ? 0 : this.targetNumber;
      this.phase = 'HANDOFF_CURTAIN';
    } else {
      this.resolveMultiplayerRound();
    }
  }

  private resolveSoloRound(): void {
    if (this.roundKind === 'letters') {
      const validSet = new Set((this.wordSolution?.words ?? []).map((w) => w.word));
      const maxLen = this.wordSolution?.maxLength ?? 0;
      const outcome = scoreSoloLetters(this.lowerTiles, this.drawnRack, validSet, maxLen);
      this.players[0].score += outcome.points;
      this.resolution = {
        kind: 'letters',
        rows: [{
          name: this.players[0].name,
          submission: this.lowerTiles.join('') || '—',
          valid: outcome.valid,
          points: outcome.points,
          note: outcome.reason
        }],
        solverWords: this.wordSolution ?? undefined
      };
    } else {
      const declared = this.getCurrentDeclaredNumber();
      const valid = validateNumbersSteps(this.initialPlaques, this.steps, declared);
      const solverDist = this.numberSolution?.distance ?? 999;
      const pts = scoreSoloNumbers(this.targetNumber, declared, valid, this.ruleset, solverDist);
      this.players[0].score += pts;
      this.resolution = {
        kind: 'numbers',
        rows: [{
          name: this.players[0].name,
          submission: `${declared}`,
          valid,
          points: pts,
          note: `Δ = ${Math.abs(this.targetNumber - declared)}`
        }],
        solverNumbers: this.numberSolution ?? undefined
      };
    }
    this.phase = 'RESOLUTION';
  }

  private resolveMultiplayerRound(): void {
    if (this.roundKind === 'letters') {
      const validSet = new Set((this.wordSolution?.words ?? []).map((w) => w.word));
      const outcomes = scoreMultiplayerLetters(this.mpLettersEntries, this.drawnRack, validSet);
      for (const o of outcomes) this.players[o.playerIndex].score += o.points;
      this.resolution = {
        kind: 'letters',
        rows: outcomes.map((o) => ({
          name: o.name,
          submission: o.word || '—',
          valid: o.valid,
          points: o.points,
          note: o.reason
        })),
        solverWords: this.wordSolution ?? undefined
      };
    } else {
      const exactPts = this.ruleset === 'modern' ? 10 : 6;
      const approxPts = this.ruleset === 'modern' ? 7 : 3;
      const n = this.players.length;
      const pts = new Array<number>(n).fill(0);
      const validEntries: { idx: number; dist: number }[] = [];
      const rowNotes = new Map<number, { valid: boolean; note: string }>();

      for (const e of this.mpNumbersEntries) {
        const ok = e.claimed === e.actual && validateNumbersSteps(this.initialPlaques, e.steps, e.actual);
        if (!ok) {
          rowNotes.set(e.playerIndex, { valid: false, note: 'Calculation / claim mismatch' });
          const penalty = e.claimed === this.targetNumber ? exactPts : approxPts;
          for (let i = 0; i < n; i++) if (i !== e.playerIndex) pts[i] += penalty;
        } else {
          const dist = Math.abs(this.targetNumber - e.actual);
          rowNotes.set(e.playerIndex, { valid: true, note: `Δ = ${dist}` });
          validEntries.push({ idx: e.playerIndex, dist });
        }
      }

      if (validEntries.length > 0) {
        const minDist = Math.min(...validEntries.map((v) => v.dist));
        const award = minDist === 0 ? exactPts : approxPts;
        for (const v of validEntries) if (v.dist === minDist) pts[v.idx] += award;
      }

      for (let i = 0; i < n; i++) this.players[i].score += pts[i];
      this.resolution = {
        kind: 'numbers',
        rows: this.mpNumbersEntries.map((e) => ({
          name: e.name,
          submission: `${e.actual} (claimed ${e.claimed})`,
          valid: rowNotes.get(e.playerIndex)?.valid ?? false,
          points: pts[e.playerIndex],
          note: rowNotes.get(e.playerIndex)?.note
        })),
        solverNumbers: this.numberSolution ?? undefined
      };
    }
    this.phase = 'RESOLUTION';
  }

  async nextRoundOrSummary(): Promise<void> {
    if (this.roundIndex + 1 < this.roundSequence.length) {
      this.roundIndex += 1;
      await this.beginRound();
    } else {
      this.phase = 'MATCH_SUMMARY';
    }
  }
}

export const gameStore = new GameStore();
