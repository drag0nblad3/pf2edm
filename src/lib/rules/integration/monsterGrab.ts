import type {Combatant,WeaponAttack,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity} from './creatureImmunity';
import {cannotAct} from '../combat/conditionState';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {getEffectiveSkill,getEffectiveSave} from '../combat/statistics';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';

export const MONSTER_GRAB='creature:reviewed-grab';
const source={id:MONSTER_GRAB,kind:'creature' as const,name:'Grab'};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned ORC actor and exact melee occurrences, not arbitrary "grab" labels.
const profiles={
 dwi92HM5kiYhFz8W:{parent:'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',name:'Fist',reach:5,attack:16,dice:1,die:8,bonus:10,type:'bludgeoning',traits:['agile','unarmed']},
 '16mvgME2H3Zp8aMW':{parent:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',name:'Jaws',reach:10,attack:12,dice:1,die:10,bonus:5,type:'piercing',traits:['reach-10','unarmed']},
 YLkCTcdR9HdGTGIc:{parent:'pathfinder-monster-core-2:QAa0xdLT9cBxw2zh',name:'Jaws',reach:5,attack:13,dice:2,die:6,bonus:7,type:'bludgeoning',traits:['unarmed']},
 B9C716BDIWeqDrLI:{parent:'pathfinder-monster-core:H7z7VHzlHlEFev1r',name:'Jaws',reach:5,attack:11,dice:1,die:12,bonus:7,type:'piercing',traits:['unarmed']},
 QUcIjJglRfQBcSRB:{parent:'pathfinder-monster-core:WamGnH8v0QHz8NFr',name:'Jaws',reach:10,attack:15,dice:2,die:6,bonus:8,type:'piercing',traits:['reach-10','unarmed']},
 XUM2GwLpvy7pxzQZ:{parent:'pathfinder-monster-core-2:vYpuSMLX0yQSDyFn',name:'Tentacle',reach:10,attack:14,dice:2,die:8,bonus:4,type:'bludgeoning',traits:['finesse','reach-10','sweep']},
} as const;
export const isReviewedGrabRoot=(id:string)=>Object.values(profiles).some(p=>p.parent===id);
export const isReviewedGrabWeapon=(id:string)=>Object.prototype.hasOwnProperty.call(profiles,id);
export function reviewedGrabWeapon(a:Combatant,w:WeaponAttack):boolean{
 if(!isReviewedGrabWeapon(w.id))return false;
 const p=profiles[w.id as keyof typeof profiles],r=a.monsterSaveRoot,delta=w.attackBonus-p.attack;
 return a.side==='enemy'&&r?.parentId===p.parent&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId&&
 a.abilities?.filter(v=>v.name==='Grab').length===1&&a.abilities.some(v=>v.name==='Grab'&&v.type==='manual'&&v.actions===1&&v.traits?.length===0&&v.description==='Published rule (manual unless separately automated): [Reference: Grab]')&&
 a.weapons.filter(v=>v.id===w.id).length===1&&w.name===p.name&&!w.isRanged&&w.reachFt===p.reach&&w.reload===0&&[-2,0,2].includes(delta)&&w.damageBonus===p.bonus+delta&&w.damageDice===p.dice&&w.damageDie===p.die&&w.damageType===p.type&&w.traits.length===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&(w.id==='16mvgME2H3Zp8aMW'?w.attackEffects?.length===2&&w.attackEffects.includes('grab')&&w.attackEffects.includes('knockdown'):w.attackEffects?.length===1&&w.attackEffects[0]==='grab')&&!w.propertyRunes.length&&w.damageComponents?.length===1&&w.damageComponents[0].formula===p.dice+'d'+p.die+'+'+p.bonus&&w.damageComponents[0].type===p.type&&!w.damageComponents[0].category;
}
export const MORAY_JAWS='QUcIjJglRfQBcSRB';
const pharyngealText="Published rule (manual unless separately automated): Requirements The giant moray eel has a creature @UUID[Compendium.pf2e.conditionitems.Item.Grabbed] in its jaws Effect The giant moray eel uses its second set of jaws to pull the prey into its gullet. The eel deals @Damage[(1d6+4)[piercing]] damage to the grabbed creature and gains a +2 circumstance bonus to its Swallow Whole attempts and to the DC for the creature to [[/act escape]]. This effect ends if the target Escapes or the giant moray eel Swallows it Whole.";
/** Pinned Monster Core occurrence sIfVG6GaZyAaZ3xW. */
export function reviewedMorayPharyngealJaws(a:Combatant):WeaponAttack|undefined{
 const w=a.weapons?.find(v=>v.id===MORAY_JAWS);
 return w&&reviewedGrabWeapon(a,w)&&a.abilities?.filter(v=>v.name==='Pharyngeal Jaws').length===1&&a.abilities.some(v=>v.name==='Pharyngeal Jaws'&&v.type==='manual'&&v.actions===2&&v.traits?.length===0&&v.description.replace(/\s+/g,' ')===pharyngealText)?w:undefined;
}
export function pharyngealJawsBonus(a:Combatant|undefined,t:Combatant):number{
 if(!a||a.defeated||a.currentHp<=0||!reviewedMorayPharyngealJaws(a)||t.side==='enemy')return 0;
 const rows=t.conditions?.filter(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===a.id);
 return rows?.length===1&&rows[0].pharyngealJaws===true&&rows[0].expiresOnId===a.id&&rows[0].expiresAt==='end'&&[1,2].includes(rows[0].durationRounds??0)?2:0;
}
/** Validate persisted marker ownership; duration is the underlying hold clock. */
export function pharyngealJawsCheckpointIssue(state:readonly Combatant[]):string|undefined{
 for(const t of state)for(const c of t.conditions??[]){
  if(c.pharyngealJaws===undefined)continue;
  const a=state.find(v=>v.id===c.sourceId);
  if(c.pharyngealJaws!==true||(c.name!=='Grabbed'&&c.name!=='Restrained')||pharyngealJawsBonus(a,t)!==2)return 'Invalid Pharyngeal Jaws hold';
 }
}
const held=(c:Combatant)=>c.conditions.filter(v=>v.name==='Grabbed'||v.name==='Restrained');
const ownHold=(a:Combatant,t:Combatant)=>held(t).find(v=>v.sourceId===a.id);
/** Incapacitated/dead reviewed holders cannot maintain their grip. Only
 * remove conditions with the exact acquired holder's ID and hold clock. */
export function releaseDefeatedMonsterHolds(state:Combatant[]):Combatant[]{
 const sources=new Set(state.filter(a=>a.side==='enemy'&&(a.defeated||a.currentHp<=0)&&a.weapons?.some(w=>reviewedGrabWeapon(a,w))).map(a=>a.id));
 if(!sources.size)return state;
 return state.map(t=>{const conditions=t.conditions.filter(c=>!((c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId&&sources.has(c.sourceId)&&c.expiresOnId===c.sourceId&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0)));return conditions.length===t.conditions.length?t:{...t,conditions};});
}
/** Reconcile only previously acquired, exact reviewed hold records after a
 * committed placement or condition change. This does not authorize forced
 * movement or roll its Immobilized defense check. */
export function reconcileReviewedMonsterHolds(before:readonly Combatant[],after:Combatant[]):Combatant[]{
 const sources=new Map<string,{old:Combatant;now:Combatant;weapon:WeaponAttack}>();
 for(const now of after){
  if(now.side!=='enemy')continue;
  const old=before.find(c=>c.id===now.id),weapon=now.weapons?.find(w=>reviewedGrabWeapon(now,w));
  if(old&&weapon)sources.set(now.id,{old,now,weapon});
 }
 if(!sources.size)return after;
 const moved=(a:Combatant,b:Combatant)=>a.x!==b.x||a.y!==b.y||a.zFt!==b.zFt;
 let changed=false;
 const next=after.map(t=>{
  const oldTarget=before.find(c=>c.id===t.id);
  if(!oldTarget)return t;
  const conditions=t.conditions?.filter(c=>{
   if((c.name!=='Grabbed'&&c.name!=='Restrained')||!c.sourceId||c.expiresOnId!==c.sourceId||c.expiresAt!=='end'||![1,2].includes(c.durationRounds??0))return true;
   const holder=sources.get(c.sourceId);
   if(!holder||!oldTarget.conditions?.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===c.sourceId&&k.expiresOnId===c.sourceId&&k.expiresAt==='end'&&[1,2].includes(k.durationRounds??0)))return true;
   const {old,now,weapon}=holder;
   if(now.defeated||now.currentHp<=0||now.conditions.some(k=>k.name==='Unconscious'||k.name==='Dying')||moved(old,now))return false;
   return !moved(oldTarget,t)||withinCreatureReach(now,t,meleeReachFt(now,weapon));
  });
  if(!conditions||conditions.length===t.conditions.length)return t;
  changed=true;return {...t,conditions};
 });
 return changed?next:after;
}
function readGrab(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||a.id!==g.turnOwnerId||a.side!=='enemy'||t.side==='enemy'||cannotAct(a)||t.defeated||t.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return;
 if(a.zFt!==t.zFt||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon')||creatureSizeRank(t.size)>creatureSizeRank(a.size)+1)return;
 const existing=ownHold(a,t);
 // Initial Grab attempts a subordinate Grapple; renewal and subsequent held-target
 // effects do not. Do not inherit the Attack restriction for an existing grip.
 if(combatActionRestrictions(a,existing?{id:MONSTER_GRAB,traits:[]}:{id:'grapple',traits:['attack']}).length||(!existing&&!Number.isFinite(a.skills.athletics)))return;
 if(held(t).length>(existing?1:0)||state.some(c=>c.id!==t.id&&ownHold(a,c)))return;
 const w=existing?a.weapons?.find(v=>reviewedGrabWeapon(a,v)):a.weapons?.find(v=>v.id===a.lastStrikeHit?.weaponId&&a.lastStrikeHit?.targetId===t.id&&reviewedGrabWeapon(a,v));
 if(!w||!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked||explicitConditionImmunity(t,{name:'Grabbed'})||explicitConditionImmunity(t,{name:'Restrained'}))return;
 // A renewal is valid only for our own unexpired, exact duration record.
 if(existing&&(![1,2].includes(existing.durationRounds??0)||existing.expiresOnId!==a.id||existing.expiresAt!=='end'))return;
 return {a,t,w,existing};
}
/** Reuse the reviewed Grab geometry and ownership for subsequent abilities.
 * A valid hold is independent of a preceding Strike once established. */
export function reviewedHeldTarget(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const p=readGrab(state,actorId,targetId,g);return p?.existing?p:undefined;
}
export function monsterGrabIssue(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry):string|undefined{
 return readGrab(state,actorId,targetId,g)?undefined:'Requires exact Grab source, preceding hit or existing hold, and legal same-plane target';
}
export function chooseGrabRenewal(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<1)return;
 return state.find(t=>ownHold(a,t)?.durationRounds===1&&!monsterGrabIssue(state,a.id,t.id,g))?.id;
}
export const monsterGrabDefinition:ActionDefinition={id:MONSTER_GRAB,source,automation:'automated',traits:{action:[]},costs:[{id:MONSTER_GRAB+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:MONSTER_GRAB+':effect',type:MONSTER_GRAB,data:{}}]};
export function monsterGrabRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MONSTER_GRAB,targetIds:[targetId]};}
export function applyMonsterGrab(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId),w=a?.weapons?.find(v=>v.id===d.weaponId);
 if(change.type!=='monster.grab'||change.source.id!==MONSTER_GRAB||!a||!t||!w||!reviewedGrabWeapon(a,w)||typeof d.renew!=='boolean'||!['success','criticalSuccess','failure','criticalFailure','flatFailure'].includes(String(d.degree)))throw Error('Invalid Grab delta');
 const old=ownHold(a,t);
 if(d.renew?(!old||d.degree!=='success'):!!old||a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit?.weaponId!==w.id)throw Error('Stale Grab occurrence');
 const success=d.degree==='success'||d.degree==='criticalSuccess';
 const condition:ConditionInstance={name:old?.name??(d.degree==='criticalSuccess'?'Restrained':'Grabbed'),sourceId:a.id,holdingReachFt:meleeReachFt(a,w),durationRounds:2,expiresOnId:a.id,expiresAt:'end',...(old&&pharyngealJawsBonus(a,t)===2?{pharyngealJaws:true as const}:{})};
 return state.map(c=>c.id===a.id?{...c,lastStrikeHit:undefined}:c.id===t.id&&success?{...c,conditions:[...c.conditions.filter(v=>v!==old),condition]}:c);
}
export function createMonsterGrabHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>readGrab(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 return {type:MONSTER_GRAB,validate(state,i){return read(state,i)?[]:[{code:'grab-unavailable',ruleId:MONSTER_GRAB,message:'Reviewed Grab requires a hit or existing hold',source}];},
 begin(state,i,random){
  const p=read(state,i);if(!p)throw Error('Grab unavailable');
  const {a,t,w,existing}=p,roll=dieRollerFromRandom(random),events:RuleEvent[]=[];
  let degree:string='success';
  if(!existing){
   const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
   const flat=visibility.flatCheckDC?resolveFlatCheck(visibility.flatCheckDC,roll):undefined;
   const natural=flat&&!flat.success?0:roll(20),dc=10+getEffectiveSave(t,'fortitude'),total=natural+getEffectiveSkill(a,'athletics');
   degree=natural?evaluateCheckDegree(natural,total,dc):'flatFailure';
   events.push({id:i.occurrenceId+':check',type:natural?'check.degree':'check.after',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:MONSTER_GRAB,targetIds:[t.id],data:natural?{degree,natural,total,dc}:{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false}});
  }
  return {status:'continue',changes:[{id:i.occurrenceId+':result',type:'monster.grab',entityId:a.id,source,data:{targetId:t.id,weaponId:w.id,degree,renew:!!existing}}],events,trace:[{phase:'effect',ruleId:MONSTER_GRAB,outcome:'applied',detail:existing?'Renewed existing hold without a check':'Grab '+degree+'; no MAP applied or increased',source}]};
 }};
}
