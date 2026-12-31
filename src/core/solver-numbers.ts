import type { CalcStep, NumberSolveResult } from "./types";

export function solveNumbers(plaques: number[], target: number): NumberSolveResult {
  const t0 = performance.now();
  const n = plaques.length;

  let bestValue = plaques[0];
  let bestDistance = Math.abs(target - bestValue);
  let bestSteps: CalcStep[] = [];

  for (let i = 0; i < n; i++) {
    const d = Math.abs(target - plaques[i]);
    if (d < bestDistance) {
      bestDistance = d;
      bestValue = plaques[i];
    }
  }
  if (bestDistance === 0) {
    return { exact: true, target, bestValue, distance: 0, steps: [], elapsedMs: performance.now() - t0 };
  }

  const levels: Int32Array[] = Array.from({ length: n }, (_, d) => new Int32Array(n - d));
  levels[0].set(plaques);

  const stepA = new Int32Array(n);
  const stepB = new Int32Array(n);
  const stepOp = new Uint8Array(n);
  const stepRes = new Int32Array(n);
  const OPS: readonly ("+" | "-" | "×" | "÷")[] = ["+", "-", "×", "÷"];

  function snapshotSteps(depth: number): CalcStep[] {
    const out: CalcStep[] = new Array(depth);
    for (let d = 0; d < depth; d++) {
      out[d] = { a: stepA[d], op: OPS[stepOp[d]], b: stepB[d], result: stepRes[d] };
    }
    return out;
  }

  function dfs(depth: number, maxDepth: number): boolean {
    const curr = levels[depth];
    const len = curr.length;
    const next = levels[depth + 1];

    for (let i = 0; i < len - 1; i++) {
      const vi = curr[i];
      for (let j = i + 1; j < len; j++) {
        const vj = curr[j];
        let a = vi;
        let b = vj;
        if (a < b) {
          a = vj;
          b = vi;
        }

        let ptr = 0;
        for (let k = 0; k < len; k++) {
          if (k !== i && k !== j) next[ptr++] = curr[k];
        }

        stepA[depth] = a;
        stepB[depth] = b;

        for (let op = 0; op < 4; op++) {
          let res = 0;
          if (op === 0) {
            res = a + b;
          } else if (op === 1) {
            if (a <= b) continue;
            res = a - b;
          } else if (op === 2) {
            if (b <= 1) continue;
            res = a * b;
          } else {
            if (b <= 1 || a % b !== 0) continue;
            res = (a / b) | 0;
          }

          stepOp[depth] = op;
          stepRes[depth] = res;

          const dist = Math.abs(target - res);
          if (dist === 0) {
            bestValue = res;
            bestDistance = 0;
            bestSteps = snapshotSteps(depth + 1);
            return true;
          }
          if (dist < bestDistance) {
            bestDistance = dist;
            bestValue = res;
            bestSteps = snapshotSteps(depth + 1);
          }

          if (depth + 1 < maxDepth) {
            next[len - 2] = res;
            if (dfs(depth + 1, maxDepth)) return true;
          }
        }
      }
    }
    return false;
  }

  for (let maxDepth = 1; maxDepth < n; maxDepth++) {
    if (dfs(0, maxDepth)) {
      return {
        exact: true,
        target,
        bestValue,
        distance: 0,
        steps: bestSteps,
        elapsedMs: performance.now() - t0
      };
    }
  }

  return {
    exact: false,
    target,
    bestValue,
    distance: bestDistance,
    steps: bestSteps,
    elapsedMs: performance.now() - t0
  };
}
