import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const load=path=>JSON.parse(readFileSync(new URL('../'+path, import.meta.url),'utf8'));
const root='src/data/campaigns/fightin-round-the-world/';
const manifest=load(root+'manifest.json'), regions=load(root+'regions.json'), rivals=load(root+'rivals.json'), region=load(root+'rust-belt-rumble.json');
const creatures=load('src/data/compendium/creatures.json'), hazards=load('src/data/compendium/source-databases/hazards-001.json');

function ok(value,msg){if(!value)throw Error(msg);}

function same(a,b,msg){ok(JSON.stringify(a)===JSON.stringify(b),msg);}

function distinct(list,msg){ok(new Set(list).size===list.length,msg);}

function checkCampaignData(manifest,regions,rivals,region){
  ok(manifest.selectable===false&&manifest.status==="design-only","Unverified campaign must not be selectable");
  same(manifest.regionOrder,regions.map(r=>r.id),"Region order");
  same(regions.flatMap(r=>[r.entryLevel,r.climaxLevel]),Array.from({length:20},(_,i)=>i+1),"Full level progression");
  distinct(regions.map(r=>r.id),"Duplicate regions");distinct(rivals.map(r=>r.id),"Duplicate teams");distinct(rivals.flatMap(r=>r.members.map(m=>m.id)),"Duplicate rivals");
  for(const r of regions){distinct(r.matchConcepts.map(m=>m.id),"Duplicate match concepts");ok(r.matchConcepts.every(m=>manifest.formatIds.includes(m.format)),"Unknown format");ok(r.featuredTeamIds.every(id=>rivals.some(t=>t.id===id&&t.introducedAt<=r.climaxLevel)),"Unknown or premature rival");}
  ok(region.regionId===manifest.regionOrder[0],"Wrong chapter");ok(Object.values(manifest.standings.worldChampionshipSlots).reduce((a,b)=>a+b,0)===16,"Championship slots");ok(Object.values(manifest.economy.targetWealthShares).reduce((a,b)=>a+b,0)===100,"Wealth shares");
}

function checkSources(region,creatures,hazards,rivals){
  const bySource=new Map(creatures.map(c=>[c.id,c]));const byProfile=new Map(region.profiles.map(p=>[p.id,p]));
  distinct(region.profiles.map(p=>p.id),"Duplicate profile");distinct(region.matches.map(m=>m.id),"Duplicate matches");distinct(region.finalVariants.map(m=>m.id),"Duplicate variants");
  const ids=new Set(rivals.flatMap(t=>t.members.map(m=>m.id)));
  for(const p of region.profiles){const source=bySource.get(p.sourceId);ok(source&&source.level===p.level&&source.name===p.sourceName,`Source mismatch ${p.id}`);same(p.strikes.map(s=>s.id),source.strikes.map(s=>s.id),`Strike IDs changed ${p.id}`);same(p.abilities,source.abilities.map(a=>a.name),`Ability list changed ${p.id}`);ok(p.automationStatus==="not-audited","No unverified automation promotion");}
  const xp={"-4":10,"-3":15,"-2":20,"-1":30,"0":40,"1":60,"2":80,"3":120,"4":160};
  for(const m of [...region.matches,...region.finalVariants]){
    distinct(m.opponents.map(o=>o.seatId),`Duplicate seats ${m.id}`);
    let budget=0;for(const o of m.opponents){const p=byProfile.get(o.profileId);ok(p&&(!o.rivalId||ids.has(o.rivalId)),`Unknown profile or rival ${m.id}`);budget+=xp[p.level-m.level];}
    for(const h of m.hazards??[]){const source=hazards.records[h.sourceId];ok(source&&source.name===h.sourceName&&source.system.details.level.value===h.level,`Hazard source ${m.id}`);const hazardXp=xp[h.level-m.level]*(source.system.details.isComplex?1:0.2);ok(h.xp===hazardXp,"Hazard XP mismatch");budget+=hazardXp;}
    ok(budget===m.xpBudget,`Budget mismatch ${m.id}`);
  }
  const t=region.schedule.groupTeamIds.filter(id=>id!=="player");
  for(const id of t)for(const route of ["championship","placement"]){const variant=region.finalVariants.find(v=>v.teamId===id&&v.route===route);ok(variant,`Missing variant ${id} ${route}`);same(variant.opponents.map(o=>o.rivalId),rivals.find(r=>r.id===id).members.map(m=>m.id),"Wrong variant roster");ok(variant.xpBudget===(route==="championship"?120:80),"Wrong route budget");}
  const seen=new Set();for(const m of region.schedule.groupSchedule)for(const teamId of [m.a,m.b]){const key=`${m.round}:${teamId}`;ok(!seen.has(key),"Duplicate round participant");seen.add(key);}
  ok(seen.size===8,"Unbalanced two-round schedule");ok(region.schedule.groupSchedule.filter(m=>m.matchConceptId).every(m=>region.matches.some(x=>x.id===m.matchConceptId)),"Missing group match");
}

function checkArenas(region){
  distinct(region.arenas.map(a=>a.id),"Duplicate arenas");
  for(const a of region.arenas){
    const coords=[...a.walls,...a.cover,...a.objectives,...a.partyStarts,...a.opponentStarts];
    distinct(coords.map(p=>p.join(",")),`Cell overlap ${a.id}`);
    ok(coords.every(([x,y])=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<a.width&&y<a.height),`Out of bounds ${a.id}`);
    const walls=new Set(a.walls.map(p=>p.join(",")));
    function reachable(start){const seen=new Set([start.join(",")]);const q=[start];for(let i=0;i<q.length;i++){const [x,y]=q[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=`${nx},${ny}`;if(nx<0||ny<0||nx>=a.width||ny>=a.height||walls.has(k)||seen.has(k))continue;seen.add(k);q.push([nx,ny]);}}return seen;}
    for(const spawn of [...a.partyStarts,...a.opponentStarts]){const seen=reachable(spawn);ok([...a.objectives,...a.partyStarts,...a.opponentStarts].every(p=>seen.has(p.join(","))),`Unreachable objective or start ${a.id}`);}
  }
  for(const m of [...region.matches,...region.finalVariants]){const a=region.arenas.find(a=>a.id===m.arenaId);ok(a&&m.opponents.length<=a.opponentStarts.length,`Missing arena or spawn ${m.id}`);for(const h of m.hazards??[]){const [x,y]=h.placement;ok(x>=0&&y>=0&&x<a.width&&y<a.height&&![...a.walls,...a.cover,...a.objectives,...a.partyStarts,...a.opponentStarts].some(p=>p.join(",")===h.placement.join(",")),`Invalid hazard position ${m.id}`);}}
}

test('campaign identities and progression',()=>checkCampaignData(manifest,regions,rivals,region));
test('pinned source records, budgets and all local final routes',()=>checkSources(region,creatures,hazards,rivals));
test('arena bounds, collisions and cardinal reachability',()=>checkArenas(region));
