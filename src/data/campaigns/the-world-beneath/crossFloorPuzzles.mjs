export function createCrossFloorPuzzleState(spec) {
  const puzzles = {};
  for (const puzzle of spec.puzzles) {
    const nodeStates = {};
    for (const node of puzzle.nodes) {
      nodeStates[node.nodeId] = node.initialState;
    }
    puzzles[puzzle.id] = {
      id: puzzle.id,
      nodeStates,
      solved: false,
      xpAwarded: false,
    };
  }
  return {
    puzzles,
    completedEvents: [],
    unlockedTargets: [],
    totalXpAwarded: 0,
  };
}

export function evaluateCrossFloorPuzzle(state, spec, puzzleId) {
  const def = spec.puzzles.find((p) => p.id === puzzleId);
  if (!def) {
    return { ok: false, error: `Unknown cross-floor puzzle: ${puzzleId}` };
  }
  const current = state.puzzles[puzzleId];
  const mismatches = [];
  let alignedCount = 0;

  for (const node of def.nodes) {
    const value = current.nodeStates[node.nodeId];
    if (value === node.targetState) {
      alignedCount += 1;
    } else {
      mismatches.push({
        nodeId: node.nodeId,
        regionId: node.regionId,
        locationId: node.locationId,
        label: node.label,
        currentState: value,
        clue: node.clue,
      });
    }
  }

  return {
    ok: true,
    puzzleId: def.id,
    name: def.name,
    alignedCount,
    totalNodes: def.nodes.length,
    isAligned: mismatches.length === 0,
    solved: current.solved,
    mismatches,
  };
}

export function setCrossFloorNodeState(state, spec, puzzleId, nodeId, nextValue) {
  const def = spec.puzzles.find((p) => p.id === puzzleId);
  if (!def) {
    return { ok: false, error: `Unknown cross-floor puzzle: ${puzzleId}`, state };
  }
  const nodeDef = def.nodes.find((n) => n.nodeId === nodeId);
  if (!nodeDef) {
    return { ok: false, error: `Unknown node ${nodeId} in puzzle ${puzzleId}`, state };
  }
  if (!def.states.includes(nextValue)) {
    return {
      ok: false,
      error: `Invalid state "${nextValue}" for ${puzzleId}; allowed: ${def.states.join(', ')}`,
      state,
    };
  }

  const prevPuzzle = state.puzzles[puzzleId];
  const nextNodeStates = {
    ...prevPuzzle.nodeStates,
    [nodeId]: nextValue,
  };

  const allAligned = def.nodes.every((n) => nextNodeStates[n.nodeId] === n.targetState);
  const newlySolved = allAligned && !prevPuzzle.solved;
  const grantXp = newlySolved && !prevPuzzle.xpAwarded ? def.rewardXp : 0;

  const nextPuzzle = {
    ...prevPuzzle,
    nodeStates: nextNodeStates,
    solved: prevPuzzle.solved || allAligned,
    xpAwarded: prevPuzzle.xpAwarded || newlySolved,
  };

  const completedEvents = newlySolved && !state.completedEvents.includes(def.eventId)
    ? [...state.completedEvents, def.eventId]
    : state.completedEvents;

  const unlockedSet = new Set(state.unlockedTargets);
  if (newlySolved) {
    for (const u of def.unlocks) unlockedSet.add(u);
  }

  const nextState = {
    puzzles: {
      ...state.puzzles,
      [puzzleId]: nextPuzzle,
    },
    completedEvents,
    unlockedTargets: [...unlockedSet],
    totalXpAwarded: state.totalXpAwarded + grantXp,
  };

  return {
    ok: true,
    puzzleId,
    nodeId,
    regionId: nodeDef.regionId,
    nextValue,
    newlySolved,
    xpGranted: grantXp,
    newlyUnlocked: newlySolved ? [...def.unlocks] : [],
    diagnostic: evaluateCrossFloorPuzzle(nextState, spec, puzzleId),
    state: nextState,
  };
}

export function getCrossFloorPuzzleSummary(state, spec) {
  let solvedCount = 0;
  let alignedNodes = 0;
  let totalNodes = 0;
  for (const def of spec.puzzles) {
    const evalRes = evaluateCrossFloorPuzzle(state, spec, def.id);
    if (evalRes.solved) solvedCount += 1;
    alignedNodes += evalRes.alignedCount;
    totalNodes += evalRes.totalNodes;
  }
  return {
    solvedCount,
    totalPuzzles: spec.puzzles.length,
    alignedNodes,
    totalNodes,
    totalXpAwarded: state.totalXpAwarded,
    unlockedTargets: [...state.unlockedTargets],
  };
}
