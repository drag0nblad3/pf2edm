import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url),'utf8'));
function validateLateActs(seeds,packs,dungeons,manifest){
 let checks=0;const errors=[];const ck=(v,m)=>{checks++;if(!v)errors.push(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const dc={13:31,14:32,15:34,16:35,17:36,18:38,19:39,20:40};
 const allMapIds=new Set(),allQuestIds=new Set();
 ck(manifest.selectable===false&&manifest.sceneAuthoredThroughLevel===20&&manifest.tacticalAnchorDraftThroughLevel===20,"isolation and coverage markers");
 for(const [i,seed] of seeds.entries()){
  const pack=packs[i],qs=seed.opportunities,byQ=new Map(qs.map(q=>[q.id,q])),byM=new Map(pack.maps.map(m=>[m.encounterId,m]));
  const file=i===0?"scenes-and-maps-levels-13-16.json":"scenes-and-maps-levels-17-20.json";
  ck(manifest.contentFiles.includes(file)&&pack.status==="draft-authoring-only",file+" indexed draft");
  ck(pack.scenes.length===qs.length&&new Set(pack.scenes.map(s=>s.questId)).size===qs.length,file+" scene coverage");
  ck(pack.maps.length===qs.flatMap(q=>q.encounters.filter(e=>e.kind==="combat")).length&&byM.size===pack.maps.length,file+" map coverage");
  for(const s of pack.scenes){
   const q=byQ.get(s.questId);ck(!!q&&!allQuestIds.has(s.questId),s.questId+" source and uniqueness");allQuestIds.add(s.questId);if(!q)continue;
   ck(s.level===q.level&&!!s.openingDialogue&&same(s.choices,q.choices)&&same(s.outcomes,q.outcomes),q.id+" metadata");
   ck(same(s.sequence.map(e=>e.encounterId),q.encounters.map(e=>e.id)),q.id+" inventory");
   const d=dungeons.dungeons.find(x=>x.opportunityId===q.id);
   if(d){const ids=new Set(d.nodes.map(n=>n.id));ck(ids.size===d.nodes.length&&d.edges.every(e=>ids.has(e.from)&&ids.has(e.to)),q.id+" edges");const seen=new Set([d.nodes[0].id]);let changed=true;while(changed){changed=false;for(const e of d.edges){if(seen.has(e.from)&&!seen.has(e.to)){seen.add(e.to);changed=true}if(e.bidirectional&&seen.has(e.to)&&!seen.has(e.from)){seen.add(e.from);changed=true}}}ck(seen.size===ids.size,q.id+" topology (gate conditions ignored)")}
   for(const row of s.sequence){const e=q.encounters.find(e=>e.id===row.encounterId);ck(!!e,row.encounterId);if(!e)continue;const nodes=d?.nodes.filter(n=>n.encounterIds.includes(e.id))??[];ck(d?nodes.length===1&&row.areaId===nodes[0].id:row.areaId===null,e.id+" area");
    if(e.kind==="combat")ck(row.kind==="combat"&&row.mapId===byM.get(e.id)?.id&&row.areaId===byM.get(e.id)?.areaId,e.id+" map");
    else if(e.kind==="hazard")ck(row.kind==="hazard"&&row.sourceName===e.hazard.name&&!!row.briefing,e.id+" hazard");
    else ck(row.kind==="challenge"&&row.suggestedDC===dc[q.level]&&row.skills.length>=2&&!!row.objective&&Object.keys(row.degrees).length===4,e.id+" challenge");
   }
  }
  for(const m of pack.maps){const e=byQ.get(m.questId)?.encounters.find(e=>e.id===m.encounterId);ck(e?.kind==="combat"&&!allMapIds.has(m.id),m.id+" unique source");allMapIds.add(m.id);if(!e)continue;
   ck(same(e.enemies.flatMap(n=>Array.from({length:n.count},(_,i)=>n.compendiumId+":"+(i+1))).sort(),m.enemySpawns.map(n=>n.compendiumId+":"+n.occurrence).sort()),m.id+" roster");
   const {width:w,height:h,feetPerCell}=m.grid;ck(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&feetPerCell===5,m.id+" grid");
   const valid=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h;const points=[...m.partySpawns,...m.enemySpawns];
   ck(m.partySpawns.length===4&&new Set(points.map(p=>p.x+","+p.y)).size===points.length,m.id+" unique anchors");
   for(const p of [...points,m.exits.retreat])ck(valid(p)&&!m.terrain.some(t=>t.type==="blocking"&&p.x>=t.x&&p.x<t.x+t.w&&p.y>=t.y&&p.y<t.y+t.h),m.id+" anchor");
   for(const t of m.terrain)ck(valid(t)&&Number.isInteger(t.w)&&Number.isInteger(t.h)&&t.w>0&&t.h>0&&t.x+t.w<=w&&t.y+t.h<=h,m.id+" terrain");
  }
 }
 const finale=dungeons.dungeons.find(d=>d.opportunityId==="the-hollow-star"),ward=finale?.nodes.find(n=>n.encounterIds.includes("the-hollow-star-site-hazard"));
 ck(ward?.role==="optional-hazard","finale hazard optional");
 const reachable=new Set([finale.nodes[0].id]);let changed=true;while(changed){changed=false;for(const e of finale.edges.filter(e=>e.from!==ward.id&&e.to!==ward.id)){if(reachable.has(e.from)&&!reachable.has(e.to)){reachable.add(e.to);changed=true}if(e.bidirectional&&reachable.has(e.to)&&!reachable.has(e.from)){reachable.add(e.from);changed=true}}}
 ck(reachable.has("the-hollow-star-area-5"),"core route without optional ward (gate conditions ignored)");
 return {checks,errors};
}
test('late act scene inventory, graph links, roster anchors and optional finale ward',()=>{
 const result=validateLateActs([read('opportunities-act4.json'),read('opportunities-act5.json')],[read('scenes-and-maps-levels-13-16.json'),read('scenes-and-maps-levels-17-20.json')],read('dungeons.json'),read('manifest.json'));
 assert.deepEqual(result.errors,[]);
});
