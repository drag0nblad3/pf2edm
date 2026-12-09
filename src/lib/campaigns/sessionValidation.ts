import {authoredSceneTargets} from './sceneRoutes';
import {
  AttributeKey,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ProficiencyRank,
  SessionCompletionExtras,
  SessionModule,
  SessionValidationReport,
  SkillKey,
  SpellEntry,
} from '../../types/pf2e';

/**
 * Deep structural validator for imported SessionModule JSONs.
 * Verifies node graph reachability, dangling links, conversation turn links,
 * combat spawns, debrief presence, and PF2e 500 XP session pacing budget.
 */
export function validateSessionModule(session: SessionModule): SessionValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!session.id?.trim()) errors.push('Missing session "id".');
  if (!session.title?.trim()) errors.push('Missing session "title".');
  if (!session.levelRange || session.levelRange.min > session.levelRange.max) {
    errors.push('Invalid levelRange (min must be <= max).');
  }

  const nodeIds = Object.keys(session.nodes || {});
  if (nodeIds.length === 0) {
    errors.push('Session contains no scene nodes.');
    return {
      valid: false,
      errors,
      warnings,
      stats: {
        nodeCount: 0,
        reachableNodes: 0,
        combatCount: 0,
        challengeCount: 0,
        debriefFound: false,
        estimatedXp: 0,
      },
    };
  }

  if (!session.startNodeId || !session.nodes[session.startNodeId]) {
    errors.push(`startNodeId "${session.startNodeId}" does not exist in nodes.`);
  }

  for(const route of session.alternateRoutes??[]){
    const source=session.nodes[route.fromNodeId];
    if(!source)errors.push(`Unknown alternate route source ${route.fromNodeId}.`);
    else if(!authoredSceneTargets(source).includes(route.defaultTargetId))errors.push(`Alternate route from ${route.fromNodeId} has no authored fallback exit: ${route.defaultTargetId}.`);
  }
  const leadIds=new Set<string>();
  for(const [key,node] of Object.entries(session.nodes)){
    if(key!==node.id)errors.push(`Scene key ${key} does not match id ${node.id}.`);
    if(node.type==='exploration'){
      const groups=new Set(node.hotspots.map(h=>h.exclusiveGroup).filter(Boolean));
      const capacity=node.hotspots.filter(h=>!h.exclusiveGroup).length+groups.size;
      if((node.minHotspotsRequired??0)>capacity)errors.push(`Impossible investigation minimum: ${key}.`);
      for(const group of node.requiredAttemptGroups??[])if(!groups.has(group))errors.push(`Missing required approach group: ${key}/${group}.`);
    }
    if(node.type==='hub'){
      for(const lead of node.leads??[]){
        if(leadIds.has(lead.id))errors.push(`Duplicate hub lead id: ${lead.id}.`);
        leadIds.add(lead.id);
        if(!Number.isSafeInteger(lead.timeCostSegments)||lead.timeCostSegments<0)errors.push(`Invalid hub lead cost: ${lead.id}.`);
      }
      if(!Number.isSafeInteger(node.maxTimeSegments)||node.maxTimeSegments<0)errors.push(`Invalid hub time budget: ${key}.`);
      if(node.minTimeSegmentsRequired!==undefined&&(!Number.isSafeInteger(node.minTimeSegmentsRequired)||node.minTimeSegmentsRequired<0||node.minTimeSegmentsRequired>node.maxTimeSegments))errors.push(`Impossible hub minimum: ${key}.`);
      else if((node.minTimeSegmentsRequired??0)>0&&Number.isSafeInteger(node.maxTimeSegments)&&node.maxTimeSegments<=1000){
        const totals=new Set([0]);
        for(const lead of node.leads??[])if(Number.isSafeInteger(lead.timeCostSegments)&&lead.timeCostSegments>=0)for(const n of [...totals])if(n+lead.timeCostSegments<=node.maxTimeSegments)totals.add(n+lead.timeCostSegments);
        if(![...totals].some(n=>n>=(node.minTimeSegmentsRequired??0)))errors.push(`No affordable lead combination reaches hub minimum: ${key}.`);
      }
    }
  }
  if (session.advancementXp !== undefined && (!Number.isInteger(session.advancementXp) || session.advancementXp < 0 || session.advancementXp > 1000)) errors.push('Invalid chapter advancement XP.');
  if (session.downtimeDays !== undefined && (!Number.isInteger(session.downtimeDays) || session.downtimeDays < 0 || session.downtimeDays > 14)) errors.push('Invalid chapter downtime days.');
  // BFS graph traversal from startNodeId
  const visited = new Set<string>();
  const reverseEdges=new Map<string,Set<string>>();
  let fromId='';
  const queue: string[] = session.nodes[session.startNodeId] ? [session.startNodeId] : [];
  let combatCount = 0;
  let challengeCount = 0;
  let debriefFound = false;
  let combatXpSum = 0;
  let debriefXp = 0;

  const enqueueIfValid = (targetId: string | undefined, fromLabel: string) => {
    if (!targetId) return;
    if (!session.nodes[targetId]) {
      errors.push(`Broken node reference "${targetId}" in ${fromLabel}.`);
      return;
    }
    if(!reverseEdges.has(targetId))reverseEdges.set(targetId,new Set());
    reverseEdges.get(targetId)!.add(fromId);
    if (!visited.has(targetId)) {
      queue.push(targetId);
    }
  };

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    fromId=id;

    const node = session.nodes[id];
    if (!node) continue;
    for (const route of session.alternateRoutes ?? []) if (route.fromNodeId === id) {
      if (!route.requiresFlag?.trim()) errors.push(`Alternate route from ${id} has no flag.`);
      if(route.xpReward!==undefined&&(!Number.isSafeInteger(route.xpReward)||route.xpReward<0))errors.push(`Invalid alternate route XP from ${id}.`);
      enqueueIfValid(route.defaultTargetId, `Alternate route from ${id} fallback`);
      enqueueIfValid(route.targetNodeId, `Alternate route from ${id} destination`);
    }

    if (node.type === 'hub') {
      enqueueIfValid(node.climaxNodeId, `Hub "${id}" climaxNodeId`);
      for (const lead of node.leads ?? []) {
        enqueueIfValid(lead.targetNodeId, `Hub "${id}" lead "${lead.id}"`);
      }
      for (const mk of node.mapConfig?.markers ?? []) {
        enqueueIfValid(mk.targetNodeId, `Hub "${id}" marker "${mk.id}"`);
      }
    } else if (node.type === 'conversation') {
      enqueueIfValid(node.returnNodeId, `Conversation "${id}" returnNodeId`);
      enqueueIfValid(node.nextNodeId, `Conversation "${id}" nextNodeId`);
      if (!node.turns?.[node.startTurnId]) {
        errors.push(`Conversation "${id}" startTurnId "${node.startTurnId}" not found in turns.`);
      }
      for (const [turnId, turn] of Object.entries(node.turns ?? {})) {
        for (const opt of turn.options ?? []) {
          if (opt.nextTurnId && !node.turns[opt.nextTurnId]) {
            errors.push(`Conversation "${id}" turn "${turnId}" points to missing nextTurnId "${opt.nextTurnId}".`);
          }
        }
      }
    } else if (node.type === 'exploration') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Exploration "${id}" nextNodeId`);
      enqueueIfValid(node.returnNodeId, `Exploration "${id}" returnNodeId`);
      for (const mk of node.mapConfig?.markers ?? []) {
        enqueueIfValid(mk.targetNodeId, `Exploration "${id}" marker "${mk.id}"`);
      }
    } else if (node.type === 'influence') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Influence "${id}" nextNodeId`);
    } else if (node.type === 'chase') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Chase "${id}" nextNodeId`);
    } else if (node.type === 'infiltration') {
      challengeCount += 1;
      enqueueIfValid(node.cleanNextNodeId, `Infiltration "${id}" cleanNextNodeId`);
      enqueueIfValid(node.blownNextNodeId, `Infiltration "${id}" blownNextNodeId`);
    } else if (node.type === 'combat') {
      combatCount += 1;
      combatXpSum += node.encounter?.xpReward ?? 80;
      enqueueIfValid(node.nextNodeId, `Combat "${id}" nextNodeId`);
      if (!node.encounter?.enemies || node.encounter.enemies.length === 0) {
        errors.push(`Combat "${id}" has no enemies configured.`);
      }
      for (const enemy of node.encounter?.enemies ?? []) {
        for (const note of enemy.manualReview ?? []) warnings.push(`Combat "${id}" — ${enemy.name}: ${note}`);
      }
      if (!node.encounter?.pcSpawns || node.encounter.pcSpawns.length < 4) {
        warnings.push(`Combat "${id}" defines fewer than 4 pcSpawns.`);
      }
    } else if (node.type === 'downtime') {
      enqueueIfValid(node.nextNodeId, `Downtime "${id}" nextNodeId`);
      if (!node.vignettes || node.vignettes.length === 0) {
        warnings.push(`Downtime "${id}" has no NPC vignettes.`);
      }
    } else if (node.type === 'debrief') {
      debriefFound = true;
      debriefXp = Math.max(debriefXp, node.xpAward ?? 0);
    }
  }

  // Forward reachability is insufficient: every reachable branch, including
  // the blown-infiltration route, must have some structural exit to debrief.
  const exits=[...visited].filter(id=>session.nodes[id]?.type==='debrief');
  const canFinish=new Set(exits);
  for(let i=0;i<exits.length;i++)for(const predecessor of reverseEdges.get(exits[i])??[]){
    if(!canFinish.has(predecessor)){canFinish.add(predecessor);exits.push(predecessor);}
  }
  for(const id of visited)if(!canFinish.has(id))errors.push(`No route to debrief: ${id}.`);
  const unreachableCount = nodeIds.length - visited.size;
  if (unreachableCount > 0) {
    warnings.push(`${unreachableCount} scene node(s) are unreachable from "${session.startNodeId}".`);
  }
  if (!debriefFound) {
    errors.push('No "debrief" node is reachable — players will not be able to record a completed Chronicle.');
  }
  if (combatCount === 0) {
    warnings.push('Session contains no tactical combat encounters.');
  }

  const estimatedXp = Math.max(debriefXp, combatXpSum + challengeCount * 30);
  if (estimatedXp < 350) {
    warnings.push(`Estimated XP (${estimatedXp} XP) is below the 500 XP full-session target.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      nodeCount: nodeIds.length,
      reachableNodes: visited.size,
      combatCount,
      challengeCount,
      debriefFound,
      estimatedXp,
    },
  };
}
