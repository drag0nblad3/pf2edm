import {shiftKnockedOutInitiative,settleCombatHpLoss} from './dyingState';
import regenerationCensus from '../../../data/compendium/regeneration-census.json';
import type {ActionDefinition,StateChange} from '../core/contracts';
import type {Combatant,EnemyStatblock} from '../../../types/pf2e';
import type {RegenerationDamageAuthority} from './combatDamage';
import {regenerationPreventsDeath,settleRegenerationActorBoundary,validateRegenerationActorState,validateRegenerationSuppressions,type RegenerationGrant} from './regeneration';

/** The encounter owner supplies a complete reviewed grant census and the
 * latest primary-slot index for every recipient. These are not request
 * choices, nor can a saved suppression list grant itself regeneration.
 * This bounded adapter admits only permanent, explicitly active/inactive
 * grants on independent primary actors. Timed/unknown grants require their
 * own authoritative duration projection. */
export function nativeRegenerationIssue(state:readonly Combatant[],encounterId:string|undefined,authority?:RegenerationDamageAuthority):string|undefined{
 try{
  if(!authority)return state.some(a=>a.regenerationState)?'Regeneration lifecycle authority not available':undefined;
  if(!encounterId||authority.encounterId!==encounterId)throw Error('Regeneration encounter mismatch');
  validateRegenerationSuppressions(authority.grants,[]);
  const ids=new Set(state.map(a=>a.id));
  if(authority.grants.some(g=>!ids.has(g.recipientId)||g.activation==='unknown'||g.duration!==undefined))throw Error('Unsupported or missing regeneration grant recipient');
  for(const actor of state){
   const grants=authority.grants.filter(g=>g.recipientId===actor.id);
   if(!grants.length&&!actor.regenerationState)continue;
   if(!grants.length||actor.masterCombatantId||actor.companionKind||actor.isSummoned||state.some(a=>a.masterCombatantId===actor.id&&a.companionKind==='eidolon'))throw Error('Unbound or linked regeneration recipient');
   const turn=authority.recipientTurnIndices.get(actor.id);
   if(turn===undefined)throw Error('Missing regeneration recipient clock');
   validateRegenerationActorState(actor,authority.grants,encounterId,turn);
  }
 }catch(e){return e instanceof Error?e.message:String(e);}
}
export function createNativeRegenerationLifecycle(authority:RegenerationDamageAuthority|undefined,ownerId:string){
 const grants=authority?.grants??[];
 const indices=new Map(authority?.recipientTurnIndices);
 const has=(id:string)=>grants.some(g=>g.recipientId===id);
 const index=(id:string)=>{const n=indices.get(id);if(n===undefined)throw Error('Missing regeneration recipient index');return n;};
 const boundary=(state:Combatant[],id:string,phase:'start'|'end')=>!authority||!has(id)?state:settleRegenerationActorBoundary(state,grants,id,authority.encounterId,index(id),phase,authority.clock);
 const start=(state:Combatant[],id:string)=>{
  if(!has(id))return state;
  indices.set(id,index(id)+1);
  return boundary(state,id,'start');
 };
 return {
  preventsDeath(actor:Combatant){return has(actor.id)&&regenerationPreventsDeath(grants,actor.regenerationState?.suppressions??[],actor.id,authority?.clock);},
  damageAuthority(targetId:string,nested=false):RegenerationDamageAuthority|undefined{return authority&&(has(targetId)||nested&&grants.length)?{...authority,recipientTurnIndices:indices}:undefined;},
  end(state:Combatant[]){return boundary(state,ownerId,'end');},
  beforeStart(state:Combatant[],nextId:string,skipped:readonly string[]){
   let working=state;
   for(const id of skipped)working=boundary(start(working,id),id,'end');
   return start(working,nextId);
  },
  clockReceipt(){return [...indices.entries()].filter(([id])=>has(id)).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([actorId,turn])=>({actorId,turn}));}
 };
}

/** Bind the pinned census using the same encounter placement identity as
 * monster save ownership. Names, embedded abilities and saved grant stamps
 * cannot establish ownership. This is a census, not permission to enable a
 * damage or turn route before all callers and checkpoint replay are wired. */
type RegenerationPlacement=Pick<EnemyStatblock,'id'|'compendiumId'|'conditionalFlag'|'spawnOnlyIfFlag'>;
type RegenerationRecipient=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'masterCombatantId'|'companionKind'|'isSummoned'>;
const regenerationByParent=new Map(regenerationCensus.rows.map(row=>[row.parentId,row]));
/** Admission uses authored placement identities, not saved actor flags. The full
 * binding below still validates each actual recipient after initialization. */
export function reviewedRegenerationEncounter(enemies:readonly RegenerationPlacement[],worldFlags:readonly string[]){
 const flags=new Set(worldFlags);
 const rows=enemies.filter(p=>!p.conditionalFlag||Boolean(p.spawnOnlyIfFlag)===flags.has(p.conditionalFlag)).flatMap(p=>{
  const row=p.compendiumId?regenerationByParent.get(p.compendiumId):undefined;
  return row?[row]:[];
 });
 return rows.length===0?'none':rows.every(row=>row.status==='static-reviewed')?'reviewed':'blocked';
}
export function bindEncounterRegeneration(enemies:readonly RegenerationPlacement[],worldFlags:readonly string[],actors:readonly RegenerationRecipient[]){
 const grants:RegenerationGrant[]=[];
 const blocked:{actorId:string;parentId:string;issues:readonly string[]}[]=[];
 const flags=new Set(worldFlags);
 enemies.forEach((placement,index)=>{
  if(placement.conditionalFlag&&Boolean(placement.spawnOnlyIfFlag)!==flags.has(placement.conditionalFlag))return;
  const row=placement.compendiumId?regenerationByParent.get(placement.compendiumId):undefined;
  if(!row)return;
  const actorId=`comb-en-${placement.id}-${index}`;
  const reject=(issues:readonly string[])=>blocked.push({actorId,parentId:row.parentId,issues});
  const recipients=actors.filter(a=>a.id===actorId);
  if(!placement.id||recipients.length!==1||recipients[0].side!=='enemy'||recipients[0].sourceEnemyId!==placement.id){
   reject(['Missing or mismatched encounter placement recipient']);return;
  }
  const actor=recipients[0];
  if(actor.masterCombatantId||actor.companionKind||actor.isSummoned||actors.some(a=>a.masterCombatantId===actorId&&a.companionKind==='eidolon')){
   reject(['Linked regeneration recipient requires separate authority']);return;
  }
  if(row.status!=='static-reviewed'){reject(row.issues);return;}
  const occurrence=row.occurrences[0],rule=occurrence?.rule;
  if(row.occurrences.length!==1||!occurrence?.passive||!occurrence.itemId.startsWith(row.parentId+'/item:')||
    !Number.isSafeInteger(occurrence.index)||occurrence.index<0||rule?.key!=='FastHealing'||rule.type!=='regeneration'||
    typeof rule.value!=='number'||!('deactivatedBy' in rule)||!Array.isArray(rule.deactivatedBy)){
   reject(['Malformed reviewed regeneration occurrence']);return;
  }
  const grant:RegenerationGrant={recipientId:actorId,sourceId:occurrence.itemId+'/rule:'+occurrence.index,amount:rule.value,deactivationTypes:rule.deactivatedBy,activation:'active'};
  try{validateRegenerationSuppressions([...grants,grant],[]);grants.push(grant);}
  catch(error){reject([error instanceof Error?error.message:String(error)]);}
 });
 return {revision:regenerationCensus.revision,grants,blocked};
}

/** Direct damage admission is shared by planning and mutation. Even damage
 * against a different actor can trigger nested retaliation into a grant owner. */
export function directRegenerationDamageAuthority(authority:RegenerationDamageAuthority|undefined,targetId:string,nested:boolean){
 return authority?.grants.length&&(nested||authority.grants.some(g=>g.recipientId===targetId))?authority:undefined;
}

/** Freeze the independently supplied static grant/slot inventory across a
 * pending window. This fingerprint is only a consistency check, never a
 * grant source: resume must supply the independent authority again. */
export function staticRegenerationAuthorityKey(authority?:RegenerationDamageAuthority):string|undefined{
 if(!authority?.grants.length)return;
 const rows=authority.grants.map(g=>JSON.stringify([g.recipientId,g.sourceId,g.amount,[...g.deactivationTypes].sort(),g.activation,g.duration??null,authority.recipientTurnIndices.get(g.recipientId)] )).sort();
 return JSON.stringify([authority.encounterId,rows]);
}

export function regenerationPhaseKind(kind:string,authority?:RegenerationDamageAuthority){
 const key=staticRegenerationAuthorityKey(authority);
 return key?kind+':'+key:kind;
}

// Admission follows the registered effect contract, not the display name of
// the source. Only effects using the shared damage mutation and replay
// contract are admitted; unbound damage remains rejected.
// Named here because snares.ts settles damage through this module.
const SNARE_SPRUNG_CHANGE='snare.sprung';
const regenerationBasicEffects=new Set(['strike.resolve','condition.transition','stance.enter','shield.agile-grip','ground.move','action.stationary-move-window','activity.paired-strikes','equipment.interact','activity.quick-draw','activity.sudden-charge','activity.run-up-jump','activity.running-reload','primitive.native-healing','primitive.native-save','primitive.native-condition','resource.spend-ability','activity.manipulate-sequence','compiled-effect.recover-penalty','item.repair','damage.held-target','check.strike-followup','injury.embed-tooth','weapon.ready','movement.teleport','creature:pack-animal-seek','creature:wisp-go-dark','creature:bosun-command','class:exploit-vulnerability','class:fling-magic','class:drink-from-the-chalice','feat:goblin-song','feat:catfolk-dance','feat:grasping-reach','feat:scamper','creature:stalker-astral-pounce','basic:enemy-retch','basic:enemy-retort','basic:enemy-escape']);
export function regenerationBasicActionSupported(definition:ActionDefinition|undefined):boolean{
 return !!definition&&definition.effects.length>0&&definition.effects.every(e=>regenerationBasicEffects.has(e.type));
}


/** An independently settled damage change can cover its explicit nested
 * recipients as well as its direct target. The plan is checked by the damage
 * transition; checkpoint reconstruction re-derives it from geometry. */
export function regenerationDamageChangeCovers(change:StateChange,id:string):boolean{
 if(change.data.regenerationBound!==true)return false;
 if(change.type==='damage.held-target'||change.type==='thaumaturge.wand-damage')return change.entityId===id;
 if(change.type==='check.strike-followup')return change.data.targetId===id;
 if(change.type===SNARE_SPRUNG_CHANGE)return Array.isArray(change.data.hits)&&change.data.hits.some(h=>!!h&&typeof h==='object'&&!Array.isArray(h)&&h.recipientId===id);
 if(change.type!=='strike.damage'&&change.type!=='movement.entry-damage')return false;
 if(change.entityId===id)return true;
 const plan=change.data.boneArmor as unknown as import('./ruggedTravel').BoneArmorPlan|undefined;
 return !!plan&&Array.isArray(plan.targets)&&plan.targets.some(row=>row.id===id);
}

/** Ordinary healing is already independently replayed by its registered
 * primitive. It cannot revive the dead, change suppression, or spend a turn. */
export function regenerationHealingChangeCovers(change:StateChange,id:string):boolean{
 return change.type==='thaumaturge.chalice'&&change.data.mode==='drain'&&change.data.targetId===id||change.type==='primitive.native-healing'&&change.entityId===id&&typeof change.data.restored==='number'&&Number.isSafeInteger(change.data.restored)&&change.data.restored>=0;
}

/** Guard the common native mutation boundary as well as checkpoint replay.
 * Unsupported HP/death changes (including a condition that changes vitality)
 * must not silently bypass the regeneration primitive. Ordinary healing
 * and vitality costs need explicit lifecycle contracts before admission. */
export function assertRegenerationMutation(before:readonly Combatant[],after:readonly Combatant[],change:StateChange|undefined,authority?:RegenerationDamageAuthority){
 if(!authority?.grants.length)return;
 for(const id of new Set(authority.grants.map(g=>g.recipientId))){
  const a=before.find(c=>c.id===id),b=after.find(c=>c.id===id);
  if(!a||!b)throw Error('Regeneration mutation changed recipient roster');
  if(change&&regenerationDamageChangeCovers(change,id))continue;
  if(change&&regenerationHealingChangeCovers(change,id)){
   const restored=b.currentHp-a.currentHp;
   const validAmount=change.type==='thaumaturge.chalice'?restored>=0&&restored<=3*(before.find(c=>c.id===change.entityId)?.level??0):restored===change.data.restored;
   if(a.defeated||b.defeated||!validAmount||JSON.stringify(a.regenerationState??null)!==JSON.stringify(b.regenerationState??null))throw Error('Invalid regeneration ordinary healing transition');
   continue;
  }
  if(a.currentHp!==b.currentHp||a.defeated!==b.defeated||JSON.stringify(a.regenerationState??null)!==JSON.stringify(b.regenerationState??null))throw Error('Unbound regeneration vitality mutation');
 }
}


/** A trusted condition outcome uses vitality policy, not damage packets.
 * The callback is the existing condition-list settlement, never request data.
 * Doomed's unconditional death threshold retains its existing policy.
 * A condition transition never suppresses regeneration or advances its clock. */
export function settleRegenerationConditionOutcome(state:readonly Combatant[],targetId:string,turnOwnerId:string|undefined,authority:RegenerationDamageAuthority|undefined,settle:(protectedByRegeneration:boolean)=>Combatant[]):Combatant[]{
 const target=state.find(a=>a.id===targetId);
 if(!target)throw Error('Missing condition vitality recipient');
 const issue=nativeRegenerationIssue(state,authority?.encounterId,authority);
 if(issue)throw Error(issue);
 const owned=!!authority?.grants.some(g=>g.recipientId===targetId);
 const protectedByRegeneration=owned&&regenerationPreventsDeath(authority!.grants,target.regenerationState?.suppressions??[],targetId,authority!.clock);
 const next=settle(protectedByRegeneration);
 const recipient=next.find(a=>a.id===targetId);
 if(!recipient||JSON.stringify(target.regenerationState??null)!==JSON.stringify(recipient.regenerationState??null))throw Error('Condition settlement changed regeneration authority');
 // Only the validated condition recipient can change vitality; other
 // independently bound grants must remain untouched.
 assertRegenerationMutation(state.filter(a=>a.id!==targetId),next.filter(a=>a.id!==targetId),undefined,authority&&{...authority,grants:authority.grants.filter(g=>g.recipientId!==targetId)});
 return owned&&target.currentHp>0&&recipient.currentHp===0&&!recipient.defeated?shiftKnockedOutInitiative(next,targetId,turnOwnerId).state:next;
}


/** A source-bound direct HP cost/loss is not damage. Its owning action
 * validates the amount and any minimum HP requirement before calling here.
 * Reuse the same independently bound protection as condition vitality loss;
 * no damage packet, temporary HP absorption, or suppression is generated. */
export function settleRegenerationHpLoss(state:readonly Combatant[],targetId:string,amount:number,turnOwnerId:string|undefined,authority?:RegenerationDamageAuthority){
 const target=state.find(a=>a.id===targetId);
 if(!target)throw Error('Missing direct HP loss recipient');
 const issue=nativeRegenerationIssue(state,authority?.encounterId,authority);
 if(issue)throw Error(issue);
 const protectedByRegeneration=!!authority&&regenerationPreventsDeath(authority.grants,target.regenerationState?.suppressions??[],targetId,authority.clock);
 const result=settleCombatHpLoss(state,targetId,amount,turnOwnerId,protectedByRegeneration);
 const after=result.state.find(a=>a.id===targetId)!;
 if(JSON.stringify(target.regenerationState??null)!==JSON.stringify(after.regenerationState??null))throw Error('Direct HP loss changed regeneration authority');
 assertRegenerationMutation(state.filter(a=>a.id!==targetId),result.state.filter(a=>a.id!==targetId),undefined,authority&&{...authority,grants:authority.grants.filter(g=>g.recipientId!==targetId)});
 return result;
}
