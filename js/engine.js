/* G0841 Isotope Commutator — Pure Commutation Engine & BFS Solver */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  function cloneState(state) {
    return state.slice();
  }

  function applyOperator(state, operator, brushMode) {
    const next = cloneState(state);

    if (operator.kind === "rotate" && Array.isArray(operator.cycle)) {
      const steps = brushMode === "zero" ? 2 : 1;
      const c = operator.cycle;
      for (let s = 0; s < steps; s++) {
        const last = next[c[c.length - 1]];
        for (let i = c.length - 1; i > 0; i--) {
          next[c[i]] = next[c[i - 1]];
        }
        next[c[0]] = last;
      }
      return next;
    }

    if (Array.isArray(operator.pairs)) {
      for (let p = 0; p < operator.pairs.length; p++) {
        const a = operator.pairs[p][0];
        const b = operator.pairs[p][1];
        const tmp = next[a];
        next[a] = next[b];
        next[b] = tmp;
      }
    }

    return next;
  }

  function getAffectedChambers(operator) {
    if (operator.kind === "rotate" && Array.isArray(operator.cycle)) {
      return operator.cycle.slice();
    }
    const set = [];
    if (Array.isArray(operator.pairs)) {
      operator.pairs.forEach(function (pair) {
        set.push(pair[0], pair[1]);
      });
    }
    return set;
  }

  function countAligned(state, target) {
    let aligned = 0;
    for (let i = 0; i < target.length; i++) {
      if (state[i] === target[i]) aligned++;
    }
    return aligned;
  }

  function isSolved(state, target) {
    return countAligned(state, target) === target.length;
  }

  function evaluatePerformance(moves, par) {
    if (moves <= par) {
      return { grade: "S", stars: 3, label: "Optimal Calibration" };
    }
    if (moves <= par + 3) {
      return { grade: "A", stars: 2, label: "Nominal Calibration" };
    }
    return { grade: "B", stars: 1, label: "Tolerance Reached" };
  }

  /**
   * Exact shortest-path BFS solver for hint generation and Par verification.
   * Safe upper bound avoids locking the UI on hypothetical huge future levels.
   */
  function findOptimalPath(startState, targetState, operators, maxVisited) {
    const startKey = startState.join("|");
    const targetKey = targetState.join("|");
    if (startKey === targetKey) return [];

    const limit = maxVisited || 50000;
    const queue = [startState];
    const parent = new Map();
    parent.set(startKey, null);

    let head = 0;
    while (head < queue.length && parent.size < limit) {
      const current = queue[head++];
      const curKey = current.join("|");

      for (let i = 0; i < operators.length; i++) {
        const op = operators[i];
        const next = applyOperator(current, op);
        const nextKey = next.join("|");
        if (parent.has(nextKey)) continue;

        parent.set(nextKey, { prevKey: curKey, opId: op.id });

        if (nextKey === targetKey) {
          const path = [];
          let trace = nextKey;
          while (trace !== startKey) {
            const step = parent.get(trace);
            path.push(step.opId);
            trace = step.prevKey;
          }
          path.reverse();
          return path;
        }
        queue.push(next);
      }
    }

    return null;
  }

  function getNextHintOperatorId(state, level) {
    const path = findOptimalPath(state, level.target, level.operators, 60000);
    if (path && path.length > 0) return path[0];
    return null;
  }

  /**
   * Half-life decay rate multiplier based on brush contact state and lock stability.
   * High-friction carbon brushes damp decay; zero-friction mag-lev excites isotopes.
   * Locking isotopes progressively stabilizes the reactor cavity.
   */
  function getHalfLifeDecayRate(brushMode, alignedCount, totalCount) {
    const brushFactor = brushMode === "zero" ? 1.55 : 0.45;
    const lockRatio = totalCount > 0 ? alignedCount / totalCount : 0;
    const stabilityFactor = 1 - lockRatio * 0.5;
    return brushFactor * stabilityFactor;
  }

  G0841.engine = {
    cloneState: cloneState,
    applyOperator: applyOperator,
    getAffectedChambers: getAffectedChambers,
    countAligned: countAligned,
    isSolved: isSolved,
    evaluatePerformance: evaluatePerformance,
    getHalfLifeDecayRate: getHalfLifeDecayRate,
    findOptimalPath: findOptimalPath,
    getNextHintOperatorId: getNextHintOperatorId,
  };
})(window);
