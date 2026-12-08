import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {roundRobin,simulateSeason,makeSimulationConfig} from '../src/lib/campaigns/tournament/seasonSimulation.mjs';
const load=p=>JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/'+p,import.meta.url),'utf8'));
const config=makeSimulationConfig(load('rivals.json'),load('regions.json'),['regions-02-04.json','regions-05-07.json','regions-08-10.json'].flatMap(p=>load(p).chapters));

function ensure(ok,msg){if(!ok)throw Error(msg);}

function testRoundRobin(){const ms=roundRobin(["a","b","c","d"],"g");ensure(ms.length===6,"Round robin match count");const pairs=new Set(ms.map(m=>[m.a,m.b].sort().join(":")));ensure(pairs.size===6,"Repeated pairings");for(let r=1;r<=3;r++)ensure(new Set(ms.filter(m=>m.round===r).flatMap(m=>[m.a,m.b])).size===4,"Double booking");}

function testDeterminism(config){const a=simulateSeason(config,42),b=simulateSeason(JSON.parse(JSON.stringify(config)),42);ensure(JSON.stringify(a)===JSON.stringify(b),"Nonreproducible season");ensure(JSON.stringify(a)!==JSON.stringify(simulateSeason(config,43)),"Seed ignored");}

function testSeasonInvariants(config,seed,strength){
  const s=simulateSeason(config,seed,strength);
  ensure(s.regions.length===9&&s.qualifiers.length===16&&new Set(s.qualifiers.map(q=>q.teamId)).size===16,"Invalid season/qualification");
  const appeared=new Set(s.regions.flatMap(r=>r.entrants));ensure(s.qualifiers.every(q=>appeared.has(q.teamId)),"Unregistered qualifier");
  ensure(s.qualifiers.filter(q=>q.route==="wildcard").length===s.qualificationPlan.wildcardSlots,"Wrong wildcard slots");
  const results=s.regions.flatMap(r=>r.results);
  for(const q of s.qualificationPlan.direct){const ps=results.filter(r=>r.teamId===q.teamId).map(r=>r.placement);ensure(ps.some(p=>["champion","runnerUp","semifinalist"].includes(p))||ps.filter(p=>p==="quarterfinalist").length>=2,"Unearned direct berth");}
  ensure(s.playerQualification!==null||s.wildcardEntrants.includes("player"),"Missing last chance opportunity");
  for(const [i,event] of s.regions.entries()){
    const region=config.regions[i];ensure(event.entrants.length===(i===0?4:i===1?8:16),"Wrong regional size");
    ensure(event.entrants.includes("player"),"Player stranded before world qualification");
    ensure(event.entrants.every(id=>config.teams.find(t=>t.id===id).introducedAt<=region.climaxLevel),"Premature team");
    ensure(new Set(event.results.map(r=>r.teamId)).size===event.entrants.length&&event.results.filter(r=>r.placement==="champion").length===1,"Invalid regional placement");
    for(const g of event.groups)ensure(g.standings.every(r=>r.played===(i===0?2:3)),"Unbalanced group rounds");
  }
  ensure(s.world.rounds.map(r=>r.entrantCount).join(",")==="16,8,4,2","World bracket shape");
  ensure(s.world.rounds.flatMap(r=>r.matches).length===15,"World match count");
  ensure((s.playerQualification===null)===(s.playerPlacement==="not-qualified"),"Nonqualifier title route");
  return s;
}

test('round robin pairs are unique',testRoundRobin);
test('season deterministic from seed',()=>testDeterminism(config));
test('600 hypothetical seasons preserve progression, unique qualification and brackets',()=>{const counts=[];for(const strength of [20,50,80]){let q=0,w=0;for(let seed=1;seed<=200;seed++){const s=testSeasonInvariants(config,seed,strength);if(s.playerQualification)q++;if(s.playerPlacement==='champion')w++;}counts.push({q,w});}ensure(counts[0].q<counts[1].q&&counts[1].q<=counts[2].q&&counts[0].w<counts[2].w,'Strength sensitivity');});
