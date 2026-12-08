import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function validateFrontierSeed(manifest, regions, settlement, opportunities, sources){
 const errors=[];const check=(condition,message)=>{if(!condition)errors.push(message)};
 const ids=(rows,name)=>{const seen=new Set();for(const row of rows){check(typeof row.id==="string"&&/^[a-z0-9]+(?:[-][a-z0-9]+)*$/.test(row.id),`${name}: invalid id ${row.id}`);check(!seen.has(row.id),`${name}: duplicate ${row.id}`);seen.add(row.id)}return seen};
 const integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
 check(manifest.status==="design-seed"&&manifest.selectable===false,"Draft content must remain non-selectable");
 const regionIds=ids(regions.regions,"regions"), siteIds=ids(regions.sites,"sites"), factionIds=ids(regions.factions,"factions");
 // Edge IDs intentionally use a double hyphen to separate endpoint IDs.
 const edgeIds=new Set();for(const e of regions.edges){check(!edgeIds.has(e.id),`duplicate edge ${e.id}`);edgeIds.add(e.id);check(e.id===`${e.from}--${e.to}`,`invalid edge id ${e.id}`);check(siteIds.has(e.from)&&siteIds.has(e.to)&&e.from!==e.to,`invalid endpoints ${e.id}`);check(integer(e.days,1)&&typeof e.bidirectional==="boolean",`invalid travel ${e.id}`)}
 const resourceKeys=new Set(settlement.resourceKeys);check(resourceKeys.size===settlement.resourceKeys.length,"duplicate resource keys");
 function resourceMap(map,label){check(map&&typeof map==="object"&&!Array.isArray(map),`invalid resource map ${label}`);for(const [k,v] of Object.entries(map??{}))check(resourceKeys.has(k)&&integer(v),`invalid resource ${label}:${k}`)}
 resourceMap(settlement.initialStock,"initial stock");resourceMap(settlement.weeklyUpkeep,"upkeep");check(integer(settlement.initialCrews,1),"invalid crew count");
 for(const g of regions.regions)check(integer(g.minLevel,1)&&g.minLevel<=g.maxLevel&&integer(g.maxLevel,1)&&g.maxLevel<=20,`invalid region band ${g.id}`);
 for(const site of regions.sites){check(regionIds.has(site.regionId),`unknown region ${site.id}`);check(integer(site.level,1)&&site.level<=20,`invalid site level ${site.id}`);check(["known","rumored","hidden"].includes(site.initialDiscovery),`invalid discovery ${site.id}`);resourceMap(site.weeklyYield,site.id)}
 check(siteIds.has(manifest.initialLocationId),"missing starting location");
 const reachable=new Set([manifest.initialLocationId]);let changed=true;while(changed){changed=false;for(const e of regions.edges){if(reachable.has(e.from)&&!reachable.has(e.to)){reachable.add(e.to);changed=true}if(e.bidirectional&&reachable.has(e.to)&&!reachable.has(e.from)){reachable.add(e.from);changed=true}}}
 for(const id of siteIds)check(reachable.has(id),`unreachable site ${id}`);
 for(const f of regions.factions)check(siteIds.has(f.homeLocationId),`unknown faction home ${f.id}`);
 ids(regions.threats,"threats");for(const t of regions.threats){check(t.siteIds.every(id=>siteIds.has(id)),`unknown threat site ${t.id}`);check(integer(t.minLevel,1)&&integer(t.maxLevel,1)&&t.minLevel<=t.maxLevel&&t.maxLevel<=20&&integer(t.maxPressure,1),`invalid threat range ${t.id}`)}
 ids(settlement.specialists,"specialists");const capabilities=new Set(settlement.specialists.flatMap(n=>n.capabilities));for(const n of settlement.specialists)check(siteIds.has(n.locationId),`unknown specialist location ${n.id}`);
 ids(settlement.buildingFamilies,"buildings");ids(settlement.buildingFamilies.flatMap(f=>f.tiers),"tiers");for(const f of settlement.buildingFamilies){check(f.requiredCapability===null||capabilities.has(f.requiredCapability),`unavailable capability ${f.id}`);check(f.tiers.length===3,`expected three tiers ${f.id}`);for(const [i,t] of f.tiers.entries()){check(t.tier===i+1&&t.previousTierId===(i?f.tiers[i-1].id:null),`invalid tier dependency ${t.id}`);check(integer(t.provisionalDays,1),`invalid project days ${t.id}`);resourceMap(t.provisionalCost,t.id)}}
 ids(settlement.tradeRouteExamples,"trade routes");for(const t of settlement.tradeRouteExamples){check(siteIds.has(t.from)&&siteIds.has(t.to)&&factionIds.has(t.requiresAgreementWith),`invalid route ${t.id}`);resourceMap(t.weeklyYield,t.id)}
 const all=[...opportunities.opening,...opportunities.sideOpportunities];const opportunityIds=ids(all,"opportunities");ids(opportunities.defenseConcepts,"defenses");const xp={};const completed=new Set();
 for(const q of all){check(siteIds.has(q.locationId),`unknown opportunity site ${q.id}`);check(integer(q.level,1)&&q.level<=20,`invalid opportunity level ${q.id}`);for(const p of q.prerequisiteIds??[])check(opportunityIds.has(p)&&p!==q.id,`invalid prerequisite ${q.id}:${p}`);ids(q.encounters??[],`encounters ${q.id}`);for(const e of q.encounters??[]){check(["combat","hazard","accomplishment"].includes(e.kind)&&integer(e.xp),`invalid draft reward ${q.id}:${e.id}`);xp[q.level]=(xp[q.level]??0)+e.xp}}
 changed=true;while(changed){changed=false;for(const q of all)if(!completed.has(q.id)&&(q.prerequisiteIds??[]).every(p=>completed.has(p))){completed.add(q.id);changed=true}}
 for(const id of opportunityIds)check(completed.has(id),`unreachable opportunity prerequisite ${id}`);
 // Source-bound encounter baselines; no runtime automation claim.
 const costs={"-4":10,"-3":15,"-2":20,"-1":30,"0":40,"1":60,"2":80,"3":120,"4":160};
 const creatureById=new Map((sources?.creatures??[]).map(c=>[c.id,c]));
 const hazardById=sources?.hazards??{};
 for(const q of all)for(const e of q.encounters??[]){
  if(e.kind==="combat"){
   check(Array.isArray(e.enemies)&&e.enemies.length>0,`missing combat roster ${e.id}`);
   let budget=0;
   for(const n of e.enemies??[]){
    const c=creatureById.get(n.compendiumId),cost=costs[n.level-q.level];
    check(!!c&&c.name===n.name&&c.level===n.level,`invalid creature source ${e.id}:${n.compendiumId}`);
    check(integer(n.count,1)&&cost===n.baselineXpPerCreature&&cost!==undefined,`invalid creature budget ${e.id}`);
    budget+=n.count*cost;
   }
   check(budget===e.xp&&e.baselinePartySize===4,`combat XP mismatch ${e.id}`);
  }
  if(e.kind==="hazard"){
   const n=e.hazard,h=n&&hazardById[n.sourceId],cost=n&&costs[n.level-q.level];
   check(!!h&&h.name===n.name&&h.system.details.level.value===n.level&&h.system.details.isComplex===n.complex&&n.resolution==="manual",`invalid hazard source ${e.id}`);
   check(cost!==undefined&&e.xp===(n?.complex?cost:cost/5),`hazard XP mismatch ${e.id}`);
  }
  if(e.kind==="accomplishment")check([10,30,80].includes(e.xp),`invalid accomplishment budget ${e.id}`);
 }

 // Whole-campaign design consistency (not runtime authorization).
 const siteById=new Map(regions.sites.map(s=>[s.id,s]));
 const questById=new Map(all.map(q=>[q.id,q]));
 const encounterIds=new Set();
 for(const q of all){
  check((siteById.get(q.locationId)?.level??99)<=q.level,`site level above opportunity ${q.id}`);
  for(const e of q.encounters??[]){check(!encounterIds.has(e.id),`global duplicate encounter ${e.id}`);encounterIds.add(e.id)}
 }
 for(let l=1;l<=(manifest.detailedThroughLevel??4);l++){
  const allowed=new Set(regions.sites.filter(s=>s.level<=l).map(s=>s.id));
  const seen=new Set([manifest.initialLocationId]);let grew=true;
  while(grew){grew=false;for(const e of regions.edges){if(seen.has(e.from)&&allowed.has(e.to)&&!seen.has(e.to)){seen.add(e.to);grew=true}if(e.bidirectional&&seen.has(e.to)&&allowed.has(e.from)&&!seen.has(e.from)){seen.add(e.from);grew=true}}}
  for(const site of regions.sites.filter(s=>s.level===l))check(seen.has(site.id),`no level-appropriate route to ${site.id}`);
 }
 const tierIds=new Set(settlement.buildingFamilies.flatMap(f=>f.tiers.map(t=>t.id)));
 const systems=sources?.systems;
 if(manifest.contentFiles.includes('regional-systems.json')){
  check(!!systems,'missing regional systems');
  for(const npc of settlement.specialists){check(questById.has(npc.recruitmentOpportunityId),`unknown recruitment opportunity ${npc.id}`);check((npc.alternativeOpportunityIds??[]).every(id=>questById.has(id)),`unknown alternative recruitment ${npc.id}`);check(!!npc.externalFallback&&!!npc.voluntaryTerms,`missing recruitment fallback ${npc.id}`)}
  const factionSystemIds=ids(systems?.factions??[],'faction systems');check(factionSystemIds.size===factionIds.size&&[...factionSystemIds].every(id=>factionIds.has(id)),'incomplete faction systems');
  for(const f of systems?.factions??[]){check(siteIds.has(f.initialProject.siteId)&&siteIds.has(f.followupProject.siteId)&&questById.has(f.keyOpportunityId),`invalid faction project ${f.id}`)}
  const threatIds=new Set(regions.threats.map(t=>t.id));const threatSystemIds=ids(systems?.threats??[],'threat systems');check(threatSystemIds.size===threatIds.size&&[...threatSystemIds].every(id=>threatIds.has(id)),'incomplete threat systems');
  for(const t of systems?.threats??[]){check(t.affectedSiteIds.every(id=>siteIds.has(id))&&questById.has(t.activationOpportunityId)&&questById.has(t.resolutionOpportunityId),`invalid threat links ${t.id}`);check(t.pressureEffects.length===6&&t.pressureEffects.every((p,i)=>p.pressure===i+1),`invalid pressure track ${t.id}`);check(t.resolutions.length>=2,`missing alternative threat resolution ${t.id}`)}
  ids(systems?.tradeRoutes??[],'regional trade routes');for(const t of systems?.tradeRoutes??[]){check(siteIds.has(t.from)&&siteIds.has(t.to)&&factionIds.has(t.factionId)&&tierIds.has(t.facilityTierId)&&questById.has(t.opportunityId),`invalid regional trade ${t.id}`);resourceMap(t.weeklyYield,t.id)}
  const projectIds=ids(systems?.legendaryProjects??[],'legendary projects');check(projectIds.size===manifest.legendaryProjects.length&&manifest.legendaryProjects.every(id=>projectIds.has(id)),'incomplete legendary projects');
  for(const p of systems?.legendaryProjects??[]){check(tierIds.has(p.facilityTierId)&&capabilities.has(p.capabilityId)&&siteIds.has(p.siteId)&&questById.has(p.primaryOpportunityId)&&questById.has(p.alternativeOpportunityId)&&p.optional===true,`invalid legendary project ${p.id}`);resourceMap(p.provisionalCost,p.id)}
  check(questById.has(systems?.endingPolicy?.requiredResolutionOpportunityId)&&questById.has(systems?.endingPolicy?.optionalLegacyOpportunityId),'invalid ending links');
  resourceMap(settlement.initialStockCaps,'initial caps');for(const k of resourceKeys)check((settlement.initialStock[k]??0)<=(settlement.initialStockCaps?.[k]??-1),`initial stock exceeds cap ${k}`);
 }
 if(manifest.contentFiles.includes('dungeons.json')){
  const ds=sources?.dungeons?.dungeons??[];ids(ds,'dungeons');check(ds.length>=manifest.targets.dungeons,'insufficient dungeon drafts');
  for(const d of ds){const q=questById.get(d.opportunityId);check(!!q&&q.locationId===d.locationId&&q.level===d.level,`invalid dungeon quest ${d.id}`);const ns=ids(d.nodes,`areas ${d.id}`);const es=new Set((q?.encounters??[]).map(e=>e.id));check(d.nodes.every(n=>n.encounterIds.every(id=>es.has(id))),`invalid dungeon encounter ${d.id}`);check(d.edges.every(e=>ns.has(e.from)&&ns.has(e.to)),`invalid dungeon edge ${d.id}`);const referenced=new Set(d.nodes.flatMap(n=>n.encounterIds));for(const e of q?.encounters??[])check(referenced.has(e.id),`unplaced dungeon encounter ${e.id}`);if(d.hazardPlacement)check(es.has(d.hazardPlacement.encounterId),`invalid dungeon hazard ${d.id}`)}
 }
 if(manifest.contentFiles.includes('defenses.json')){const ds=sources?.defenses?.defenses??[];ids(ds,'defenses');for(const d of ds)check(questById.has(d.opportunityId)&&d.success&&d.partial&&d.failure,`invalid defense outcomes ${d.id}`)}

 if(manifest.contentFiles.includes('opening-scenes.json')){
  const scenes=sources?.scenes?.scenes??[], seenScenes=new Set();
  for(const scene of scenes){const q=questById.get(scene.questId);check(!!q&&q.level===1&&!seenScenes.has(scene.questId),`invalid opening scene ${scene.questId}`);seenScenes.add(scene.questId);const es=new Set((q?.encounters??[]).map(e=>e.id));const placed=new Set(scene.sequence.map(s=>s.encounterId).filter(Boolean));check([...placed].every(id=>es.has(id))&&[...es].every(id=>placed.has(id)),`incomplete scene sequence ${scene.questId}`)}
  for(const q of all.filter(q=>q.level===1))check(seenScenes.has(q.id),`missing level-one scene ${q.id}`);
 }
 if(manifest.contentFiles.includes('tactical-maps-act1.json')){
  const maps=sources?.maps?.maps??[], seenMaps=new Set();ids(maps,'tactical maps');
  for(const m of maps){
   const q=questById.get(m.questId),e=q?.encounters.find(e=>e.id===m.encounterId);check(!!e&&e.kind==='combat'&&!seenMaps.has(m.encounterId),`invalid tactical map ${m.id}`);seenMaps.add(m.encounterId);
   const w=m.grid.width,h=m.grid.height;check(integer(w,1)&&integer(h,1)&&m.grid.feetPerCell===5,`invalid map dimensions ${m.id}`);
   const expected=(e?.enemies??[]).flatMap(n=>Array.from({length:n.count},()=>n.compendiumId)).sort();
   check(JSON.stringify(expected)===JSON.stringify(m.enemySpawns.map(n=>n.compendiumId).sort()),`map roster mismatch ${m.id}`);
   const occupied=new Set();for(const p of [...m.partySpawns,...m.enemySpawns]){const key=p.x+','+p.y;check(integer(p.x)&&integer(p.y)&&p.x<w&&p.y<h&&!occupied.has(key)&&!m.terrain.some(t=>t.type==='blocking'&&p.x>=t.x&&p.x<t.x+t.w&&p.y>=t.y&&p.y<t.y+t.h),`invalid map spawn ${m.id}:${key}`);occupied.add(key)}
   for(const t of m.terrain)check(integer(t.x)&&integer(t.y)&&integer(t.w,1)&&integer(t.h,1)&&t.x+t.w<=w&&t.y+t.h<=h,`invalid map terrain ${m.id}`);
  }
  for(const q of all.filter(q=>q.level===1))for(const e of q.encounters.filter(e=>e.kind==='combat'))check(seenMaps.has(e.id),`missing level-one combat map ${e.id}`);
 }
 // This is draft supply, NOT a proof of legal PF2e progression.
 for(let l=1;l<=(manifest.detailedThroughLevel??4);l++)check((xp[l]??0)>=1000,`draft XP supply below 1000 at level ${l}`);
 return {errors,counts:{regions:regionIds.size,sites:siteIds.size,edges:edgeIds.size,factions:factionIds.size,threats:regions.threats.length,specialists:settlement.specialists.length,buildingTiers:settlement.buildingFamilies.reduce((a,f)=>a+f.tiers.length,0),opportunities:all.length},draftXpByLevel:xp};
}

export function readFrontierSeed(){
 const read = name => JSON.parse(readFileSync(new URL('../'+name, import.meta.url),'utf8'));
 const sources={creatures:JSON.parse(readFileSync(new URL('../../../compendium/creatures.json',import.meta.url),'utf8')),hazards:JSON.parse(readFileSync(new URL('../../../compendium/source-databases/hazards-001.json',import.meta.url),'utf8')).records};
 const manifest=read('manifest.json'),regions=read('regions.json'),settlement=read('settlement.json'),opportunities=read('opportunities.json');
 for(const name of manifest.contentFiles.filter(n=>/^opportunities-act[2-5]\.json$/.test(n)))opportunities.sideOpportunities.push(...read(name).opportunities);
 for(const [key,name] of [['systems','regional-systems.json'],['dungeons','dungeons.json'],['defenses','defenses.json'],['economy','economy-scenarios.json'],['scenes','opening-scenes.json'],['maps','tactical-maps-act1.json']])if(manifest.contentFiles.includes(name))sources[key]=read(name);
 return [manifest,regions,settlement,opportunities,sources];
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=validateFrontierSeed(...readFrontierSeed());
 console.log(JSON.stringify(result,null,2));
 if(result.errors.length) process.exitCode=1;
}
