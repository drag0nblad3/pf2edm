import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision,Json} from '../core/contracts';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {lookupCreature} from '../../bestiary';
import {previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,reviewedSaveAbilityRequest,planReviewedSaveAbilityTargets,type ReviewedSaveAbility,type SaveAbilityGeometry} from './reviewedSaveAbility';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import catalog from '../../../data/compendium/runtime-monster-save-abilities.json';

const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const slug=(s:{name:string;slug?:string|null})=>s.slug??s.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
export const PUBLISHED_MONSTER_SAVE_PREFIX='monster-save:';
export const AUTHORED_MONSTER_SAVE_PREFIX=PUBLISHED_MONSTER_SAVE_PREFIX+'authored:';
type CatalogRecord={id:string;parentId:string;name:string;slug:string|null;level:number;mechanics:Omit<ReviewedSaveAbility,'id'|'source'|'revision'|'fingerprint'|'creatureId'|'nativeAbility'|'review'>};
const records=catalog.records as unknown as CatalogRecord[];
const actionId=(r:CatalogRecord)=>PUBLISHED_MONSTER_SAVE_PREFIX+r.parentId+'/'+slug(r);
const byAction=new Map(records.map(r=>[actionId(r),r]));
/** Default-on IDs a placed creature root can bind (generated catalog). */
export const publishedMonsterSaveIds=(parentId:string)=>records.filter(r=>r.parentId===parentId).map(actionId);

/** Default-on (AGENTS.md plan step 3): every bestiary save ability the
 * generic Foundry reader consumed in full (runtime-monster-save-abilities.json,
 * built by scripts/build-runtime-monster-save-abilities.mjs). Binding is by
 * the actual encounter placement's compendium root plus the authored
 * ability's name, never by its prose: the mechanics come from the pinned
 * item, and the receipt supplies only an ID and aim. Elite/weak templates
 * and level edits change DCs and damage, so they stay unbound. */
export function bindPublishedMonsterSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 if(id.startsWith(AUTHORED_MONSTER_SAVE_PREFIX))return bindAuthoredMonsterSave(actor,id,g);
 const row=byAction.get(id);
 if(!row||actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0],root=lookupCreature(row.parentId);
 if(!root||placed.compendiumId!==row.parentId||placed.appliedTemplate||placed.level!==root.level||root.level!==row.level||actor.level!==root.level||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const key=slug(row),m=row.mechanics;
 const named=(list:EnemyAbility[]|undefined)=>list?.filter(x=>x.ruleSlug===key&&x.name===row.name)??[];
 const authored=named(placed.abilities),owned=named(actor.abilities);
 if(authored.length!==1||owned.length!==1||!same(authored[0],owned[0]))return;
 const a=owned[0];
 if(a.actions!==m.actions||a.type!=='manual'||a.spell!==undefined||!same([...(a.traits??[])].sort(),[...m.traits].sort()))return;
 // JSON numbers widen at import; use the shared four-degree validator before
 // narrowing, rather than accepting an unchecked multiplier or effect table.
 if(validateExplicitSaveOutcomes(m.outcomes))return;
 return {id,source:{id,kind:'creature',name:row.name,origin:row.parentId},revision:catalog.revision,fingerprint:JSON.stringify([row.id,m]),creatureId:placed.id,nativeAbility:a,review:'complete',
  actions:m.actions,traits:[...m.traits],save:m.save,dc:m.dc,magical:m.magical,
  target:structuredClone(m.target),damage:structuredClone(m.damage),frequency:structuredClone(m.frequency),outcomes:structuredClone(m.outcomes)};
}

/** Authored campaign statblocks already specify the native save inputs.
 * Admit only the simple direct condition or explicitly limited damage burst
 * shapes; reject unknown fields, mixed activities and unreviewed durations.
 * Both use the same resolver and the legacy ability ledger, so switching
 * routes cannot reset once-per-target or encounter use limits. */
export function authoredMonsterSaveId(placementId:string,index:number):string{
 return AUTHORED_MONSTER_SAVE_PREFIX+JSON.stringify([placementId,index]);
}
function bindAuthoredMonsterSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0];
 if(placed.compendiumId||placed.level!==actor.level||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const index=placed.abilities.findIndex((_,i)=>authoredMonsterSaveId(placed.id,i)===id);
 if(index<0)return;
 const ab=placed.abilities[index],owned=actor.abilities?.[index];
 if(!owned||!same(ab,owned)||typeof ab.actions!=='number'||!ab.dc||!ab.saveType||!ab.rangeFt)return;
 if(ab.frequency!==undefined&&ab.frequency!=='unlimited'&&ab.frequency.kind!=='scope')return;
 const common=['name','description','type','actions','rangeFt','saveType','dc','traits','ruleSlug','frequency','oncePerTargetPerEncounter'];
 const direct=ab.type==='debuff'&&!!ab.conditionApplied&&ab.oncePerTargetPerEncounter===true;
 const burst=ab.type==='aoe'&&ab.areaShape==='burst'&&!!ab.areaRadiusFt&&!!ab.damageFormula&&!!ab.damageType&&ab.frequency!==undefined&&ab.frequency!=='unlimited'&&!ab.oncePerTargetPerEncounter;
 const permitted=direct?[...common,'conditionApplied']:burst?[...common,'areaShape','areaRadiusFt','damageFormula','damageType','persistentDamage']:[];
 if(!permitted.length||Object.keys(ab).some(k=>!permitted.includes(k)))return;
 const failed=direct?[ab.conditionApplied!]:[];
 const persistent=burst&&ab.persistentDamage?[{...ab.persistentDamage}]:undefined;
 const outcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:burst?0.5:0,conditions:[]},
  failure:{damageMultiplier:burst?1:0,conditions:failed,...(persistent?{persistent}:{})},
  criticalFailure:{damageMultiplier:burst?2:0,conditions:failed,...(persistent?{persistent}:{})}} as ReviewedSaveAbility['outcomes'];
 if(validateExplicitSaveOutcomes(outcomes))return;
 return {id,source:{id,kind:'creature',name:ab.name,origin:placed.id},revision:catalog.revision,fingerprint:JSON.stringify([g.encounter.id,placed.id,index,ab]),creatureId:placed.id,nativeAbility:ab,authoredIndex:index,review:'complete',
  actions:ab.actions,traits:[...(ab.traits??[])],save:ab.saveType,dc:ab.dc,magical:(ab.traits??[]).some(t=>['magical','arcane','divine','occult','primal'].includes(t)),frequency:'unlimited',
  target:burst?{kind:'area',shape:'burst',rangeFt:ab.rangeFt,sizeFt:ab.areaRadiusFt!,includeOrigin:false}:{kind:'single-hostile',rangeFt:ab.rangeFt},
  damage:burst?[{formula:ab.damageFormula!,type:ab.damageType!}]:[],outcomes};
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

/** AI chooses an aim, not a damage amount or recipient list. Use the same
 * target plan and availability as execution; avoid friendly fire without
 * reading opponent HP, saves or damage defenses. */
export function* publishedMonsterSaveCandidates(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:SaveAbilityGeometry):Generator<ActionRequest>{
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor||actor.attacksThisTurn!==0)return;
 const targets=snapshot.state.filter(a=>a.side==='pc'&&!a.defeated).sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 const placed=g.encounter.enemies.find(e=>e.id===actor.sourceEnemyId);
 const authored=placed&&!placed.compendiumId?placed.abilities.map((_,i)=>authoredMonsterSaveId(placed.id,i)):[];
 for(const key of [...byAction.keys(),...authored]){
  const d=bindPublishedMonsterSave(actor,key,g);
  if(!d)continue;
  for(const target of targets){
   const r=reviewedSaveAbilityRequest(id,actor.id,d.id,d.target.kind!=='area'?{kind:'direct',targetId:target.id}:d.target.shape==='emanation'?{kind:'area'}:{kind:'area',aim:{x:target.x,y:target.y}});
   const plan=planReviewedSaveAbilityTargets(snapshot.state,actor,d,r,g);
   if(!plan?.some(p=>p.id===target.id)||plan.some(p=>snapshot.state.some(a=>a.id===p.id&&a.side===actor.side))||planIssue(snapshot,d,r,g))continue;
   if(previewReviewedSaveAbility(snapshot,d,r,g).allowed)yield r;
  }
 }
}

/** Keep the current tactical priority; enumeration is shared with the census
 * so one available ability cannot mask another valid authored action. */
export function choosePublishedMonsterSave(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:SaveAbilityGeometry):ActionRequest|undefined{
 return publishedMonsterSaveCandidates(snapshot,actorId,id,g).next().value;
}
