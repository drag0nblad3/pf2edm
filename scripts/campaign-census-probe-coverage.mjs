// Diagnostic views are not automation authority or new headline occurrences.
const arr=v=>Array.isArray(v)?v:[];
const sorted=v=>[...new Set(v)].sort();
export function campaignProbeCoverage(entries){
 const groups={};
 const classify=e=>{
  if(e.suitability?.status==='DNI')return 'dni-excluded';
  if(e.status==='automated')return 'automated';
  if(e.actionProbe||e.abilityProbe||e.equipmentProbe||e.hazardProbe||e.sceneProbe?.length||e.spellModes?.length||
     e.blockers.some(b=>b.startsWith('probe:')||b.startsWith('enemy-greenlight:')||b.startsWith('strike:')))return 'probe-with-blockers';
  if(!e.sourceId&&e.blockers.includes('missing-exact-source-identity'))return 'identity-required';
  return 'no-execution-evidence';
 };
 for(const e of entries){
  const session=groups[e.session]??={};
  const kind=session[e.kind]??={};
  const category=classify(e);kind[category]=(kind[category]??0)+1;
 }
 // Group exact source identities only. Unknown identities keep per-occurrence
 // identity instead of assuming a display name identifies a published rule.
 const work=new Map();
 for(const e of entries){
  if(e.status==='automated'||e.suitability?.status==='DNI')continue;
  const k=JSON.stringify([e.kind,e.sourceId??e.foundryAction?.id??e.id]);
  const row=work.get(k)??{kind:e.kind,sourceId:e.sourceId??e.foundryAction?.id??null,names:[],sessions:[],occurrences:0,blockers:[],evidence:[]};
  row.names.push(e.name);row.sessions.push(e.session);row.occurrences++;row.blockers.push(...e.blockers);row.evidence.push(classify(e));work.set(k,row);
 }
 const worklist=[...work.values()].map(r=>({...r,names:sorted(r.names),sessions:[...new Set(r.sessions)].sort((a,b)=>a-b),blockers:sorted(r.blockers),evidence:sorted(r.evidence)}))
  .sort((a,b)=>a.sessions[0]-b.sessions[0]||b.occurrences-a.occurrences||a.names[0].localeCompare(b.names[0]));
 return {bySessionAndKind:groups,worklist};
}
export function inventoryCampaignScenes(sessions){
 const entries=[];
 const add=(s,nodeId,kind,id,name,details={})=>entries.push({session:s.sessionNumber,nodeId,kind,id,name,...details,status:'not-execution-probed'});
 for(const s of sessions){
  for(const [nodeId,node] of Object.entries(s.nodes)){
   add(s,nodeId,'scene',nodeId,node.title??nodeId,{sceneType:node.type});
   for(const h of arr(node.hazardPlacements))add(s,nodeId,'published-hazard',h.id,h.name,{sourceId:h.sourceId??null,authoredResolution:h.resolution,complex:h.complex});
   for(const h of arr(node.hotspots)){
    if(h.skill||h.dc!==undefined||h.alternateLore||h.checkAction||h.isSecret||h.squeeze||h.utilitySpell)add(s,nodeId,'exploration-check',h.id,h.label,{skill:h.skill??null,dc:h.dc??null});
    for(const [i,loot] of [h.lootFound,...arr(h.additionalLootFound)].filter(Boolean).entries())add(s,nodeId,'exploration-loot',h.id+':'+i,loot.name,{sourceId:loot.equipmentSourceId??null});
   }
   if(node.optionalPuzzle){
    const p=node.optionalPuzzle;add(s,nodeId,'puzzle',p.id,p.title,{bypassSkill:p.bypassSkill??null,bypassDc:p.bypassDc??null});
    for(const reward of [p.lootReward,...arr(p.additionalLootReward)])if(reward)add(s,nodeId,'puzzle-loot',p.id,reward.name,{sourceId:reward.equipmentSourceId??null});
   }
   for(const [turnId,turn] of Object.entries(node.turns??{}))for(const o of arr(turn.options))add(s,nodeId,'dialogue-option',o.id,o.label,{turnId,skill:o.skill??null,dc:o.dc??null});
   for(const [i,loot] of arr(node.encounter?.lootDrops).entries())add(s,nodeId,'combat-loot',String(i),loot.name,{sourceId:loot.equipmentSourceId??null});
   // Do not claim puzzle, recovery, shopping or other scene completion
   // from graph existence. Their scene rows remain visible for later probes.
  }
  for(const [i,r] of arr(s.alternateRoutes).entries())add(s,r.fromNodeId,'alternate-route',String(i),r.label??r.targetNodeId,{flag:r.requiresFlag,targetNodeId:r.targetNodeId});
 }
 const summary={};
 for(const e of entries){const byKind=summary[e.session]??={};byKind[e.kind]=(byKind[e.kind]??0)+1;}
 return {summary,entries};
}
