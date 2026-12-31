export interface CrossGrid {
  size: 3 | 4;
  solution: number[][];
  rowProducts: number[];
  colProducts: number[];
  anchors: boolean[][];
}

export interface ArithmeticDrill {
  tier: 1 | 2 | 3 | 4 | 5;
  prompt: string;
  answer: number;
  factKey: string;
}

export interface AlgebraicDrill {
  mode: 'precedence' | 'associative' | 'trap' | 'distributive';
  expression: string;
  choices?: string[];
  bestChoiceIndex?: number;
  answer: number;
  explanation: string;
}

export function generateCrossGrid(
  mode: 'easy3' | 'std3' | 'expert4',
  rng: () => number = Math.random
): CrossGrid {
  const size: 3 | 4 = mode === 'expert4' ? 4 : 3;
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  const sub = digits.slice(0, size);
  const solution: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => sub[(r + c) % size])
  );

  // Permute rows and columns to break cyclic predictability
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [solution[i], solution[j]] = [solution[j], solution[i]];
  }

  const rowProducts = solution.map((row) => row.reduce((acc, v) => acc * v, 1));
  const colProducts = Array.from({ length: size }, (_, c) =>
    solution.reduce((acc, row) => acc * row[c], 1)
  );
  const anchors = Array.from({ length: size }, () => Array(size).fill(false));
  if (mode === 'easy3') {
    anchors[0][0] = true;
    anchors[1][1] = true;
  } else {
    anchors[0][0] = true;
  }
  return { size, solution, rowProducts, colProducts, anchors };
}

export function generateArithmeticDrill(
  tier: 1 | 2 | 3 | 4 | 5,
  rng: () => number = Math.random
): ArithmeticDrill {
  const randInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  if (tier === 1) {
    const op = rng() < 0.5 ? '+' : '×';
    if (op === '+') {
      const a = randInt(5, 29);
      const b = randInt(2, 20);
      return { tier, prompt: `${a} + ${b}`, answer: a + b, factKey: `add:${a}+${b}` };
    }
    const a = randInt(2, 10);
    const b = randInt(2, 10);
    return { tier, prompt: `${a} × ${b}`, answer: a * b, factKey: `mul:${a}x${b}` };
  }

  if (tier === 2) {
    const pick = randInt(0, 2);
    if (pick === 0) {
      const a = randInt(40, 190);
      const b = randInt(15, a - 5);
      return { tier, prompt: `${a} - ${b}`, answer: a - b, factKey: `sub:${a}-${b}` };
    }
    if (pick === 1) {
      const a = randInt(6, 12);
      const b = randInt(6, 12);
      return { tier, prompt: `${a} × ${b}`, answer: a * b, factKey: `mul:${a}x${b}` };
    }
    const b = randInt(3, 12);
    const q = randInt(4, 12);
    return { tier, prompt: `${b * q} ÷ ${b}`, answer: q, factKey: `div:${b}` };
  }

  if (tier === 3) {
    const pick = randInt(0, 2);
    if (pick === 0) {
      const a = randInt(13, 19);
      const b = randInt(4, 9);
      return { tier, prompt: `${a} × ${b}`, answer: a * b, factKey: `mul:${a}x${b}` };
    }
    if (pick === 1) {
      const b = randInt(12, 25);
      const q = randInt(12, 20);
      return { tier, prompt: `${b * q} ÷ ${b}`, answer: q, factKey: `div:${b}` };
    }
    const base = rng() < 0.5 ? 100 : 500;
    const x = randInt(11, base - 11);
    return { tier, prompt: `${base} - ${x}`, answer: base - x, factKey: `comp:${base}` };
  }

  if (tier === 4) {
    const plaques = [25, 50, 75, 100];
    const p = plaques[randInt(0, 3)];
    const m = randInt(3, 12);
    if (rng() < 0.5) {
      return { tier, prompt: `${p} × ${m}`, answer: p * m, factKey: `plaque:${p}x${m}` };
    }
    const x = randInt(125, 875);
    return { tier, prompt: `1000 - ${x}`, answer: 1000 - x, factKey: 'comp:1000' };
  }

  const a = randInt(21, 39);
  const b = randInt(14, 35);
  return { tier: 5, prompt: `${a} × ${b}`, answer: a * b, factKey: `expert:${a}x${b}` };
}

export function generateAlgebraicDrill(
  mode: 'precedence' | 'associative' | 'trap' | 'distributive',
  rng: () => number = Math.random
): AlgebraicDrill {
  const randInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  if (mode === 'precedence') {
    const a = randInt(4, 15);
    const b = randInt(3, 12);
    const c = randInt(2, 6);
    if (rng() < 0.5) {
      return {
        mode,
        expression: `(${a} + ${b}) × ${c}`,
        answer: (a + b) * c,
        explanation: `Evaluate parentheses first: ${a + b} × ${c} = ${(a + b) * c}`
      };
    }
    return {
      mode,
      expression: `${a} + (${b} × ${c})`,
      answer: a + b * c,
      explanation: `Multiply inside parentheses first: ${a} + ${b * c} = ${a + b * c}`
    };
  }

  if (mode === 'associative') {
    const a = randInt(11, 29);
    return {
      mode,
      expression: `${a} × 25 × 4`,
      choices: [`(${a} × 25) × 4`, `${a} × (25 × 4)`, `(${a} × 4) × 25`],
      bestChoiceIndex: 1,
      answer: a * 100,
      explanation: `Regroup 25 × 4 = 100, then ${a} × 100 = ${a * 100}`
    };
  }

  if (mode === 'trap') {
    const a = randInt(60, 120);
    const b = randInt(25, 45);
    const c = randInt(5, 20);
    return {
      mode,
      expression: `${a} - (${b} - ${c})`,
      answer: a - (b - c),
      explanation: `Subtraction is non-associative: ${a} - ${b - c} = ${a - (b - c)} (whereas (${a} - ${b}) - ${c} = ${a - b - c})`
    };
  }

  const a = randInt(12, 24);
  const k = randInt(2, 5);
  return {
    mode: 'distributive',
    expression: `${a} × (100 + ${k})`,
    answer: a * (100 + k),
    explanation: `Distribute: (${a} × 100) + (${a} × ${k}) = ${a * 100} + ${a * k} = ${a * (100 + k)}`
  };
}
