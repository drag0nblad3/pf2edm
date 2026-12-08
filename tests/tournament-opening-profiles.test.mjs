import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const load=f=>JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/'+f,import.meta.url),'utf8'));
function validateOpeningProfiles(opening,draft,progression,rivals){
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const byId=new Map(draft.profiles.map(p=>[p.id,p])),old=new Map(opening.profiles.map(p=>[p.id,p])),members=new Map(rivals.flatMap(t=>t.members.map(m=>[m.id,{...m,teamId:t.id}]))),plans=new Map(progression.teams.flatMap(t=>t.members.map(m=>[m.rivalId,m])));
 const xp={"-4":10,"-3":15,"-2":20,"-1":30,0:40,1:60,2:80,3:120,4:160};
 need(byId.size===26&&draft.profiles.length===26,"Profile uniqueness");
 const keys=new Set(),strikeIds=new Set();
 for(const p of draft.profiles){
  const member=members.get(p.rivalId),key=`${p.rivalId}/${p.level}`;
  need(member&&p.name===member.name&&p.teamId===member.teamId&&p.classTheme===member.classTheme&&!keys.has(key),"Identity mismatch");keys.add(key);
  need([-1,0,1].includes(p.level)&&p.hp>0&&p.ac>=12&&p.speed%5===0&&p.speed>0,"Invalid defense or speed");
  need(p.abilities.length===0&&p.automationStatus==="unreviewed"&&p.missingClassMechanics.length>0,"Implicit or unreviewed class grant");
  need(p.strikes.length===2&&p.strikes.some(s=>s.nativeNonlethal),"Missing nonlethal option");
  for(const s of p.strikes){
   need(!strikeIds.has(s.id)&&s.damageDice===1&&s.damageBonus>=0&&s.damageComponents[0].formula===`1d${s.damageDie}${s.damageBonus?`+${s.damageBonus}`:""}`,"Invalid strike data");strikeIds.add(s.id);
   need(s.nativeNonlethal===s.traits.includes("nonlethal")&&s.tournamentStrikeMode==="nonlethal","Nonlethal flag mismatch");
   if(s.isRanged)need(s.rangeIncrementFt>0&&s.reload===1&&p.equipment.ammunition>0,"Missing ranged resources");
  }
  if(p.equipment.shield)need(p.equipment.shield.shieldBlockGranted===false,"Implicit shield block");
  if(p.spellcasting){
   need(p.spellcasting.tradition==="divine"&&p.spellcasting.entries.length===(p.level===1?2:1),"Unexpected slot count");
   for(const s of p.spellcasting.entries)need(s.slots===1&&plans.get(p.rivalId).spellCandidates.some(c=>c.sourceId===s.sourceId&&c.name===s.name&&c.rank===s.rank&&c.traditions.includes("divine")),"Unlinked spell");
  }
  need(p.equipment.lootEligible===false,"Loan gear creates extra treasure");
 }
 const matches=[...opening.matches,...opening.finalVariants],used=new Set(),bindingIds=new Set();
 need(draft.bindings.length===matches.length,"Incomplete binding coverage");
 for(const b of draft.bindings){
  const m=matches.find(m=>m.id===b.matchId);
  need(m&&!bindingIds.has(b.matchId)&&m.level===b.partyLevel&&m.opponents.length===b.seats.length,"Binding mismatch");bindingIds.add(b.matchId);
  let n=(m.hazards??[]).reduce((sum,h)=>sum+h.xp,0);
  for(const [i,s] of b.seats.entries()){
   const o=m.opponents[i],prior=old.get(o.profileId);
   need(s.seatId===o.seatId&&s.rivalId===o.rivalId&&s.level===prior.level&&s.originalProfileId===o.profileId,"Seat changed");
   if(o.rivalId){const p=byId.get(s.customProfileId);need(p&&p.rivalId===o.rivalId&&p.level===s.level&&!s.publishedSourceId,"Wrong named NPC");used.add(p.id);}
   else need(!s.customProfileId&&s.publishedSourceId===prior.sourceId,"Published seat changed");
   n+=xp[s.level-b.partyLevel];
  }
  need(n===b.xpBudget&&n===m.xpBudget,"Changed encounter XP");
 }
 need(used.size===byId.size,"Unreferenced profile");
 return {profiles:byId.size,strikes:strikeIds.size,bindings:bindingIds.size,namedSeats:draft.bindings.flatMap(b=>b.seats).filter(s=>s.customProfileId).length,spellcasters:draft.profiles.filter(p=>p.spellcasting).length};
}
test('named opening NPC baselines preserve source identity, levels, bounded resources and every original encounter budget',()=>validateOpeningProfiles(load('rust-belt-rumble.json'),load('opening-rival-profiles.json'),load('rival-progression.json'),load('rivals.json')));
