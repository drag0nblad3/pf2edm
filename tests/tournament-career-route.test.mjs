import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {planRegionalRoute,planWorldRoute} from '../src/lib/campaigns/tournament/careerRoute.mjs';
const load=p=>JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/'+p,import.meta.url),'utf8'));
const chapters=['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(p=>load(p).chapters);
const fallback=load('fallback-events.json');
function runCases(chapters,fallback){
 const a=(ok,msg)=>{if(!ok)throw Error(msg);};
 let scenarios=0;
 for(const chapter of chapters.filter(c=>c.entryLevel<19)){
  for(const depth of [0,1,2,3]){
   const named=chapter.matches.filter(m=>m.phase==="group"&&m.slots.some(s=>s.rivalId)).map(m=>m.opponent);
   const local=chapter.regionalTeams[0].id;
   const teams=[...new Set([...named,local,"other-team","another-team"])].slice(0,3);
   const g=teams.map((b,i)=>({id:`${chapter.regionId}/g/${i}`,a:"player",b,round:i+1}));
   const rounds=[8,4,2].slice(3-depth).map(n=>({entrantCount:n,matches:[{id:`${chapter.regionId}/k/${n}`,a:"player",b:`knockout-${n}`,replay:n===2?{matchId:`${chapter.regionId}/replay`}:null}]}));
   const event={regionId:chapter.regionId,groups:[{state:{matches:g}}],bracket:{rounds}};
   const result=planRegionalRoute(chapter,event,fallback);
   a(result.levels[0].appearances.length===3,"Entry count");
   a(result.levels[1].appearances.length===3+depth,"Climax count");
   a(result.levels[1].appearances.filter(x=>x.coreAppearanceSlot!==null).length===3,"Core payout cap");
   for(const row of result.levels[1].appearances){if(row.templateId){const m=chapter.matches.find(x=>x.id===row.templateId);if(m.slots.some(s=>s.rivalId))a(m.opponent===row.teamId,"Wrong named rival");}else a(row.format==="elimination"&&row.slots.length===4,"Missing generic match");}
   a(new Set(result.levels.flatMap(l=>l.appearances.map(x=>x.id))).size===6+depth,"Unique appearance identities");
   scenarios++;
  }
 }
 const world=chapters.find(c=>c.entryLevel===19);
 for(const qualified of [false,true])for(const wildcardCount of [0,1,4])for(const depth of qualified?[1,2,3,4]:[0]){
  const wildcardMatches=Array.from({length:wildcardCount},(_,i)=>({id:`wild/${i}`,a:"player",b:`w${i}`}));
  const rounds=[16,8,4,2].slice(0,depth).map(n=>({entrantCount:n,matches:[{id:`world/${n}`,a:"player",b:`op${n}`}]}));
  const s={wildcardMatches,qualifiers:qualified?[{teamId:"player"}]:[],world:{rounds}};
  const result=planWorldRoute(world,s,fallback);
  a(result.qualified===qualified,"Qualification mismatch");
  a(result.levels.every(l=>l.appearances.filter(x=>x.coreAppearanceSlot!==null).length===3),"World payout cap / makeup count");
  a(result.levels.flatMap(l=>l.appearances).filter(x=>x.rankingEligible).length===wildcardCount+depth,"Lost ranked fixture");
  a(result.levels.flatMap(l=>l.appearances).filter(x=>x.phase==="makeup").every(x=>!x.rankingEligible),"Makeup affects ranking");
  scenarios++;
 }
 return scenarios;
}
test('regional and world route previews maintain fixed levels, actual opponents, finite makeup and payout caps',()=>runCases(chapters,fallback));

import {planOpeningRoute} from '../src/lib/campaigns/tournament/careerRoute.mjs';
import {simulateSeason,makeSimulationConfig} from '../src/lib/campaigns/tournament/seasonSimulation.mjs';
function sweep(api,chapters,opening,fallback,rivals,regions){
 const cfg=api.makeSimulationConfig(rivals,regions,chapters);
 const counts={seasons:0,plans:0,ranked:0,generic:0,extra:0,replays:0,makeups:0,notQualified:0,maxWildcard:0},variants=new Set();
 for(const strength of [20,50,80])for(let seed=1;seed<=200;seed++){
  const s=api.simulateSeason(cfg,seed,strength);
  const first=api.planOpeningRoute(opening,s.regions[0],fallback);variants.add(first.openingFinalVariantId);
  const routes=[first,...s.regions.slice(1).map(e=>api.planRegionalRoute(chapters.find(c=>c.regionId===e.regionId),e,fallback)),api.planWorldRoute(chapters.at(-1),s,fallback)];
  if(routes.length!==10||routes.flatMap(r=>r.levels.map(l=>l.level)).join(",")!==Array.from({length:20},(_,i)=>i+1).join(","))throw Error("Broken level progression");
  for(const p of routes){counts.plans++;for(const l of p.levels){
   if(l.appearances.filter(x=>x.coreAppearanceSlot!==null).length!==3)throw Error("Wrong paid slot count");
   for(const a of l.appearances){if(a.rankingEligible){counts.ranked++;if(!a.templateId)counts.generic++;if(a.coreAppearanceSlot===null)counts.extra++;if(a.replayId)counts.replays++;}if(a.phase==="makeup")counts.makeups++;}
  }}
  const w=routes.at(-1);if(!w.qualified)counts.notQualified++;counts.maxWildcard=Math.max(counts.maxWildcard,w.levels[0].appearances.filter(a=>a.phase==="wildcard").length);counts.seasons++;
 }
 if(variants.size!==6)throw Error("Not all opening variants exercised");
 return {...counts,variants:[...variants].sort()};
}
test('600 actual synthetic seasons project into full level 1–20 routes',()=>sweep({simulateSeason,makeSimulationConfig,planRegionalRoute,planWorldRoute,planOpeningRoute},chapters,load('rust-belt-rumble.json'),fallback,load('rivals.json'),load('regions.json')));
