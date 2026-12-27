import {applyCombatConditionGrants} from './combatConditionGrants';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant,ConditionName} from '../../../types/pf2e';
import {cannotAct,removeCondition} from '../../combatEngine';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {witchPatron} from './witchPatrons';
import {hasConditionSustainClock} from '../effects/durations';

const supported=new Set([
 'Spinner of Threads','The Inscribed One','The Resentment','Faith’s Flamekeeper','Starless Shadow',
 'Silence in Snow','Wilding Steward','Devourer of Decay','Ripple in the Deep','Whisper of Wings',
 'Choir Politic','Paradox of Opposites','The Unseen Broker',
]);
const negativeTimed=new Set<ConditionName>([
 'Off-Guard','Frightened','Prone','Grabbed','Restrained','Sickened','Slowed','Stunned','Clumsy','Enfeebled','Dazzled',
 'Disarmed','Blinded','Confused','Controlled','Deafened','Doomed','Drained','Fascinated','Fatigued','Fleeing',
 'Immobilized','Paralyzed','Petrified','Stupefied','Unconscious','Encumbered','Frostbite Weakness','Chilling Spray','Baned',
]);
function livePatron(state:readonly Combatant[],casterId:string){
 const caster=state.find(c=>c.id===casterId);
 if(!caster||caster.className?.toLowerCase()!=='witch'||cannotAct(caster))return;
 const patron=witchPatron(caster.playerSubclass);
 if(!patron||!supported.has(patron.name))return;
 const familiar=state.find(c=>c.masterCombatantId===casterId&&c.companionKind==='familiar'&&!cannotAct(c));
 if(!familiar)return;
 return {caster,patron,familiar};
}
/** Opens an optional post-effect selection following a successful Cast or Sustain.
 * A new paid action or turn end closes the selection. It never renews the
 * once-per-round entitlement, even when multiple hexes are sustained. */
export function openWitchPatronTrigger(state:Combatant[],casterId:string,round:number):Combatant[]{
 const live=livePatron(state,casterId);
 if(!live||live.caster.witchPatronUsedRound===round)return state;
 return state.map(c=>c.id===casterId?{...c,witchPatronTriggerRound:round}:c);
}
export type PatronBenefit=
 |'luck-bonus'|'luck-penalty'|'flowing-script'|'ongoing-misery'|'restored-spirit'|'stalking-night'
 |'freezing-rime'|'keen-senses'|'parasitic-might'|'overwhelming-tides'|'nimble-flight'
 |'bolstering-aid'|'paired-perplexity'|'enticing-negotiation';
export interface PatronVisibility {
 concealedToEnemy?:(familiar:Combatant,enemy:Combatant)=>boolean;
 encounterId?:string;
 gridWidth?:number;
 gridHeight?:number;
 roll?:()=>number;
}
export interface PatronChoice { targetId:string; targetName:string; benefit:PatronBenefit; conditionIndex?:number; conditionName?:ConditionName }
export function witchPatronChoices(state:readonly Combatant[],casterId:string,round:number,visibility?:PatronVisibility):PatronChoice[]{
 const live=livePatron(state,casterId);
 if(!live||live.caster.witchPatronUsedRound===round||live.caster.witchPatronTriggerRound!==round)return [];
 const {patron,familiar}=live;
 const nearby=(maxFt:number)=>state.filter(c=>!c.defeated&&!c.mergedFamiliar&&(familiar.mergedFamiliar?c.id===casterId:creatureDistanceFt(familiar,c)<=maxFt));
 const choice=(c:Combatant,benefit:PatronBenefit)=>({targetId:c.id,targetName:c.name,benefit});
 if(patron.name==='Spinner of Threads')return nearby(15).flatMap(c=>[choice(c,'luck-bonus'),choice(c,'luck-penalty')]);
 if(patron.name==='The Inscribed One')return familiar.mergedFamiliar?[]:[choice(familiar,'flowing-script')];
 if(patron.name==='Faith’s Flamekeeper')return nearby(15).filter(c=>c.side===live.caster.side).map(c=>choice(c,'restored-spirit'));
 if(patron.name==='Starless Shadow')return nearby(5).filter(c=>c.side==='enemy'&&visibility?.concealedToEnemy?.(familiar,c)&&!c.immunities?.some(i=>['fear','mental','frightened'].includes(i.toLowerCase()))).map(c=>choice(c,'stalking-night'));
 if(patron.name==='Silence in Snow')return familiar.mergedFamiliar?[]:[choice(familiar,'freezing-rime')];
 if(patron.name==='Wilding Steward')return [choice(familiar,'keen-senses')];
 if(patron.name==='Devourer of Decay')return nearby(15).filter(c=>c.id!==familiar.id&&c.currentHp*2<c.maxHp&&!c.immunities?.some(i=>i.toLowerCase()==='sickened')).map(c=>choice(c,'parasitic-might'));
 if(patron.name==='Ripple in the Deep')return familiar.mergedFamiliar?[]:nearby(10).filter(c=>c.id!==familiar.id).map(c=>choice(c,'overwhelming-tides'));
 if(patron.name==='Whisper of Wings')return familiar.mergedFamiliar?[]:[choice(familiar,'nimble-flight')];
 if(patron.name==='Choir Politic')return nearby(5).filter(c=>c.side===live.caster.side&&c.id!==familiar.id).map(c=>choice(c,'bolstering-aid'));
 if(patron.name==='Paradox of Opposites')return nearby(20).filter(c=>!c.immunities?.some(i=>['visual','stupefied'].includes(i.toLowerCase()))).map(c=>choice(c,'paired-perplexity'));
 if(patron.name==='The Unseen Broker')return nearby(10).filter(c=>c.side==='enemy').map(c=>choice(c,'enticing-negotiation'));
 // Paizo Player Core spring 2026 errata: choose one timed negative
 // condition, and extend each case at most once. A sustained cast's
 // per-condition extension is not a fixed-duration increment; do not corrupt
 // its shared clock while that interaction awaits a reviewed policy.
 return nearby(15).filter(c=>!c.immunities?.some(i=>['curse','curses'].includes(i.toLowerCase()))).flatMap(c=>c.conditions.flatMap((k,conditionIndex)=>
  negativeTimed.has(k.name)&&(k.durationRounds??0)>0&&!k.miseryExtended&&!hasConditionSustainClock(k)?
   [{...choice(c,'ongoing-misery'),conditionIndex,conditionName:k.name}]:[]));
}
export function planWitchPatronBenefit(state:readonly Combatant[],casterId:string,turnOwnerId:string,round:number,targetId:string,benefit:PatronBenefit,conditionIndex?:number,visibility?:PatronVisibility):Combatant[]|null{
 const live=livePatron(state,casterId);
 if(!live||casterId!==turnOwnerId||!witchPatronChoices(state,casterId,round,visibility).some(c=>c.targetId===targetId&&c.benefit===benefit&&c.conditionIndex===conditionIndex))return null;
 const {caster,familiar}=live;
 const rimeGrant=benefit==='freezing-rime'?(() => {
  const w=visibility?.gridWidth??99,h=visibility?.gridHeight??99,cells:{x:number;y:number;elevationFt:number}[]=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const x=familiar.x+dx,y=familiar.y+dy;
   if(x>=0&&y>=0&&x<w&&y<h)cells.push({x,y,elevationFt:familiar.zFt??0});
  }
  return {
   id:`freezing-rime:${casterId}:${round}`,
   sourceId:'class-features:9c57R18pfgfqlBCD',
   originId:casterId,
   encounterId:visibility?.encounterId??'combat',
   cells,
   difficult:true,
   duration:{kind:'turns' as const,actorId:casterId,boundary:'start' as const,remaining:1},
  };
 })():undefined;
 return state.map(c=>{
  if(c.id===casterId){
   c={...c,witchPatronUsedRound:round,witchPatronTriggerRound:undefined,...(rimeGrant?{temporaryTerrain:[...(c.temporaryTerrain??[]).filter(t=>t.sourceId!=='class-features:9c57R18pfgfqlBCD'),rimeGrant]}:{})};
  }
  if(c.id!==targetId||benefit==='freezing-rime')return c;
  if(benefit==='ongoing-misery')return {...c,conditions:c.conditions.map((k,i)=>i===conditionIndex?{...k,durationRounds:k.durationRounds!+1,miseryExtended:true}:k)};
  if(benefit==='restored-spirit'){
   const value=2+Math.floor(caster.level/2);
   const source='restored-spirit:'+casterId;
   if(value<c.tempHp||value===c.tempHp&&c.temporaryHpSource!==source)return c;
   const condition={name:'Familiar Restored Spirit' as const,value,sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start' as const};
   return applyCombatConditionGrants({...grantCombatTemporaryHp(c,value,source,true,{name:condition.name,sourceId:casterId}),conditions:removeCondition(c.conditions,condition.name)},[condition]);
  }
  if(benefit==='stalking-night')return applyCombatConditionGrants(c,[{name:'Frightened',value:1}]);
  if(benefit==='keen-senses')return applyCombatConditionGrants(c,[{name:'Familiar Keen Senses',value:60,refreshValue:'replace',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
  if(benefit==='nimble-flight')return applyCombatConditionGrants(c,[{name:'Familiar Nimble Flight',value:15,refreshValue:'replace',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
  if(benefit==='bolstering-aid')return applyCombatConditionGrants(c,[{name:'Familiar Bolstering Aid',value:2,refreshValue:'replace',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
  if(benefit==='paired-perplexity')return applyCombatConditionGrants(c,[{name:'Stupefied',value:1,sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
  if(benefit==='enticing-negotiation')return applyCombatConditionGrants(c,[{name:'Off-Guard',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
  if(benefit==='overwhelming-tides'){
   const dx=Math.sign(c.x-familiar.x),dy=Math.sign(c.y-familiar.y);
   const nx=Math.max(0,Math.min((visibility?.gridWidth??99)-1,c.x+(dx===0&&dy===0?1:dx)));
   const ny=Math.max(0,Math.min((visibility?.gridHeight??99)-1,c.y+dy));
   return {...c,x:nx,y:ny};
  }
  if(benefit==='parasitic-might'){
   const dc=caster.spellcasters?.[0]?.spellDC??(10+caster.level+4);
   const natural=(visibility?.roll??(()=>10))();
   const save=resolveRolledEffectSave(c,'fortitude',natural,dc);
   return save.degree==='failure'||save.degree==='criticalFailure'?applyCombatConditionGrants(c,[{name:'Sickened',value:1,sourceId:casterId,spellDC:dc}]):c;
  }
  const name:ConditionName=benefit==='flowing-script'?'Familiar Flowing Script':benefit==='luck-bonus'?'Familiar Luck Bonus':'Familiar Luck Penalty';
  return applyCombatConditionGrants(c,[{name,value:1,refreshValue:'replace',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
 });
}
