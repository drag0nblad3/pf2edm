import type {Combatant,SkillKey} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson} from '../core/predicates';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isDniSpell} from '../../compendium/contentDni';
import {archetypeFocusCasterIndex} from '../spellcasting/archetypeFocusGrants';
import {planCastResources} from './spellCastResources';
import {spellCastingIssue,rollSpellDisruption} from './spellDisruption';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {dieRollerFromRandom} from '../resolution/checks';
import {replaceExclusiveScopedEffect,scopedInventoryIssue} from '../effects/sourceScopedEffects';
import {ENTREAT_SPIRIT,entreatSpiritSkills,entreatSpiritBonus,spiritBondInRange} from './rivethunSpiritBond';
import type {NumericModifier} from '../resolution/modifiers';

const source={id:ENTREAT_SPIRIT,kind:'spell' as const,name:'Entreat Spirit'};
export const ENTREAT_EFFECT='spell.entreat-spirit';
export const entreatDefinitions:ActionDefinition[]=entreatSpiritSkills().map(skill=>({
 id:ENTREAT_SPIRIT+':'+skill,source,automation:'automated',traits:{action:[{id:'concentrate'},{id:'manipulate'}]},
 costs:[{id:ENTREAT_SPIRIT+':'+skill+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[{id:ENTREAT_SPIRIT+':'+skill+':effect',type:ENTREAT_EFFECT,data:{skill}}]
}));
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function entreatRequest(id:string,actorId:string,skill:SkillKey):ActionRequest{
 return {id,actorId,actionId:ENTREAT_SPIRIT+':'+skill,targetIds:[]};
}
function authorized(state:readonly Combatant[],actorId:string,skill:SkillKey,g?:Pick<StrikeGeometry,'turnOwnerId'|'nowSeconds'>){
 const actor=state.find(a=>a.id===actorId);
 if(!g||g.turnOwnerId!==actorId||typeof g.nowSeconds!=='number'||!Number.isSafeInteger(g.nowSeconds)||!actor||actor.side!=='pc'||actor.masterCombatantId||actor.currentHp<=0||cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||hasCondition(actor,'Controlled')||
 !ownedArchetypeGrant(actor,'emissary')||isDniSpell(source.name,source.id)||!entreatSpiritSkills().includes(skill))return;
 const b=actor.daily?.rivethunSpiritBond;
 // The daily record is keyed to the character sheet, not its encounter token.
 // Daily preparation clears the bond, and unobserved off-board creatures or
 // terrain cannot establish current range.
 if(!b||b.kind!=='creature'||b.ownerId!==(actor.sourceCharacterId??actor.id))return;
 const matches=state.filter(a=>a.id!==actorId&&(a.sourceCharacterId??a.id)===b.targetId&&!a.defeated&&a.currentHp>0);
 if(matches.length!==1||!spiritBondInRange({...actor,id:b.ownerId},{day:b.day,nowSeconds:g.nowSeconds},{kind:'creature',targetId:b.targetId,distanceFt:creatureDistanceFt(actor,matches[0])}))return;
 const spells=(actor.focusSpells??[]).filter(s=>s.publishedSpellSourceId===source.id&&s.name===source.name&&s.isFocus&&!s.isCantrip);
 if(spells.length!==1||archetypeFocusCasterIndex(actor,spells[0])===undefined||spellCastingIssue(actor,spells[0]))return;
 const rank=Math.ceil(actor.level/2);
 const cast=planCastResources(actor,{actorId:actor.id,optionKey:'f-'+spells[0].id,rank});
 if(!cast.ok||cast.option.kind!=='focus'||cast.option.spell.publishedSpellSourceId!==source.id||!entreatSpiritBonus(rank))return;
 const inventory=actor.sourceScopedEffects??[];
 if(scopedInventoryIssue(inventory,actor.id)||inventory.filter(e=>e.sourceId===source.id).length>1)return;
 return {actor,cast,rank};
}
export function createEntreatHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const ctx=i.action.context,d=entreatDefinitions.find(d=>d.id===i.action.definition.id);
  if(!d||!same(d,i.action.definition)||!same(d.effects[0],i.effect)||ctx.instance?.mode!=='ordinary'||ctx.targetIds.length!==0)throw Error('Unbound Entreat Spirit');
  const skill=i.effect.data.skill as SkillKey,c=authorized(state,ctx.actorId,skill,g);
  if(!c)throw Error('Requires an owned focus spell, available Focus Point, and a verified living bonded creature within one mile');
  return {ctx,skill,c};
 }
 return {type:ENTREAT_EFFECT,validate(state,i){try{check(state,i);return [];}catch(e){return [{code:'entreat-unavailable',ruleId:i.effect.id,message:String(e),source}];}},
 begin(state,i,random){const {ctx,skill,c}=check(state,i);
  const disruption=rollSpellDisruption(c.actor,c.cast.spell,dieRollerFromRandom(random),true);
  return {status:'continue',changes:[{id:i.occurrenceId,type:ENTREAT_EFFECT,entityId:ctx.actorId,source,data:{skill,instanceId:ctx.instance!.id,natural:disruption.natural,success:disruption.success}}],events:[],trace:[]};
 }};
}
export function applyEntreatChange(state:readonly Combatant[],change:StateChange,g?:Pick<StrikeGeometry,'turnOwnerId'|'nowSeconds'>):Combatant[]{
 const {skill,instanceId,natural,success}=change.data;
 const c=typeof skill==='string'?authorized(state,change.entityId,skill as SkillKey,g):undefined;
 if(!c||typeof instanceId!=='string'||change.type!==ENTREAT_EFFECT||!same(change.source,source)||Object.keys(change.data).length!==4||change.id!==JSON.stringify([instanceId,ENTREAT_SPIRIT+':'+skill+':effect'])||!(natural===null||typeof natural==='number'&&Number.isInteger(natural)&&natural>=1&&natural<=20))throw Error('Invalid Entreat Spirit receipt');
 const result=rollSpellDisruption(c.actor,c.cast.spell,()=>{if(typeof natural!=='number')throw Error('Missing disruption die');return natural;},true);
 if(result.natural!==natural||result.success!==success)throw Error('Invalid Entreat Spirit disruption result');
 return state.map(a=>a.id!==c.actor.id?a:{...a,...c.cast.resources,...(success?{sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,source.id,{targetId:a.id,option:JSON.stringify([skill,c.rank]),duration:{kind:'turns',actorId:a.id,boundary:'start',remaining:10}})}:{})});
}
function active(actor:Combatant){
 if(!ownedArchetypeGrant(actor,'emissary')||isDniSpell(source.name,source.id))return;
 const inventory=actor.sourceScopedEffects??[];
 if(scopedInventoryIssue(inventory,actor.id))return;
 const rows=inventory.filter(e=>e.sourceId===source.id);
 if(rows.length!==1)return;
 const e=rows[0],d=e.duration;
 if(e.targetId!==actor.id||d.kind!=='turns'||d.actorId!==actor.id||d.boundary!=='start'||d.remaining<1||d.remaining>10)return;
 try{const v=JSON.parse(e.option);
  if(!Array.isArray(v)||v.length!==2||!entreatSpiritSkills().includes(v[0])||!Number.isSafeInteger(v[1])||v[1]!==Math.ceil(actor.level/2))return;
  return {skill:v[0] as SkillKey,value:entreatSpiritBonus(v[1])};
 }catch{return;}
}
export function entreatSkillModifiers(actor:Combatant,skill:SkillKey):NumericModifier[]{
 const effect=active(actor);
 return effect?.skill===skill?[{source:source.name,type:'status',value:effect.value}]:[];
}
export function entreatSaveModifiers(actor:Combatant,traits?:readonly string[]):NumericModifier[]{
 const effect=active(actor);
 return effect&&traits?.some(t=>['curse','death','emotion','fear'].includes(t.trim().toLowerCase()))?[{source:source.name,type:'status',value:effect.value}]:[];
}
