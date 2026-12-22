import {ownedWeaponDelivery,weaponDeliveredSaveRequest} from './weaponDeliveredSave';
import {areaAllyRiskAcceptable,ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';
import {publishedAffliction} from '../imports/publishedAfflictions';
import {bindPublishedPenaltySave,FILTH_WAVE_ACTION} from './publishedPenaltySave';
import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision,Json} from '../core/contracts';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {packTargetKnown} from './packAnimalSeek';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateSaveProfile} from '../core/creatureTemplate';
import {saveAbilityKey} from './reviewedSaveAbilityDefinition';
import {previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,reviewedSaveAbilityRequest,planReviewedSaveAbilityTargets,type ReviewedSaveAbility,type SaveAbilityGeometry} from './reviewedSaveAbility';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {bindEnemySaveCantrip,enemySaveSpellId,isPreparedEnemySave,ENEMY_SAVE_PREPARED_PREFIX,ENEMY_SAVE_CANTRIP_PREFIX,ENEMY_SAVE_INNATE_PREFIX} from './publishedEnemySaveSpells';
import {chooseGrabRenewal} from './monsterGrab';
import {validAbilityFrequency} from './abilityResources';
import {freshlyRechargedBreath} from './publishedCriticalRecharge';
import dni from '../../../data/compendium/content-dni.json';
import {temporaryImmunityActivity} from '../effects/temporaryImmunity';
import {compiledSaveActivities,type SaveActivity} from '../imports/compiledSaveActivities';

const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const slug=(s:{name:string;slug?:string|null})=>s.slug??s.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
export const PUBLISHED_MONSTER_SAVE_PREFIX='monster-save:';
export const AUTHORED_MONSTER_SAVE_PREFIX=PUBLISHED_MONSTER_SAVE_PREFIX+'authored:';
type CatalogRecord=SaveActivity;
// Source-reviewed profiles for text the compiler does not read yet.
const shriekRoot='pathfinder-monster-core-2:V96EY8vLy7alnun9';
const shriekRow:CatalogRecord={id:shriekRoot+'/item:w0XMZ6GmkzJcCRyO',parentId:shriekRoot,name:'Piercing Shriek',slug:null,level:4,mechanics:{actions:1,traits:['auditory','mental','primal'],save:'will',dc:23,magical:true,target:{kind:'area',shape:'emanation',rangeFt:30,sizeFt:30,includeOrigin:false},excludeSourceRoot:shriekRoot,damage:[],frequency:{kind:'scope',scope:'day',limit:1},outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[{name:'Sickened',value:1}]},failure:{damageMultiplier:0,conditions:[{name:'Sickened',value:2}]},criticalFailure:{damageMultiplier:0,conditions:[{name:'Sickened',value:2},{name:'Slowed',value:1,expiresWhileCondition:'Sickened',conditionFloor:true}]}}}};
const kelpieRoot='pathfinder-monster-core-2:QAa0xdLT9cBxw2zh';
const lureRow:CatalogRecord={id:kelpieRoot+'/item:ETNgNhnYD6MkhTVc',parentId:kelpieRoot,name:'Captivating Lure',slug:null,level:4,mechanics:{
 actions:2,traits:['concentrate','emotion','incapacitation','mental','primal'],save:'will',dc:23,magical:true,
 target:{kind:'single-hostile',rangeFt:60},damage:[],frequency:'unlimited',
 immunity:{seconds:86400,scope:'all-casters',degrees:['criticalSuccess','success']},
 outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[{name:'Stupefied',value:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
 failure:{damageMultiplier:0,conditions:[{name:'Fascinated',compelledApproach:{avoidWater:true}}]},
 criticalFailure:{damageMultiplier:0,conditions:[{name:'Fascinated',compelledApproach:{avoidWater:false}}]}}}};
const draxieRoot='pathfinder-monster-core:UuQHd4v6gG8ONdCt';
const noEffect={damageMultiplier:0 as const,conditions:[]};
const branch=(failure:import('../../../types/pf2e').SpellSaveOutcomeCondition[],criticalFailure=failure):import('../../../types/pf2e').SpellSaveOutcomes=>({criticalSuccess:noEffect,success:noEffect,failure:{damageMultiplier:0,conditions:failure},criticalFailure:{damageMultiplier:0,conditions:criticalFailure}});
const dustRow:CatalogRecord={id:draxieRoot+'/item:5eqtzIqWpDscyCIh',parentId:draxieRoot,name:'Draxie Dust',slug:null,level:3,mechanics:{
 actions:2,traits:['emotion','incapacitation','mental','primal'],save:'will',dc:17,magical:true,target:{kind:'area',shape:'cone',rangeFt:15,sizeFt:15,includeOrigin:false},damage:[],
 frequency:{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}},outcomes:branch([]),
 randomOutcomes:[
  branch([{name:'Charmed',durationRounds:600}]),
  branch([]), // reviewed DNI memory-loss clause; preserve the random outcome.
  branch([{name:'Unconscious',magicalSleep:true,durationRounds:10}],[{name:'Unconscious',magicalSleep:true,durationRounds:600}]),
  branch([{name:'Stupefied',value:2,durationRounds:10},{name:'Slowed',value:1,durationRounds:10}])
 ]}};
const records=[...compiledSaveActivities,shriekRow,lureRow,dustRow];
const actionId=(r:CatalogRecord)=>PUBLISHED_MONSTER_SAVE_PREFIX+r.parentId+'/'+slug(r);
/** Each action cost of a troop's attack is its own choice, dearest first.
 * "@2" and "@3" name the higher costs of the ability with the bare id. */
const byAction=new Map(records.flatMap(row=>[...(row.mechanics.damageByActions??[row.mechanics.damage]).keys()].reverse().map(i=>{
 const base=actionId(row);
 return [i?base+'@'+(i+1):base,{row,extra:i as 0|1|2}] as const;
})));
/** Used on a creature already in its grip, so often after the Strike that led
 * to the hold. A grip about to lapse is renewed first. */
const heldKeys:readonly string[]=records.filter(r=>r.mechanics.held).map(actionId);
const unheldKeys=[...byAction.keys()].filter(k=>!heldKeys.includes(k));
/** Below the lower of its two Hit Point thresholds a troop keeps two segments. */
const twoSegments=(troop:Combatant)=>troop.currentHp*3<troop.maxHp;
const swarmRows=[{root:'pathfinder-monster-core:NcYbJS5PWBGdNDqh',level:0,dc:14,formula:'1d4'},{root:'pathfinder-monster-core:6wPW2dvpt86Ou6bL',level:1,dc:17,formula:'1d6'}] as const;
const swarmAction=(root:string)=>PUBLISHED_MONSTER_SAVE_PREFIX+root+'/swarming-bites';
function bindSwarmSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 const row=swarmRows.find(r=>swarmAction(r.root)===id);
 if(!row||actor.side!=='enemy'||!actor.traits?.includes('swarm'))return;
 const projection=projectEnemyTemplate(actor,g.encounter,row.level);
 if(!projection||projection.placed.compendiumId!==row.root||projection.template!==(actor.effectiveCreatureTemplate??'none'))return;
 const {placed:placement,effective,template}=projection;
 const b=publishedAffliction(row.root),root=lookupCreature(row.root);
 if(!b||!('abilityItemId' in b.source)||!root)return;
 const expected=root.abilities.filter(a=>a.name==='Swarming Bites'&&a.action==='action'&&a.actions===1&&a.traits.length===0);
 const authored=effective.abilities.filter(a=>a.name==='Swarming Bites'),owned=actor.abilities?.filter(a=>a.name==='Swarming Bites')??[];
 if(expected.length!==1||authored.length!==1||owned.length!==1||!same(authored[0],owned[0])||owned[0].actions!==1||owned[0].type!=='manual'||owned[0].description!=='Published rule (manual unless separately automated): '+expected[0].text)return;
 const venom=root.abilities.filter(a=>a.action==='passive'&&a.traits.includes(b.review.definition.kind));
 if(venom.length!==1)return;
 const passive=actor.abilities?.filter(a=>a.name===venom[0].name)??[],placedPassive=effective.abilities.filter(a=>a.name===venom[0].name);
 if(passive.length!==1||placedPassive.length!==1||!same(passive[0],placedPassive[0])||passive[0].type!=='passive'||passive[0].description!=='Published rule (manual unless separately automated): '+venom[0].text)return;
 const sourceItemId=b.source.rootId+'/item:'+b.source.itemId;
 const {dc,damage}=templateSaveProfile(template,row.dc,[{formula:row.formula,type:'piercing'}]);
 return {id,source:{id,kind:'creature',name:'Swarming Bites',origin:row.root},revision:dni.archiveRevision,fingerprint:JSON.stringify(template==='none'?[b.source,expected[0].text,row]:[b.source,expected[0].text,row,template,dc,damage]),creatureId:placement.id,nativeAbility:owned[0],review:'complete',actions:1,traits:[],save:'reflex',dc,magical:false,target:{kind:'area',shape:'emanation',rangeFt:5,sizeFt:5,includeOrigin:false},damage,frequency:'unlimited',occupiedAffliction:{sourceItemId},outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
}

/** Default-on (AGENTS.md plan step 3): every bestiary save ability the
 * prose extractor consumed in full and the headless run verified
 * (compiled-entries.json, read by scripts/extract-prose-ir.mjs). Binding is by
 * the actual encounter placement's compendium root plus the authored
 * ability's name, never by its prose: the mechanics come from the pinned
 * item, and the receipt supplies only an ID and aim. A baked or explicitly
 * selected encounter template adjusts the pinned profile once, before the
 * common save/damage pipeline runs. Arbitrary level edits stay unbound. */
export function bindPublishedMonsterSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 if(id.startsWith(ENEMY_SAVE_CANTRIP_PREFIX)||id.startsWith(ENEMY_SAVE_INNATE_PREFIX)||id.startsWith(ENEMY_SAVE_PREPARED_PREFIX))return bindEnemySaveCantrip(actor,id,g);
 if(id.startsWith(AUTHORED_MONSTER_SAVE_PREFIX))return bindAuthoredMonsterSave(actor,id,g);
 if(id===FILTH_WAVE_ACTION)return bindPublishedPenaltySave(actor,id,g);
 if(swarmRows.some(r=>swarmAction(r.root)===id))return bindSwarmSave(actor,id,g);
 const choice=byAction.get(id);
 if(!choice)return;
 const {row,extra}=choice;
 const placed=ownedEnemyPlacement(actor,g.encounter),root=lookupCreature(row.parentId);
 if(!placed||!root||placed.compendiumId!==row.parentId||root.level!==row.level)return;
 const projection=projectEnemyTemplate(actor,g.encounter,root.level);
 if(!projection)return;
 const {effective,template}=projection;
 const key=slug(row),m=row.mechanics;
 const named=(list:EnemyAbility[]|undefined)=>list?.filter(x=>x.ruleSlug===key&&x.name===row.name)??[];
 const authored=named(effective.abilities),owned=named(actor.abilities);
 if(authored.length!==1||owned.length!==1||!same(authored[0],owned[0]))return;
 const a=owned[0];
 if(m.requiresVisualOrigin||m.excludeRecipientTrait||m.immunity||m.randomOutcomes||m.damageByActions||m.reducedSizeFt){
  const expected=root.abilities.filter(v=>v.name===row.name&&slug(v)===key&&v.action==='action'&&v.actions===m.actions);
  if(dni.entries.some(e=>e.status==='DNI'&&(e.id===root.id||('root' in e&&e.root===root.id&&'ability' in e&&e.ability===row.name&&!('clause' in e))))||
     expected.length!==1||a.description!=='Published rule (manual unless separately automated): '+expected[0].text||
     (m.excludeRecipientTrait&&!root.traits.includes(m.excludeRecipientTrait)))return;
 }
 if(a.actions!==m.actions||a.type!=='manual'||a.spell!==undefined||!same([...(a.traits??[])].sort(),[...m.traits].sort()))return;
 // JSON numbers widen at import; use the shared four-degree validator before
 // narrowing, rather than accepting an unchecked multiplier or effect table.
 if(validateExplicitSaveOutcomes(m.outcomes,undefined,true))return;
 // Canonical mechanics are projected once, before the native transaction.
 const {dc,damage}=templateSaveProfile(template,m.dc,m.damageByActions?.[extra]??m.damage,m.frequency);
 const target=structuredClone(m.target);
 if(m.reducedSizeFt&&target.kind==='area'&&twoSegments(actor)){
  if(target.shape!=='burst')target.rangeFt=m.reducedSizeFt;
  target.sizeFt=m.reducedSizeFt;
 }
 return {id,source:{id,kind:'creature',name:row.name,origin:row.parentId},revision:dni.archiveRevision,fingerprint:JSON.stringify(template!=='none'?[row.id,m,template,dc,damage]:[row.id,m]),creatureId:placed.id,nativeAbility:a,review:'complete',
  actions:m.actions+extra as 1|2|3,traits:[...m.traits],save:m.save,dc,magical:m.magical,...(extra?{costOf:actionId(row)}:{}),
  target,damage,frequency:structuredClone(m.frequency),outcomes:structuredClone(m.outcomes),...(m.randomOutcomes?{randomOutcomes:structuredClone(m.randomOutcomes)}:{}),...(m.immunity?{immunity:structuredClone(m.immunity)}:{}),...(m.excludeSourceRoot?{excludeSourceRoot:m.excludeSourceRoot}:{}),...(m.requiresVisualOrigin?{requiresVisualOrigin:m.requiresVisualOrigin}:{}),...(m.excludeRecipientTrait?{excludeRecipientTrait:m.excludeRecipientTrait}:{}),...(m.hostileOnly?{hostileOnly:true as const}:{}),...(m.livingOnly?{livingOnly:true as const}:{}),...(m.groundedOnly?{groundedOnly:true as const}:{}),...(m.sharesSpace?{sharesSpace:true as const}:{}),...(m.held?{held:m.held}:{}),...(m.leaves?{leaves:{...m.leaves}}:{})};
}

/** Lower structured campaign ability data to the shared native save profile.
 * Complete explicit degree tables compose damage, conditions and persistent
 * damage independently of geometry and resource policy. The compatibility
 * forms retain their previous semantics. No creature-name dispatch. */
export function authoredMonsterSaveId(placementId:string,index:number):string{
 return AUTHORED_MONSTER_SAVE_PREFIX+JSON.stringify([placementId,index]);
}
function bindAuthoredMonsterSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 const projection=projectEnemyTemplate(actor,g.encounter);
 if(!projection||projection.placed.compendiumId)return;
 const {placed,effective}=projection;
 const index=placed.abilities.findIndex((_,i)=>authoredMonsterSaveId(placed.id,i)===id);
 if(index<0)return;
 const ab=effective.abilities[index],owned=actor.abilities?.[index];
 if(!owned||!same(ab,owned)||typeof ab.actions!=='number'||!ab.dc||!ab.saveType||!ab.rangeFt)return;
 // All explicit resource policies use the same encounter ledger as the
 // legacy action, including a receipt-backed recharge delay.
 if(ab.frequency!==undefined&&!validAbilityFrequency(ab.frequency))return;
 const common=['name','description','type','actions','rangeFt','saveType','dc','traits','ruleSlug','frequency','oncePerTargetPerEncounter'];
 const direct=ab.type==='debuff'&&!!ab.conditionApplied;
 const area=ab.type==='aoe'&&!!ab.areaShape&&!!ab.areaRadiusFt&&!!ab.damageFormula&&!!ab.damageType&&!ab.oncePerTargetPerEncounter;
 const legacyBurst=area&&ab.areaShape==='burst'&&ab.frequency!==undefined&&ab.frequency!=='unlimited'&&!ab.conditionApplied;
 const explicitArea=area&&ab.saveOutcomes!==undefined;
 const permitted=direct?[...common,'conditionApplied']:explicitArea?[...common,'areaShape','areaRadiusFt','damageFormula','damageType','conditionApplied','persistentDamage','saveOutcomes']:legacyBurst?[...common,'areaShape','areaRadiusFt','damageFormula','damageType','persistentDamage']:[];
 if(!permitted.length||Object.entries(ab).some(([k,v])=>v!==undefined&&!permitted.includes(k)))return;
 if(direct&&ab.oncePerTargetPerEncounter!==undefined&&typeof ab.oncePerTargetPerEncounter!=='boolean')return;
 const failed=direct?[ab.conditionApplied!]:[];
 const persistent=legacyBurst&&ab.persistentDamage?[{...ab.persistentDamage}]:undefined;
 const outcomes=explicitArea?structuredClone(ab.saveOutcomes!):{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:legacyBurst?0.5:0,conditions:[]},
  failure:{damageMultiplier:legacyBurst?1:0,conditions:failed,...(persistent?{persistent}:{})},
  criticalFailure:{damageMultiplier:legacyBurst?2:0,conditions:failed,...(persistent?{persistent}:{})}} as ReviewedSaveAbility['outcomes'];
 if(validateExplicitSaveOutcomes(outcomes))return;
 return {id,source:{id,kind:'creature',name:ab.name,origin:placed.id},revision:dni.archiveRevision,fingerprint:JSON.stringify([g.encounter.id,placed.id,index,ab]),creatureId:placed.id,nativeAbility:ab,authoredIndex:index,review:'complete',
  actions:ab.actions,traits:[...(ab.traits??[])],save:ab.saveType,dc:ab.dc,magical:(ab.traits??[]).some(t=>['magical','arcane','divine','occult','primal'].includes(t)),frequency:'unlimited',
  target:area?{kind:'area',shape:ab.areaShape!,rangeFt:ab.rangeFt,sizeFt:ab.areaRadiusFt!,includeOrigin:false}:{kind:'single-hostile',rangeFt:ab.rangeFt},
  damage:area?[{formula:ab.damageFormula!,type:ab.damageType!}]:[],outcomes};
}

/** Until shared save-outcome choice windows cover these, preserve their
 * existing manual ownership instead of silently using the NPC adapter. */
function planIssue(snapshot:RuleSnapshot<Combatant[]>,d:ReviewedSaveAbility,r:ActionRequest,g:SaveAbilityGeometry){
 const actor=snapshot.state.find(a=>a.id===r.actorId);
 if(!actor)return 'Missing monster ability owner';
 const targets=planReviewedSaveAbilityTargets(snapshot.state,actor,d,r,g);
 if(!targets?.length)return 'No recipients in reviewed area';

}

export function routePublishedMonsterSave(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:SaveAbilityGeometry,random:RandomSource,decision?:ReactionDecision){
 const actor=snapshot.state.find(a=>a.id===r.actorId),d=actor&&bindPublishedMonsterSave(actor,r.actionId,g);
 if(!d)return {kind:'unsupported' as const,reason:'Unbound published monster save source'};
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,r))return {kind:'unsupported' as const,reason:'Monster ability request changed'};
  return {kind:'native' as const,result:resumeReviewedSaveAbility(snapshot,d,r,decision,g,random)};
 }
 const issue=planIssue(snapshot,d,r,g);
 if(issue)return {kind:'unsupported' as const,reason:issue};
 const preview=previewReviewedSaveAbility(snapshot,d,r,g);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:executeReviewedSaveAbility(snapshot,d,r,snapshot.revision,g,random)};
}

/** If a save activity is source-bound, the native chooser owns availability.
 * A legacy tactical estimate must not retry it with a different target,
 * resource or line-of-effect contract after native selection declines it. */
function nativeSaveAbilityOwned(actor:Combatant,index:number,g:SaveAbilityGeometry):boolean{
 const placement=ownedEnemyPlacement(actor,g.encounter),ability=actor.abilities?.[index];
 if(!placement||!ability)return false;
 const key=placement.compendiumId?((ability.spell?.isInnate||isPreparedEnemySave(ability))?enemySaveSpellId(placement.id,ability):undefined):authoredMonsterSaveId(placement.id,index);
 return !!key&&!!bindPublishedMonsterSave(actor,key,g);
}

export function nativeSaveAbilityIndices(actor:Combatant,g:SaveAbilityGeometry):number[]{
 return (actor.abilities??[]).flatMap((_,index)=>nativeSaveAbilityOwned(actor,index,g)?[index]:[]);
}

const immune=(d:ReviewedSaveAbility,target:Combatant,actor:Combatant,g:SaveAbilityGeometry)=>!!d.immunity&&
 temporaryImmunityActivity(target.sourceScopedEffects??[],{sourceId:saveAbilityKey(d),scope:d.immunity.scope},target.id,actor.id,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})===true;
/** AI chooses an aim, not a damage amount or recipient list. Use the same
 * target plan and availability as execution; avoid friendly fire without
 * reading opponent HP, saves or damage defenses. */
export function* publishedMonsterSaveCandidates(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:SaveAbilityGeometry):Generator<ActionRequest>{
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor)return;
 const recharged=actor.attacksThisTurn!==0?freshlyRechargedBreath(actor,g):undefined;
 // Save-based activities do not increment MAP and remain legal after a Strike.
 // The source and remaining action/resource checks still apply.
 const targets=snapshot.state.filter(a=>ordinaryEnemyHostileTarget(a)&&packTargetKnown(actor,a)).sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 const placed=g.encounter.enemies.find(e=>e.id===actor.sourceEnemyId);
 const authored=placed&&!placed.compendiumId?placed.abilities.map((_,i)=>authoredMonsterSaveId(placed.id,i)):[];
 const spells=placed?.compendiumId?placed.abilities.filter(a=>a.type==='spell'&&(a.spell?.isInnate||isPreparedEnemySave(a))).map(a=>enemySaveSpellId(placed.id,a)):[];
 const delivery=actor.attacksThisTurn===0&&actor.actionsRemaining>=3?ownedWeaponDelivery(actor,g):undefined;
 if(delivery)for(const key of spells){
  const d=bindPublishedMonsterSave(actor,key,g);
  if(!d||d.target.kind!=='single-hostile')continue;
  for(const target of targets){
   if(d.outcomes.failure.conditions.length&&d.outcomes.failure.conditions.every(c=>target.conditions.some(k=>k.name===c.name)))continue;
   const request=weaponDeliveredSaveRequest(reviewedSaveAbilityRequest(id,actor.id,key,{kind:'direct',targetId:target.id}),delivery.weaponId);
   if(!planIssue(snapshot,d,request,g)&&previewReviewedSaveAbility(snapshot,d,request,g).allowed)yield request;
  }
 }
 const risky:ActionRequest[]=[];
 for(const key of [...new Set([...(recharged?[recharged]:[]),...(actor.attacksThisTurn===0?[...unheldKeys,...swarmRows.map(r=>swarmAction(r.root)),FILTH_WAVE_ACTION]:[]),...(chooseGrabRenewal(actor,snapshot.state,g)?[]:heldKeys),...authored,...spells])]){
  const d=bindPublishedMonsterSave(actor,key,g);
  if(!d)continue;
  for(const target of targets){
   // Preserve ordinary debuff tactics: don't repeatedly spend actions on an
   // already-present condition. Selection is a policy, not outcome logic.
   if(d.authoredIndex!==undefined&&d.target.kind==='single-hostile'&&d.nativeAbility.conditionApplied&&target.conditions.some(c=>c.name===d.nativeAbility.conditionApplied?.name))continue;
   if(d.outcomes.failure.conditions.some(c=>c.compelledApproach)&&target.conditions.some(c=>c.compelledApproach))continue;
   const r=reviewedSaveAbilityRequest(id,actor.id,d.id,d.target.kind!=='area'?{kind:'direct',targetId:target.id}:d.target.shape==='emanation'?{kind:'area'}:{kind:'area',aim:{x:target.x,y:target.y}});
   if(d.target.kind==='multi-hostile'){
    let group=r;
    for(const other of targets){
     if(group.targetIds.length>=d.target.max)break;
     if(group.targetIds.includes(other.id))continue;
     const next={...group,targetIds:[...group.targetIds,other.id]};
     if(planReviewedSaveAbilityTargets(snapshot.state,actor,d,next,g)&&previewReviewedSaveAbility(snapshot,d,next,g).allowed)group=next;
    }
    if(group.targetIds.length>1)yield group;
   }
   const plan=planReviewedSaveAbilityTargets(snapshot.state,actor,d,r,g);
   if(!plan?.some(p=>p.id===target.id)||planIssue(snapshot,d,r,g))continue;
   // Temporarily immune creatures gain nothing from another exposure, so they
   // are no reason to use it.
   if(immune(d,target,actor,g))continue;
   const reached=plan.filter(p=>!immune(d,snapshot.state.find(a=>a.id===p.id)!,actor,g));
   const allies=reached.filter(p=>snapshot.state.some(a=>a.id===p.id&&a.side===actor.side)).length;
   if(!areaAllyRiskAcceptable(reached.length-allies,allies)||!previewReviewedSaveAbility(snapshot,d,r,g).allowed)continue;
   // Discouraged: an aim that also catches allies waits behind every clean one.
   if(allies)risky.push(r);else yield r;
  }
 }
 yield* risky;
}

/** Keep the current tactical priority; enumeration is shared with the census
 * so one available ability cannot mask another valid authored action. */
export function choosePublishedMonsterSave(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:SaveAbilityGeometry):ActionRequest|undefined{
 return publishedMonsterSaveCandidates(snapshot,actorId,id,g).next().value;
}
