import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {simulateSeason,makeSimulationConfig} from '../src/lib/campaigns/tournament/seasonSimulation.mjs';
import {planRegionalRoute,planWorldRoute} from '../src/lib/campaigns/tournament/careerRoute.mjs';
import {resolveTeamRoster} from '../src/lib/campaigns/tournament/rosterCandidates.mjs';
import {addCustomMartialCandidates} from '../src/lib/campaigns/tournament/customMartialCandidates.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/'+f,import.meta.url),'utf8'));
const api={simulateSeason,makeSimulationConfig,planRegionalRoute,planWorldRoute,resolveTeamRoster,addCustomMartialCandidates};
function auditMartial(api,custom,catalog,baseline,rivals,regions,chapters,fallback){
 const need=(v,m)=>{if(!v)throw Error(m)};
 const byId=new Map(custom.profiles.map(p=>[p.id,p]));
 need(byId.size===24&&custom.profiles.length===24,"Profile count");
 for(const l of [14,16])for(const role of ["front","mobile","ranged"])need(custom.profiles.filter(p=>p.level===l&&p.role===role).length===4,"Missing variants");
 for(const p of custom.profiles){need(p.strikes.some(s=>s.isRanged)&&p.abilities.length===0&&p.automationStatus==="unreviewed"&&!p.equipment.lootEligible,"Unreviewed or missing ranged option");
  need(p.strikes.every(s=>s.damageComponents[0].formula===`${s.damageDice}d${s.damageDie}+${s.damageBonus}`&&s.nativeNonlethal===s.traits.includes("nonlethal")),"Strike evidence");}
 const cfg=api.makeSimulationConfig(rivals,regions,chapters),summary={seasons:0,matches:0,publishedSeats:0,customSeats:0,fullCandidateMatches:0,additionalFullMatches:0,byPartyLevel:{}};
 for(const strength of [20,50,80])for(let seed=1;seed<=200;seed++){
  const s=api.simulateSeason(cfg,seed,strength);
  for(const route of [...s.regions.slice(1).map(e=>api.planRegionalRoute(chapters.find(c=>c.regionId===e.regionId),e,fallback)),api.planWorldRoute(chapters.at(-1),s,fallback)])for(const l of route.levels)for(const a of l.appearances.filter(a=>a.rankingEligible)){
   const original=api.resolveTeamRoster(catalog,a.teamId,a.slots),next=api.addCustomMartialCandidates(catalog,custom,original);
   let published=0,added=0;const used=new Set();
   for(const [i,seat] of next.slots.entries()){
    const old=original.slots[i],c=seat.customRosterCandidate;
    need(JSON.stringify(old.rosterCandidate)===JSON.stringify(seat.rosterCandidate)&&seat.level===old.level,"Published or level overwritten");
    if(seat.rosterCandidate.sourceId)published++;
    if(c){const p=byId.get(c.profileId);need(!seat.rosterCandidate.sourceId&&p&&p.level===seat.level&&p.role===c.role&&!used.has(p.id),"Invalid custom overlay");used.add(p.id);added++;}
   }
   summary.matches++;summary.publishedSeats+=published;summary.customSeats+=added;summary.fullCandidateMatches+=Number(published+added===4);summary.additionalFullMatches+=Number(published<4&&published+added===4);
   const row=summary.byPartyLevel[l.level]??={matches:0,publishedSeats:0,customSeats:0,fullCandidateMatches:0};row.matches++;row.publishedSeats+=published;row.customSeats+=added;row.fullCandidateMatches+=Number(published+added===4);
  }
  summary.seasons++;
 }
 need(summary.matches===baseline.matches&&summary.publishedSeats===baseline.linked,"Baseline changed");
 return summary;
}
test('original martial profile overlay preserves published candidates and exact levels across 600 seasons',()=>auditMartial(api,read('high-level-martial-profiles.json'),read('opponent-roster-candidates.json'),read('opponent-roster-audit.json'),read('rivals.json'),read('regions.json'),['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(f=>read(f).chapters),read('fallback-events.json')));
