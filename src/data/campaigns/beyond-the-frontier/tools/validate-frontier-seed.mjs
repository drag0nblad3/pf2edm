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
 // This is draft supply, NOT a proof of legal PF2e progression.
 for(let l=1;l<=(manifest.detailedThroughLevel??4);l++)check((xp[l]??0)>=1000,`draft XP supply below 1000 at level ${l}`);
 return {errors,counts:{regions:regionIds.size,sites:siteIds.size,edges:edgeIds.size,factions:factionIds.size,threats:regions.threats.length,specialists:settlement.specialists.length,buildingTiers:settlement.buildingFamilies.reduce((a,f)=>a+f.tiers.length,0),opportunities:all.length},draftXpByLevel:xp};
}

export function readFrontierSeed(){
 const read = name => JSON.parse(readFileSync(new URL('../'+name, import.meta.url),'utf8'));
 const sources={creatures:JSON.parse(readFileSync(new URL('../../../compendium/creatures.json',import.meta.url),'utf8')),hazards:JSON.parse(readFileSync(new URL('../../../compendium/source-databases/hazards-001.json',import.meta.url),'utf8')).records};
 const manifest=read('manifest.json'),regions=read('regions.json'),settlement=read('settlement.json'),opportunities=read('opportunities.json');
 for(const name of manifest.contentFiles.filter(n=>/^opportunities-act[2-5]\.json$/.test(n)))opportunities.sideOpportunities.push(...read(name).opportunities);
 return [manifest,regions,settlement,opportunities,sources];
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=validateFrontierSeed(...readFrontierSeed());
 console.log(JSON.stringify(result,null,2));
 if(result.errors.length) process.exitCode=1;
}
