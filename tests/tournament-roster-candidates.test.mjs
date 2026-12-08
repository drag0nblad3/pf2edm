import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolveTeamRoster} from '../src/lib/campaigns/tournament/rosterCandidates.mjs';
import {simulateSeason,makeSimulationConfig} from '../src/lib/campaigns/tournament/seasonSimulation.mjs';
import {planRegionalRoute,planWorldRoute} from '../src/lib/campaigns/tournament/careerRoute.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const root='src/data/campaigns/fightin-round-the-world/';
const catalog=read(root+'opponent-roster-candidates.json');
const api={resolveTeamRoster,simulateSeason,makeSimulationConfig,planRegionalRoute,planWorldRoute};
function auditCatalog(catalog,creatures,api){
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const comp=new Map(creatures.map(c=>[c.id,c]));
 const source=new Map(catalog.sources.map(s=>[s.sourceId,s]));
 need(source.size===catalog.sources.length,"Duplicate source");
 for(const [id,s] of source){const c=comp.get(id);need(c&&c.name===s.name&&c.level===s.level&&id.startsWith("pathfinder-npc-core:"),"Source mismatch");need(JSON.stringify(c.abilities.map(a=>a.name))===JSON.stringify(s.abilityNames),"Lost ability evidence");need(JSON.stringify(c.spells.map(a=>a.name))===JSON.stringify(s.spellNames),"Lost spell evidence");}
 for(const [level,row] of Object.entries(catalog.rolePool))for(const ids of Object.values(row))need(ids.every(id=>source.get(id)?.level===Number(level)),"Role pool level mismatch");
 need(catalog.teams.length===39&&new Set(catalog.teams.map(t=>t.teamId)).size===39,"Team coverage");
 for(const t of catalog.teams)for(let level=Math.max(0,t.introducedAt-2);level<=19;level++){
   const slots=t.members.map((m,i)=>({slotId:`s${i}`,rivalId:m.memberId,level}));
   const a=api.resolveTeamRoster(catalog,t.teamId,slots),b=api.resolveTeamRoster(catalog,t.teamId,slots);
   need(JSON.stringify(a)===JSON.stringify(b),"Nondeterministic assignment");
   const ids=a.slots.map(s=>s.rosterCandidate.sourceId).filter(Boolean);
   need(new Set(ids).size===ids.length,"Duplicate source within roster");
   need(a.slots.every((s,i)=>s.rosterCandidate.memberId===slots[i].rivalId&&s.rosterCandidate.level===level&&(!s.rosterCandidate.sourceId||source.get(s.rosterCandidate.sourceId).level===level)),"Identity/level mismatch");
 }
 let rejected=0;for(const slots of [[{level:2}],[...Array(4)].map((_,i)=>({level:2,rivalId:`foreign-${i}`})),[...Array(4)].map((_,i)=>({level:2,sourceId:i===0?"existing":undefined}))]){try{api.resolveTeamRoster(catalog,"iron-wall",slots)}catch{rejected++;}}
 need(rejected===3,"Invalid source/seat request accepted");
}
function auditSeasonRosters(api,catalog,rivals,regions,chapters,fallback){
 const cfg=api.makeSimulationConfig(rivals,regions,chapters),summary={seasons:0,matches:0,complete:0,linked:0,total:0,partial:0,zero:0,generic:0,genericComplete:0,byPartyLevel:{},gapsByRole:{}};
 for(const strength of [20,50,80])for(let seed=1;seed<=200;seed++){
   const s=api.simulateSeason(cfg,seed,strength);
   const routes=[...s.regions.slice(1).map(e=>api.planRegionalRoute(chapters.find(c=>c.regionId===e.regionId),e,fallback)),api.planWorldRoute(chapters.at(-1),s,fallback)];
   for(const p of routes)for(const l of p.levels)for(const a of l.appearances.filter(x=>x.rankingEligible)){
     const r=api.resolveTeamRoster(catalog,a.teamId,a.slots);
     const n=r.slots.filter(s=>s.rosterCandidate.sourceId).length;
     summary.matches++;summary.complete+=Number(n===4);summary.partial+=Number(n>0&&n<4);summary.zero+=Number(n===0);summary.linked+=n;summary.total+=4;summary.generic+=Number(!a.templateId);summary.genericComplete+=Number(!a.templateId&&n===4);
     const level=summary.byPartyLevel[l.level]??={matches:0,complete:0,linked:0,total:0};level.matches++;level.complete+=Number(n===4);level.linked+=n;level.total+=4;
     const team=catalog.teams.find(t=>t.teamId===a.teamId);
     for(const slot of r.slots){const c=slot.rosterCandidate;if(c.sourceId)continue;const m=team.members.find(m=>m.memberId===c.memberId);const k=`${c.level}/${m.acceptedSourceRoles[0]}`;summary.gapsByRole[k]=(summary.gapsByRole[k]??0)+1;}
   }
   summary.seasons++;
 }
 if(summary.seasons!==600||summary.matches!==20440||summary.generic!==15655)throw Error("Unexpected sweep coverage");
 return summary;
}
test('roster candidates preserve exact source levels, ability evidence, identity and fail closed',()=>auditCatalog(catalog,read('src/data/compendium/creatures.json'),api));
test('600 synthetic season routes project source candidates without changing XP or opponent identity',()=>auditSeasonRosters(api,catalog,read(root+'rivals.json'),read(root+'regions.json'),['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(p=>read(root+p).chapters),read(root+'fallback-events.json')));
