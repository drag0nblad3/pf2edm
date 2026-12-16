import type {CharacterSheet,Combatant} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {ordinaryHazardActor} from './sideOfficeHazard';
import {preparePaidHazardDispel} from '../rules/exploration/paidHazardDispel';
import {buildCastOptions} from '../spellcasting';
import {ownedToolkit} from '../equipmentToolkits';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {defaultAncestrySize} from '../rules/combat/gridGeometry';
import {hazardPartyLevel} from './hazardRewards';
/** An explicitly isolated approach can leave independent companions safe.
 * A linked vitality pool may not be separated by a hazard projection. */
export function hazardCompanionRosterAllowed(party:readonly CharacterSheet[],policy?:'wait-outside'){
 return !party.some(pc=>pc.companions?.some(c=>policy!=='wait-outside'||c.kind==='eidolon'));
}
export function projectHazardCampaignActors(p:SavedSessionProgress,party:readonly CharacterSheet[],position:(pc:CharacterSheet,i:number)=>{x:number;y:number;zFt:number},companionPolicy?:'wait-outside',nowSeconds?:number,scope:'defense'|'routine'='defense'){
 // Only a caller with an explicit isolated approach may leave independent
 // companions off the encounter board. Other hazard owners retain the full
 // roster guard. Eidolons require shared-pool settlement even in this mode.
 if(!p.restClock||party.length>8||hazardPartyLevel(p,party)===undefined||!hazardCompanionRosterAllowed(party,companionPolicy))return;
 const actors:Combatant[]=[];
 for(const [i,pc] of party.entries()){
  const a=ordinaryHazardActor(p,pc,nowSeconds,scope);
  const size=defaultAncestrySize(pc.ancestry);
  if(!a||!['Tiny','Small','Medium'].includes(size))return;
  actors.push({...a.actor,...position(pc,i),size,
   skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([id,s])=>[id,s.profRank])),
   spellcasters:p.partyCasters?.[pc.id]??pc.spellcasters,focusSpells:pc.focusSpells,
   focusPointsCurrent:p.partyFocus[pc.id]??pc.focusPointsCurrent,actionsRemaining:3});
 }
 return actors;
}
export function canUseHazardToolkit(pc:CharacterSheet,p:SavedSessionProgress){
 const a=ordinaryHazardActor(p,pc),kit=ownedToolkit([pc],'thievery');
 return !!a&&!!kit&&ensureCharacterInventory(pc).some(i=>i.id===kit.itemId&&!i.containerId&&
  (i.carryState==='worn'&&a.held.freeHands>0||i.carryState==='held'&&(a.held.heldItemHands?.[i.id]??0)>=2));
}
export function hazardDispelChoices(actor:Combatant){
 return buildCastOptions(actor).filter(o=>o.spell.publishedSpellSourceId==='spells:9HpwDN4MYQJnW0LG')
  .flatMap(o=>o.ranks.filter(r=>r.free>0&&preparePaidHazardDispel(actor,o.key,r.rank)).map(r=>({key:o.key,rank:r.rank})));
}
