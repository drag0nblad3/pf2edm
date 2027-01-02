import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {publishedEnemyInnateSizeSpell,publishedInnateSpellFact} from '../../monsterSpells';
import {projectEnemyTemplate} from '../../pf2eRules';
import {validCreatureTemplate,creatureTemplateModifier} from '../core/creatureTemplate';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {spellCastingIssue} from './spellDisruption';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {applySizeSpellPlan,planSizeSpell} from '../combat/sizeEffects';
import {equalJson,isJson} from '../core/predicates';
import type {PreparedAction} from '../core/actionResolver';
import type {InnateCastBinding,InnateCastStock} from './rootInnateCastStart';

export const INNATE_SELF_SIZE='spell:innate-self-size';
export const CREATURE_RESIZE='creature.resize';
const source={id:'spells:wzctak6BxOW8xvFV',kind:'spell' as const,name:'Enlarge'};
const traits=['concentrate','manipulate','polymorph'];
const spell={id:INNATE_SELF_SIZE,traits,isSpellAttack:false};
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function ownedInnateSelfSize(actor:Combatant,encounter:CombatEncounterData){
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||!validCreatureTemplate(actor.effectiveCreatureTemplate))return;
 const fact=publishedInnateSpellFact(root.parentId,'Enlarge (Self Only)'),expected=publishedEnemyInnateSizeSpell(root.parentId,'Enlarge (Self Only)');
 if(!fact||!expected)return;
 const dc=fact.dc+creatureTemplateModifier(actor.effectiveCreatureTemplate);
 const matches=(row:typeof expected)=>equal(JSON.parse(JSON.stringify(row)),{...expected,dc});
 const rows=actor.abilities?.filter(a=>a.name===expected.name)??[];
 const projection=projectEnemyTemplate(actor,encounter);
 if(rows.length!==1||!matches(rows[0])||!projection||projection.placed.compendiumId!==root.parentId||projection.effective.abilities.filter(matches).length!==1)return;
 const frequency:AbilityFrequency={kind:'scope',scope:'day',limit:1};
 return {key:'innate:'+fact.itemId,frequency,dc};
}
function plan(state:readonly Combatant[],actorId:string,g:StrikeGeometry|undefined){
 const actor=state.find(c=>c.id===actorId);
 if(!g||!actor||g.turnOwnerId!==actorId||actor.defeated||actor.currentHp<=0||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||spellCastingIssue(actor,spell,g.tileMap)||rootManipulateReactionIssue(state,actor,{encounter:g.encounter,tileMap:g.tileMap,strike:g}))return;
 const owned=ownedInnateSelfSize(actor,g.encounter);
 const clock={encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds};
 if(!owned||abilityResourceIssue(actor.abilityResources,actor.id,owned.key,owned.frequency,clock))return;
 const size=planSizeSpell(state,actor,[actor.id],'Large',g,{spell:{name:'Enlarge',rank:2,publishedSpellSourceId:source.id},dc:owned.dc});
 if(!size.ok||size.changes.size!==1)return;
 const change=size.changes.get(actor.id)!;
 const data={key:owned.key,encounterId:clock.encounterId,round:clock.round,nowSeconds:clock.nowSeconds??null,x:change.x,y:change.y,zFt:change.zFt,size:change.size};
 return {actor,owned,clock,size,data};
}
export function innateSizeStock(actor:Combatant,g:StrikeGeometry):InnateCastStock|undefined{
 const owned=ownedInnateSelfSize(actor,g.encounter);
 return owned&&{source,key:owned.key,frequency:owned.frequency};
}
export function innateSizeCast(state:readonly Combatant[],action:PreparedAction,g:StrikeGeometry):InnateCastBinding|undefined{
 const c=action.context,a=state.find(p=>p.id===c.actorId),stock=a&&innateSizeStock(a,g);
 if(c.actionId!==INNATE_SELF_SIZE||!stock)return;
 return {spell,stock,cast:{name:'Enlarge',rank:2,dc:ownedInnateSelfSize(a,g.encounter)!.dc},ready:(working,prepared)=>!!plan(working,prepared.context.actorId,g)};
}
export function chooseInnateSelfSize(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 return actor.actionsRemaining>=2&&!!plan(state,actor.id,g);
}
export const innateSelfSizeDefinition:ActionDefinition={id:INNATE_SELF_SIZE,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:INNATE_SELF_SIZE+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:INNATE_SELF_SIZE+':effect',type:CREATURE_RESIZE,data:{mode:'Large'}}]};
export function innateSelfSizeRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:INNATE_SELF_SIZE,targetIds:[]};}
export function createInnateSelfSizeHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const c=i.action.context;
  if(c.targetIds.length||i.targetId!==undefined||!equal(i.action.definition,innateSelfSizeDefinition)||!equal(i.effect,innateSelfSizeDefinition.effects[0])||i.occurrenceId!==JSON.stringify([c.instance?.id,i.effect.id]))return;
  return plan(state,c.actorId,g);
 };
 return {type:CREATURE_RESIZE,validate(state,i){return read(state,i)?[]:[{code:'size-spell-unavailable',ruleId:INNATE_SELF_SIZE,message:'Requires owned daily cast, legal footprint and supported casting state'}];},begin(state,i){
  const p=read(state,i);if(!p)throw Error('Innate size spell unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId,type:CREATURE_RESIZE,entityId:p.actor.id,source,data:p.data}],events:[],trace:[]};
 }};
}
export function applyInnateSelfSizeChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const p=plan(state,change.entityId,g);
 if(!p||!equal(change.source,source)||!equal(change.data,p.data))throw Error('Invalid innate size spell change');
 return applySizeSpellPlan(state,p.size).map(c=>c.id===p.actor.id?{...c,abilityResources:spendAbilityResource(c.abilityResources,c.id,p.owned.key,p.owned.frequency,p.clock)}:c);
}
