import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const load=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const root='src/data/campaigns/fightin-round-the-world/';
function checkLaterContent(concepts,manifest,opening,chapters,fallback,creatures){
 const check=(v,m)=>{if(!v)throw Error(m);};
 const distinct=(a)=>new Set(a).size===a.length;
 const xp={"-4":10,"-3":15,"-2":20,"-1":30,"0":40,"1":60,"2":80,"3":120,"4":160};
 const bySource=new Map(creatures.map(c=>[c.id,c]));const mapByRegion=new Map([["rust-belt-rumble",opening.arenas]]);
 const allArenas=[...opening.arenas,...chapters.flatMap(r=>r.arenaLayouts)];check(distinct(allArenas.map(x=>x.id)),"Duplicate arenas");
 const matchCount=chapters.reduce((n,r)=>n+r.matches.length,0);check(matchCount===62,"Unexpected later fixture count");
 check(chapters.length===9&&chapters.every((r,i)=>r.regionId===concepts[i+1].id&&r.entryLevel===concepts[i+1].entryLevel),"Chapter identity");
 const budget=(slots,l)=>slots.reduce((sum,s)=>{check(Number.isSafeInteger(s.level)&&xp[s.level-l]!==undefined,"Opponent level range");if(s.sourceId){const source=bySource.get(s.sourceId);check(source&&source.name===s.sourceName&&source.level===s.level,"Source mismatch");}else check(s.status==="profile-required","Unmarked placeholder");return sum+xp[s.level-l];},0);
 const checkMap=(map)=>{const markers=map.markers??map.objectives??[];for(const [x,y] of [...markers,...map.partyStarts,...map.opponentStarts]){check(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<map.width&&y<map.height,"Arena point outside bounds");check(!(map.terrainRects??[]).some(r=>r.kind==="wall"&&x>=r.x1&&x<=r.x2&&y>=r.y1&&y<=r.y2),"Point inside wall");}};
 const formatMap=(format,map)=>{const count=(map.markers??map.objectives??[]).length;const required={"relic-scramble":5,territory:3,"hazard-course":3,siege:2,"capture-flag":2,"three-way":3}[format]??0;check(count>=required,`Not enough objective markers for ${format} at ${map.id}`);};
 for(const [i,r] of chapters.entries()){
   mapByRegion.set(r.regionId,r.arenaLayouts);
   check(distinct(r.matches.map(m=>m.id)),"Duplicate fixture");
   check(JSON.stringify(r.matches.map(m=>m.id))===JSON.stringify(concepts[i+1].matchConcepts.map(m=>m.id)),"Concept reference");
   for(const map of r.arenaLayouts)checkMap(map);
   for(const m of r.matches){
    const map=r.arenaLayouts.find(a=>a.id===m.arenaId);check(map&&manifest.formatIds.includes(m.format),"Unknown match reference");formatMap(m.format,map);
    check(m.partyLevel===r.entryLevel||m.partyLevel===r.climaxLevel,"Incorrect party level");
    if(m.stages.length){for(const s of m.stages)check(budget(s.slots,m.partyLevel)===s.xpBudget,"Stage XP");check(Math.max(...m.stages.map(s=>s.xpBudget))===m.xpBudget,"Peak stage budget");}
    else check(budget(m.slots,m.partyLevel)===m.xpBudget,"Encounter XP");
   }
 }
 check(fallback.levels.length===20,"Fallback coverage");
 for(const row of fallback.levels){
  const maps=mapByRegion.get(row.regionId);check(maps&&row.contractEvents.length===2&&row.coreMakeupEvents.length===3,"Fallback slots");
  for(const m of [...row.contractEvents,...row.coreMakeupEvents]){
   check(!m.rankingEligible&&m.level===row.level,"Fallback ranking/level");
   const map=maps.find(a=>a.id===m.arenaId);check(map,"Unknown fallback map");formatMap(m.format,map);
   if(m.stages.length){for(const s of m.stages)check(budget(s.slots,m.level)===s.xpBudget,"Fallback stage XP");check(Math.max(...m.stages.map(s=>s.xpBudget))===m.xpBudget,"Fallback peak XP");}
   else check(budget(m.slots,m.level)===m.xpBudget,"Fallback XP");
  }
 }
 check(distinct(fallback.levels.flatMap(l=>[...l.contractEvents,...l.coreMakeupEvents].map(m=>m.id))),"Duplicate alternate IDs");
}

test('later-region and alternate match data: pinned sources, XP, objective markers, progression and unique identity',()=>checkLaterContent(load(root+'regions.json'),load(root+'manifest.json'),load(root+'rust-belt-rumble.json'),['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(p=>load(root+p).chapters),load(root+'fallback-events.json'),load('src/data/compendium/creatures.json')));
