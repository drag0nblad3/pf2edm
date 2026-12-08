import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url),'utf8'));
const seed=read('opportunities.json');
const pack=read('scenes-and-maps-levels-2-4.json');
const quests=[...seed.opening,...seed.sideOpportunities].filter(q=>q.level>=2&&q.level<=4);
const byQuest=new Map(quests.map(q=>[q.id,q]));
const combat=quests.flatMap(q=>q.encounters.filter(e=>e.kind==='combat'));
const mapByEncounter=new Map(pack.maps.map(m=>[m.encounterId,m]));
test('every level 2–4 opportunity and encounter is placed exactly once',()=>{
 assert.equal(pack.scenes.length,quests.length);
 assert.equal(new Set(pack.scenes.map(s=>s.questId)).size,quests.length);
 for(const s of pack.scenes){
  const q=byQuest.get(s.questId);assert.ok(q);assert.equal(s.level,q.level);
  assert.ok(s.openingDialogue);
  assert.deepEqual(s.sequence.map(e=>e.encounterId),q.encounters.map(e=>e.id));
  assert.deepEqual(s.choices,q.choices??[]);
  for(const [i,row] of s.sequence.entries()){
   const e=q.encounters[i];
   if(e.kind==='combat'){assert.equal(row.kind,'combat');assert.equal(row.mapId,mapByEncounter.get(e.id)?.id);}
   else if(e.kind==='hazard'){assert.equal(row.kind,'hazard');assert.equal(row.sourceName,e.hazard.name);}
   else {assert.equal(row.kind,'challenge');assert.equal(row.suggestedDC,({2:16,3:18,4:19})[q.level]);assert.ok(row.skills.length>=2&&row.objective&&Object.keys(row.degrees).length===4);}
  }
 }
});
test('every combat has exactly one map, source roster and valid anchor geometry',()=>{
 assert.equal(pack.maps.length,combat.length);
 assert.equal(mapByEncounter.size,combat.length);
 assert.equal(new Set(pack.maps.map(m=>m.id)).size,combat.length);
 for(const m of pack.maps){
  const e=byQuest.get(m.questId)?.encounters.find(e=>e.id===m.encounterId);
  assert.equal(e?.kind,'combat');
  const expected=e.enemies.flatMap(n=>Array.from({length:n.count},(_,i)=>n.compendiumId+':'+(i+1))).sort();
  assert.deepEqual(m.enemySpawns.map(n=>n.compendiumId+':'+n.occurrence).sort(),expected);
  const {width:w,height:h,feetPerCell}=m.grid;assert.equal(feetPerCell,5);
  assert.equal(m.partySpawns.length,4);
  const inBounds=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h;
  const blocked=p=>m.terrain.some(t=>t.type==='blocking'&&p.x>=t.x&&p.x<t.x+t.w&&p.y>=t.y&&p.y<t.y+t.h);
  const points=[...m.partySpawns,...m.enemySpawns];
  assert.equal(new Set(points.map(p=>p.x+','+p.y)).size,points.length);
  for(const p of [...points,m.exits.retreat])assert.ok(inBounds(p)&&!blocked(p),m.id);
  for(const t of m.terrain)assert.ok(inBounds(t)&&Number.isInteger(t.w)&&Number.isInteger(t.h)&&t.w>0&&t.h>0&&t.x+t.w<=w&&t.y+t.h<=h,m.id);
 }
});
test('pack remains explicitly non-runtime',()=>{
 const manifest=read('manifest.json');
 assert.equal(manifest.selectable,false);
 assert.equal(pack.status,'draft-authoring-only');
 assert.ok(pack.limitations.length>=4);
});
