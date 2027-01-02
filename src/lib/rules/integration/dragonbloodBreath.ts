import type {Combatant,CombatEncounterData,GridTile,SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {allowedExemplars,resolveVersatileChoices} from '../../versatileHeritageChoices';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {submergedWaterFootprint} from '../combat/waterMovement';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {resolveSpellDC} from './spellChecks';
import {getAreaCoverBonus} from '../../combatEngine';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock} from './abilityResources';
import {ANCESTRY_AREA_POWERS,ancestryAreaPower,areaPowerModes} from './ancestryAreaPowers';
import {timedActionReady} from './timedActionCooldown';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {DRAGONBLOOD_BREATH_KEY as breathKey,DRAGONBLOOD_BREATH_FREQUENCY as breathFrequency} from './ancestryAuthority';
export function dragonbloodBreathSpec(a:Combatant){
 if(!ownsAncestryFeat(a,'dragonblood','Breath of the Dragon (Dragonblood)'))return;
 const choice=resolveVersatileChoices(a.playerHeritage??'',a.feats??[],a.versatileChoices).choices.exemplar;
 const e=allowedExemplars(a.feats??[]).find(x=>x.dragon===choice);
 if(!e||!['cone','line'].includes(e.shape)||!['reflex','will','fortitude'].includes(e.save))return;
 const dc=Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
 if(!Number.isFinite(dc)||dc<=0)return;
 const formidable=ownsPublishedFeat(a,'feats:gnDQSlSVh6KCnq8t',['Ancestry']);
 return {damageType:e.damageType,save:e.save as 'reflex'|'will'|'fortitude',shape:e.shape,range:(e.shape==='cone'?15:30)*(formidable?2:1),die:formidable?6:4,dice:Math.ceil(a.level/2),dc,traits:['magical',e.damageType].filter(t=>!['bludgeoning','piercing','slashing'].includes(t))};
}
export function canDragonbloodBreath(a:Combatant,round:number,encounterId:string){
 return !!dragonbloodBreathSpec(a)&&!abilityResourceIssue(a.abilityResources,a.id,breathKey,breathFrequency,{encounterId,round})&&!cannotAct(a)&&!hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing')&&!combatActionRestrictions(a,{id:'dragonblood:breath',traits:['magical']}).length;
}
export function planDragonbloodBreath(state:readonly Combatant[],actorId:string,ownerId:string,round:number,aim:{x:number;y:number},encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const a=state.find(x=>x.id===actorId);
 if(!a||a.id!==ownerId||!canDragonbloodBreath(a,round,encounter.id))return;
 const spec=dragonbloodBreathSpec(a)!;
 const area=resolveSpellArea({targetType:spec.shape==='cone'?'aoeCone':'aoeLine',rangeFt:spec.range,areaRadiusFt:spec.range},a,aim,spec.range,encounter,tiles);
 if(!area?.cells.size)return;
 const debit=planCombatActionDebit(state,a.id,2);if(!debit)return;
 const clock:AbilityClock={encounterId:encounter.id,round};
 return {spec,area,debit,clock,targets:spellAreaTargets(area,state,a.id).map(t=>({id:t.id,cover:spec.save==='reflex'?getAreaCoverBonus(t,a.x,a.y,tiles):0}))};
}
export function spendDragonbloodBreath(state:readonly Combatant[],plan:NonNullable<ReturnType<typeof planDragonbloodBreath>>,round:number,recharge:number){
 const actor=state.find(c=>c.id===plan.debit.actorId);
 if(!actor||plan.clock.round!==round||!canDragonbloodBreath(actor,round,plan.clock.encounterId))throw Error('Breath unavailable');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,breathKey,breathFrequency,plan.clock,recharge);
 return applyCombatActionDebit(state,plan.debit).map(c=>c.id===actor.id?{...c,abilityResources}:c);
}

/** Breaths that an ancestry feat gives. Each is an ordinary save activity: the
 * shared area aim, saves, damage and recharge play it. A row says only what the
 * feat's text makes depend on the heritage or its draconic benefactor. */
export const KOBOLD_BREATH='feats:PPUNMjRLQYnmwQvF',DRAGONET_BREATH='feats:RaqjaXp2miOq4Bis';
/** Inhale, Exhale! (one action) only matters when the breath is the next action, so the two are used together. */
const INHALE='feats:FrHsGqUvq6GrugC4';
export const ancestryBreathIds:readonly string[]=[KOBOLD_BREATH,DRAGONET_BREATH,INHALE,...Object.keys(ANCESTRY_AREA_POWERS)];
/** Breath Unleashed: a bigger Kobold Breath that then cannot be used for an hour, whatever would recharge it. */
export const UNLEASHED='feats:BaVO8UU5ZkL8OZZj';
export const ancestryBreathModes=(a:Combatant,id:string)=>id===KOBOLD_BREATH&&ownsPublishedFeat(a,UNLEASHED,['Ancestry'])?
 [{key:'unleashed',label:'Breath Unleashed: d8s, twice the area, then none for 1 hour'},{key:'plain',label:'Kobold Breath'}]:areaPowerModes(id);
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
interface Breath {shape:'cone'|'line';feet:number;save:SaveKey;/** Without one, a failed save stupefies. */damageType?:string;silver?:true;traits:readonly string[]}
const basic:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const physical=['bludgeoning','piercing','slashing'];
const lower=(s:string|undefined)=>(s??'').trim().toLowerCase();
function breathOf(a:Combatant,id:string,tiles?:Map<string,GridTile>):Breath|string{
 if(id===KOBOLD_BREATH){
  const b=a.versatileChoices?.koboldBreathBenefactor;
  if(lower(a.playerHeritage)!=='dragonscaled kobold')return 'Kobold Breath needs the dragonscaled kobold heritage.';
  if(!b)return 'Choose a draconic benefactor for Kobold Breath on the character sheet first.';
  return {shape:b.shape==='line'?'line':'cone',feet:b.shape==='line'?30:15,save:b.save as SaveKey,damageType:b.damageType,traits:['magical',b.tradition,...(physical.includes(b.damageType)?[]:[b.damageType])]};
 }
 const heritage=lower(a.playerHeritage);
 if(heritage.includes('fey'))return {shape:'cone',feet:15,save:'fortitude',traits:['arcane','poison']};
 if(heritage.includes('homing'))return {shape:'line',feet:30,save:'reflex',damageType:'acid',traits:['acid']};
 if(heritage.includes('house'))return {shape:'cone',feet:15,save:'will',damageType:'mental',silver:true,traits:['arcane','mental']};
 if(heritage.includes('tidepool'))return !!tiles&&submergedWaterFootprint(a,tiles)?{shape:'cone',feet:20,save:'reflex',damageType:'fire',traits:['fire','water']}:{shape:'line',feet:15,save:'reflex',damageType:'fire',traits:['fire']};
 return 'This heritage’s breath changes luck, which has no automatic rule yet.';
}
/** The breath as its owner can use it now, or why not. */
export function ancestryBreath(a:Combatant,chosen:string,clock:AbilityClock,tiles?:Map<string,GridTile>,mode?:string):OwnedSaveAbility|string{
 if(ANCESTRY_AREA_POWERS[chosen])return ancestryAreaPower(a,chosen,clock,tiles,mode);
 const inhaled=chosen===INHALE,id=inhaled?DRAGONET_BREATH:chosen;
 if(inhaled&&!ownsPublishedFeat(a,INHALE,['Ancestry']))return 'Inhale, Exhale! requires the feat.';
 const [trait,name]=id===KOBOLD_BREATH?['kobold','Kobold Breath']:['dragonet','Dragonet Breath'];
 if(!ancestryBreathIds.includes(id)||a.side!=='pc'||a.masterCombatantId||!a.playerAncestry||!a.playerHeritage||!matchesAncestryFeat([trait],a.playerAncestry,a.playerHeritage)||
  !ownedFixedAncestrySource(a.feats??[],a.level,{feat:name,sourceId:id},revision))return name+' requires the feat.';
 const breath=breathOf(a,id,tiles);
 if(typeof breath==='string')return breath;
 const unleashed=id===KOBOLD_BREATH&&mode==='unleashed'&&ownsPublishedFeat(a,UNLEASHED,['Ancestry']);
 const feet=breath.feet*(unleashed?2:1)+(inhaled?5:0),dice=Math.ceil(a.level/2)+(inhaled?1:0);
 if(cannotAct(a)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||combatActionRestrictions(a,{id,traits:[...breath.traits]}).length)return "You can't use "+name+' now.';
 if(id===KOBOLD_BREATH&&!timedActionReady(a,UNLEASHED,clock,3600)||abilityResourceIssue(a.abilityResources,a.id,id,breathFrequency,clock))return name+' is recharging.';
 const dc=Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
 if(!Number.isSafeInteger(dc)||dc<=0)return name+' needs a class DC or spell DC.';
 const stupefied:SpellSaveOutcomes['failure']={damageMultiplier:0,conditions:[{name:'Stupefied',value:1,durationRounds:1}]},none:SpellSaveOutcomes['success']={damageMultiplier:0,conditions:[]};
 return {owner:'player',id,source:{id,kind:'feat',name},frequency:breathFrequency,actions:inhaled?3:2,traits:[...breath.traits],save:breath.save,dc,magical:breath.traits.some(t=>['magical','arcane'].includes(t)),
  target:{kind:'area',shape:breath.shape,rangeFt:feet,sizeFt:feet,includeOrigin:false},
  ...(unleashed?{spendFeat:{key:UNLEASHED,seconds:3600}}:{}),
  ...(breath.silver?{countsAsSilver:true as const}:{}),
  damage:breath.damageType?[{formula:dice+(unleashed?'d8':'d4'),type:breath.damageType}]:[],outcomes:breath.damageType?basic:{criticalSuccess:none,success:none,failure:stupefied,criticalFailure:stupefied}};
}
