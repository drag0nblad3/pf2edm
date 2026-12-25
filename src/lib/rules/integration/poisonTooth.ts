import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {lookupCreature} from '../../bestiary';
import {combatActionRestrictions} from './combatConditionProjection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity} from './creatureImmunity';
import {TOOTH_SOURCE,embeddedToothGrants,embeddedTooth} from './embeddedInjury';

export const POISON_TOOTH=TOOTH_SOURCE;
export const POISON_TOOTH_EFFECT='injury.embed-tooth';
const root='pathfinder-monster-core:f15mNNhOT3aq66VQ',jaw='fQiZcSYvDH1xIFor';
const source={id:POISON_TOOTH,kind:'creature' as const,name:'Poison Tooth',origin:root};
const text="Requirements The krooth damaged a creature with its jaws on its most recent action this turn;\n\n\nEffect The krooth snaps off one of its teeth in the creature it hit. The creature takes @Damage[1d6[bleed]]{1d6 persistent bleed damage} and is Drained 1. Neither can be healed while the tooth remains.\n\nRemoving the tooth safely requires a successful @Check[medicine|dc:26|traits:action:administer-first-aid] check to @UUID[Compendium.pf2e.actionspf2e.Item.Administer First Aid]. Instead of ending bleeding or stabilizing, this removes the tooth and the drained condition, but it doesn't automatically end the bleed damage.";
export const poisonToothDefinition:ActionDefinition={id:POISON_TOOTH,source,automation:'automated',traits:{action:[{id:'poison'}]},costs:[{id:POISON_TOOTH+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:POISON_TOOTH+':effect',type:POISON_TOOTH_EFFECT,data:{}}]};
function owns(a:Combatant){
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||r?.parentId!==root||r.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name===source.name&&v.slug==='poison-tooth'&&v.actions===1&&v.action==='action'&&v.traits.length===1&&v.traits[0]==='poison'&&v.text===text)??[];
 const owned=a.abilities?.filter(v=>v.name===source.name)??[];
 return rows.length===1&&owned.length===1&&owned[0].actions===1&&owned[0].type==='manual'&&owned[0].traits?.length===1&&owned[0].traits[0]==='poison'&&owned[0].description==='Published rule (manual unless separately automated): '+text&&a.weapons.some(w=>w.id===jaw&&w.name==='Jaws'&&!w.isRanged&&w.attackEffects?.includes('poison-tooth'));
}
/** The Jaws list the tooth, which is a separate action, and take the poison
 * trait from it: the Strike itself is complete without either. */
export const poisonToothStrike=(a:Combatant,w:WeaponAttack)=>w.id===jaw&&w.attackEffects?.length===1&&owns(a);
export function poisonToothCandidate(a:Combatant,t:Combatant):boolean{
 return owns(a)&&!a.defeated&&a.currentHp>0&&!t.defeated&&t.currentHp>0&&a.side!==t.side&&a.lastStrikeHit?.targetId===t.id&&a.lastStrikeHit.weaponId===jaw&&!t.conditions.some(embeddedTooth)&&!combatActionRestrictions(a,{id:POISON_TOOTH,traits:['poison']}).length&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name));
}
export function poisonToothRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:POISON_TOOTH,targetIds:[targetId]};}
function read(s:readonly Combatant[],id:string,target:string,g:StrikeGeometry){
 const a=s.find(c=>c.id===id),t=s.find(c=>c.id===target),hit=g.immediateFollowupHit;
 if(!a||!t||g.turnOwnerId!==id||!poisonToothCandidate(a,t)||hit?.actorId!==id||hit.targetId!==target||hit.weaponId!==jaw||hit.damageDealt!==true||t.mergedFamiliar||t.companionKind==='eidolon'||s.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return;
 return {a,t,hit};
}
export function createPoisonToothHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 function check(s:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context;
  return c.instance?.mode==='ordinary'&&c.targetIds.length===1&&i.targetId===undefined&&JSON.stringify(i.action.definition)===JSON.stringify(poisonToothDefinition)&&JSON.stringify(i.effect)===JSON.stringify(poisonToothDefinition.effects[0])?read(s,c.actorId,c.targetIds[0],g):undefined;
 }
 return {type:POISON_TOOTH_EFFECT,validate(s,i){return check(s,i)?[]:[{code:'poison-tooth-unavailable',ruleId:i.effect.id,message:'Requires damage from the immediately preceding Jaws Strike'}];},begin(s,i){
 const p=check(s,i);if(!p)throw Error('Poison Tooth unavailable');
 return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,entityId:p.a.id,type:POISON_TOOTH_EFFECT,source,data:{targetId:p.t.id,receiptId:p.hit.receiptId}}]};
 }};
}
export function applyPoisonToothChange(s:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=g&&typeof d.targetId==='string'&&read(s,change.entityId,d.targetId,g);
 if(!p||change.type!==POISON_TOOTH_EFFECT||JSON.stringify(change.source)!==JSON.stringify(source)||Object.keys(d).length!==2||d.receiptId!==p.hit.receiptId)throw Error('Invalid Poison Tooth receipt');
 const working=s.map(c=>c.id===p.a.id?{...c,lastStrikeHit:undefined}:c);
 // The ability itself is poison; do not bypass explicit poison immunity.
 if(p.t.immunities?.some(v=>String(v).toLowerCase()==='poison'))return working;
 const grants=embeddedToothGrants(change.id,p.a.effectiveCreatureTemplate??'none').filter(c=>!explicitConditionImmunity(p.t,c));
 return settleCombatConditionGrants(working,p.t.id,grants);
}
