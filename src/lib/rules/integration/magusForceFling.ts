import type {Combatant,SpellEntry,WeaponAttack,DamagePacket} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady} from '../../playerEquipmentRules';
import {pairedMeleeHands} from './pairedHandOwnership';
import {planCastResources,type CastSelection} from './spellCastResources';
import {spellCastingIssue} from './spellDisruption';
import {hasTrait,normalizeTraits} from '../traits/traitRegistry';
import {weaponTurnId} from './weaponHistory';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';
export const FORCE_FLING='spells:cd6cVkRwleJvAY68';
export const forceFlingSource={id:FORCE_FLING,kind:'spell' as const,name:'Force Fling'};
export const isForceFling=(s:SpellEntry)=>s.publishedSpellSourceId===FORCE_FLING&&s.isFocus===true&&!s.isCantrip;
export const forceFlingTraits=['concentrate','focus','force','magus'];
function held(a:Combatant,w:WeaponAttack){
 return !w.isRanged&&!!w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId)?.type==='weapon'&&a.heldWeaponHands?.[w.id]===1&&weaponReady(a,w)&&a.weapons.filter(x=>x.id===w.id).length===1;
}
export function forceFlingWeapon(a:Combatant,w:WeaponAttack){
 if(a.side!=='pc'||a.className!=='Magus'||a.masterCombatantId||isDniFeat('Force Fling',FORCE_FLING)||!a.focusSpells?.some(isForceFling)||!held(a,w))return false;
 if(a.shieldHeld||(a.combatGrabHands??0)>0||Object.values(a.heldItemHands??{}).some(n=>n>0))return false;
 const hands=Object.values(a.heldWeaponHands??{}).reduce((n,v)=>n+v,0);
 return hands===1&&a.freeHands===1||hands===2&&a.weapons.some(v=>held(a,v)&&pairedMeleeHands(a,w,v));
}
export function forceFlingRange(a:Combatant,t:Combatant,g:StrikeGeometry){
 return creatureDistanceFt(a,t)<=15&&!checkCreatureLine(a,t,g.tileMap,15,true).blocked;
}
export function forceFlingMapRelief(a:Combatant,t:Combatant,w:WeaponAttack,g:StrikeGeometry){
 const attacks=a.attacksThisTurn;
 if(attacks<=0)return 0;
 const turn=weaponTurnId(a,g.turnOwnerId,g.round);
 const history=(a.weaponAttemptsThisTurn??[]).filter(h=>h.turnId===turn);
 // Non-Strike attack history is not universally recorded yet. Never infer
 // a new target from missing evidence.
 if(!turn||history.length<attacks||history.some(h=>h.targetId===t.id))return 0;
 return Math.min(2,attacks);
}
export function forceFlingMapCandidate(a:Combatant,t:Combatant,w:WeaponAttack,g:StrikeGeometry){
 return forceFlingMapRelief(a,t,w,g)>0?[{sourceId:FORCE_FLING,penalty:hasTrait(normalizeTraits(w.traits,'weapon'),'agile')?-3:-4}]:undefined;
}
export function forceFlingDamageType(type:string){return ['bludgeoning','piercing','slashing'].includes(type.toLowerCase())?'force':type;}
export function forceFlingPacket(p:DamagePacket):DamagePacket{
 if(forceFlingDamageType(p.type)===p.type)return p;
 const {defenseAlternative,...rest}=p;
 return {...rest,type:'force'};
}
export function forceFlingCast(a:Combatant,selection:CastSelection){
 if(selection.programChoice!==undefined||a.className!=='Magus'||a.side!=='pc'||isDniFeat('Force Fling',FORCE_FLING))return;
 const p=planCastResources(a,selection);
 if(!p.ok||p.option.kind!=='focus'||!isForceFling(p.spell))return;
 return {...p,spell:{...p.spell,traits:forceFlingTraits,actions:1 as const}};
}
export function forceFlingChoices(a:Combatant,t:Combatant,g:StrikeGeometry){
 if(a.id!==g.turnOwnerId||a.finisherUsed||t.defeated||t.mergedFamiliar||t.side===a.side||!forceFlingRange(a,t,g))return [];
 const spell=a.focusSpells?.find(isForceFling);
 if(!spell||spellCastingIssue(a,{...spell,traits:forceFlingTraits},g.tileMap))return [];
 return a.weapons.filter(w=>forceFlingWeapon(a,w)).map(w=>({key:w.id,sourceLabel:w.name}));
}
