import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url),'utf8'));
function validateActScenes(seed,pack,dungeons,manifest){
 let checks=0;const errors=[];const ck=(v,m)=>{checks++;if(!v)errors.push(m)};
 const qs=seed.opportunities,qBy=new Map(qs.map(q=>[q.id,q])),mBy=new Map(pack.maps.map(m=>[m.encounterId,m]));
 const combats=qs.flatMap(q=>q.encounters.filter(e=>e.kind==="combat"));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 ck(pack.scenes.length===qs.length&&new Set(pack.scenes.map(s=>s.questId)).size===qs.length,"scene coverage");
 ck(pack.maps.length===combats.length&&mBy.size===combats.length&&new Set(pack.maps.map(m=>m.id)).size===combats.length,"map coverage");
 ck(manifest.selectable===false&&manifest.contentFiles.includes("scenes-and-maps-levels-9-12.json")&&pack.status==="draft-authoring-only","draft isolation");
 for(const s of pack.scenes){
  const q=qBy.get(s.questId);ck(!!q,s.questId);if(!q)continue;
  ck(s.level===q.level&&!!s.openingDialogue&&same(s.choices,q.choices)&&same(s.outcomes,q.outcomes),s.questId+" scene metadata");
  ck(same(s.sequence.map(e=>e.encounterId),q.encounters.map(e=>e.id)),s.questId+" encounter inventory");
  const d=dungeons.dungeons.find(x=>x.opportunityId===q.id);
  for(const row of s.sequence){
   const e=q.encounters.find(e=>e.id===row.encounterId);ck(!!e,row.encounterId);if(!e)continue;
   const nodes=d?.nodes.filter(n=>n.encounterIds.includes(e.id))??[];
   ck(d?nodes.length===1&&row.areaId===nodes[0].id:row.areaId===null,e.id+" graph linkage");
   if(e.kind==="combat")ck(row.kind==="combat"&&row.mapId===mBy.get(e.id)?.id&&row.areaId===mBy.get(e.id)?.areaId,e.id+" map link");
   else if(e.kind==="hazard")ck(row.kind==="hazard"&&row.sourceName===e.hazard.name&&!!row.briefing,e.id+" hazard");
   else ck(row.kind==="challenge"&&row.suggestedDC==={9:26,10:27,11:28,12:30}[q.level]&&row.skills.length>=2&&!!row.objective&&Object.keys(row.degrees).length===4,e.id+" challenge");
  }
 }
 for(const m of pack.maps){
  const e=qBy.get(m.questId)?.encounters.find(e=>e.id===m.encounterId);
  ck(e?.kind==="combat",m.id+" source combat");if(!e)continue;
  ck(same(e.enemies.flatMap(n=>Array.from({length:n.count},(_,i)=>n.compendiumId+":"+(i+1))).sort(),m.enemySpawns.map(n=>n.compendiumId+":"+n.occurrence).sort()),m.id+" roster");
  const {width:w,height:h,feetPerCell}=m.grid;
  ck(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&feetPerCell===5,m.id+" grid");
  const valid=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h;
  const points=[...m.partySpawns,...m.enemySpawns];
  ck(m.partySpawns.length===4&&new Set(points.map(p=>p.x+","+p.y)).size===points.length,m.id+" anchors");
  for(const p of [...points,m.exits.retreat])ck(valid(p)&&!m.terrain.some(t=>t.type==="blocking"&&p.x>=t.x&&p.x<t.x+t.w&&p.y>=t.y&&p.y<t.y+t.h),m.id+" spawn");
  for(const t of m.terrain)ck(valid(t)&&Number.isInteger(t.w)&&Number.isInteger(t.h)&&t.w>0&&t.h>0&&t.x+t.w<=w&&t.y+t.h<=h,m.id+" terrain");
 }
 return {checks,errors};
}
test('level 9–12 scene coverage, graph links and tactical draft consistency',()=>{
 const result=validateActScenes(read('opportunities-act3.json'),read('scenes-and-maps-levels-9-12.json'),read('dungeons.json'),read('manifest.json'));
 assert.deepEqual(result.errors,[]);
});
