import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulateSeason,makeSimulationConfig} from '../src/lib/campaigns/tournament/seasonSimulation.mjs';
import {planRegionalRoute,planWorldRoute} from '../src/lib/campaigns/tournament/careerRoute.mjs';
import {resolveTeamRoster} from '../src/lib/campaigns/tournament/rosterCandidates.mjs';
import {addCustomMartialCandidates} from '../src/lib/campaigns/tournament/customMartialCandidates.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/'+f,import.meta.url),'utf8'));
const custom={profiles:['high-level-martial-profiles.json','supplemental-profiles-10-12.json','supplemental-profiles-13-16.json','supplemental-profiles-17-19.json'].flatMap(f=>read(f).profiles)};
const catalog=read('opponent-roster-candidates.json');
const byId=new Map(custom.profiles.map(p=>[p.id,p]));
const chapters=['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(f=>read(f).chapters);
const fallback=read('fallback-events.json');
test('supplemental profile IDs, strike evidence and bounded spell sources',()=>{
 assert.equal(byId.size,348);assert.equal(byId.size,custom.profiles.length);
 const spells=new Map(read('rival-progression.json').teams.flatMap(t=>t.members.flatMap(m=>m.spellCandidates)).filter(s=>s.sourceId).map(s=>[s.sourceId,s]));
 const groups=new Map(),strikes=new Set();
 for(const p of custom.profiles){
   const k=p.level+'/'+p.role;groups.set(k,(groups.get(k)??0)+1);
   assert.ok(Number.isInteger(p.ac)&&p.hp>0&&Object.values(p.saves).every(Number.isInteger));
   assert.equal(p.automationStatus,'unreviewed');assert.equal(p.abilities.length,0);assert.equal(p.equipment.lootEligible,false);
   for(const s of p.strikes){assert.ok(!strikes.has(s.id));strikes.add(s.id);assert.equal(s.damageComponents[0].formula,s.damageDice+'d'+s.damageDie+'+'+s.damageBonus);assert.equal(s.nativeNonlethal,s.traits.includes('nonlethal'));}
   if(p.spellcasting){const counts={};for(const e of p.spellcasting.entries){const src=spells.get(e.sourceId);assert.ok(src&&src.name===e.name&&src.rank===e.baseRank&&src.traditions.includes(p.spellcasting.tradition));assert.ok(e.rank>=e.baseRank&&e.rank<=Math.ceil(p.level/2));assert.equal(e.slots,1);counts[e.rank]=(counts[e.rank]??0)+1;}for(const [rank,n] of Object.entries(counts))assert.ok(n<=(Number(rank)===Math.ceil(p.level/2)&&p.level%2===1?2:3));assert.equal(p.spellcasting.reset,'daily preparation, not each match');}
 }
 assert.ok([...groups.values()].every(n=>n===4));
});
test('600 careers reproduce supplemental candidate coverage without overwriting source slots',()=>{
 const cfg=makeSimulationConfig(read('rivals.json'),read('regions.json'),chapters);
 let matches=0,published=0,added=0,complete=0;
 for(const strength of [20,50,80])for(let seed=1;seed<=200;seed++){
   const s=simulateSeason(cfg,seed,strength);
   const routes=[...s.regions.slice(1).map(e=>planRegionalRoute(chapters.find(c=>c.regionId===e.regionId),e,fallback)),planWorldRoute(chapters.at(-1),s,fallback)];
   for(const route of routes)for(const l of route.levels)for(const a of l.appearances.filter(a=>a.rankingEligible)){
     const original=resolveTeamRoster(catalog,a.teamId,a.slots),next=addCustomMartialCandidates(catalog,custom,original),team=catalog.teams.find(t=>t.teamId===a.teamId);let n=0;const used=new Set();
     for(const [i,seat] of next.slots.entries()){
       assert.deepEqual(seat.rosterCandidate,original.slots[i].rosterCandidate);assert.equal(seat.level,original.slots[i].level);
       if(seat.rosterCandidate.sourceId){published++;n++;}
       if(seat.customRosterCandidate){const c=seat.customRosterCandidate,p=byId.get(c.profileId),m=team.members.find(m=>m.memberId===seat.rosterCandidate.memberId);assert.ok(p&&!seat.rosterCandidate.sourceId&&p.level===seat.level&&p.role===m.acceptedSourceRoles[0]&&c.memberId===m.memberId&&!used.has(p.id));used.add(p.id);added++;n++;}
     }
     matches++;if(n===4)complete++;
   }
 }
 const expected=read('supplemental-profile-audit.json');
 assert.deepEqual([matches,published,added,complete],[expected.matches,expected.publishedSeats,expected.customSeats,expected.fullCandidateMatches]);
});
