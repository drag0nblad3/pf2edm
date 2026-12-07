import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision,Json} from '../core/contracts';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {lookupCreature} from '../../bestiary';
import {ancestryLuckOptions,ancestryMagicSaveReactions} from '../../ancestryReactions';
import {previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,reviewedSaveAbilityRequest,planReviewedSaveAbilityTargets,type ReviewedSaveAbility,type SaveAbilityGeometry} from './reviewedSaveAbility';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import catalog from '../../../data/compendium/runtime-monster-save-abilities.json';

const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const slug=(s:{name:string;slug?:string})=>s.slug??s.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
export const PUBLISHED_MONSTER_SAVE_PREFIX='monster-save:';
const actionId=(r:typeof catalog.records[number])=>PUBLISHED_MONSTER_SAVE_PREFIX+r.parentId+'/'+slug(r.source);
const byAction=new Map(catalog.records.map(r=>[actionId(r),r]));

/** Exact reviewed source occurrence + actual encounter placement + owned
 * ability. The receipt supplies an ID and aim, never a definition. Reject
 * templates and edited statblocks until their projections are reviewed. */
export function bindPublishedMonsterSave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 const row=byAction.get(id);
 if(!row||actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0],root=lookupCreature(row.parentId);
 if(!root||placed.compendiumId!==row.parentId||placed.appliedTemplate||placed.level!==root.level||actor.level!==root.level||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const source=root.abilities.filter(a=>same(a,row.source));
 if(source.length!==1||root.abilities.filter(a=>slug(a)===slug(row.source)).length!==1)return;
 const a=source[0];
 const expected:EnemyAbility={name:a.name,ruleSlug:slug(a),traits:[...a.traits],actions:row.mechanics.actions as 2,type:'manual',description:'Published rule (manual unless separately automated): '+a.text};
 const exact=(list:EnemyAbility[]|undefined)=>list?.filter(x=>x.ruleSlug===expected.ruleSlug).length===1&&list.some(x=>same(x,expected));
 if(!exact(placed.abilities)||!exact(actor.abilities))return;
 const m=row.mechanics;
 // JSON numbers widen at import; use the shared four-degree validator before
 // narrowing, rather than accepting an unchecked multiplier or effect table.
 if(validateExplicitSaveOutcomes(m.outcomes))return;
 return {id,source:{id,kind:'creature',name:a.name,origin:row.parentId},revision:catalog.revision,fingerprint:JSON.stringify([row.parentId,row.source]),creatureId:placed.id,nativeAbility:expected,review:'complete',
  actions:m.actions as 2,traits:[...a.traits],save:m.save as 'reflex',dc:m.dc,magical:m.magical,
  target:m.target as ReviewedSaveAbility['target'],damage:structuredClone(m.damage),frequency:m.frequency as ReviewedSaveAbility['frequency'],outcomes:structuredClone(m.outcomes) as ReviewedSaveAbility['outcomes']};
}

/** Until shared save-outcome choice windows cover these, preserve their
 * existing manual ownership instead of silently using the NPC adapter. */
function planIssue(snapshot:RuleSnapshot<Combatant[]>,d:ReviewedSaveAbility,r:ActionRequest,g:SaveAbilityGeometry){
 const actor=snapshot.state.find(a=>a.id===r.actorId);
 if(!actor)return 'Missing monster ability owner';
 const targets=planReviewedSaveAbilityTargets(snapshot.state,actor,d,r,g);
 if(!targets?.length)return 'No recipients in reviewed area';
 if(targets.some(t=>snapshot.state.some(a=>a.id===t.id&&a.side==='pc'&&(
   a.heroPoints>0&&!g.outcomeWindows||a.conditions.some(c=>c.name==='Monster Warden')||
   ancestryLuckOptions(a,{kind:'save',save:d.save},'failure').length>0||
   ancestryMagicSaveReactions(a,d.traits).length>0
 ))))return 'Save outcome choice or scoped reward not yet migrated';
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
export function choosePublishedMonsterSave(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:SaveAbilityGeometry):ActionRequest|undefined{
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor||actor.attacksThisTurn!==0)return;
 const targets=snapshot.state.filter(a=>a.side==='pc'&&!a.defeated).sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 for(const key of byAction.keys()){
  const d=bindPublishedMonsterSave(actor,key,g);
  if(!d||d.target.kind!=='area')continue;
  for(const target of targets){
   const r=reviewedSaveAbilityRequest(id,actor.id,d.id,{kind:'area',aim:{x:target.x,y:target.y}});
   const plan=planReviewedSaveAbilityTargets(snapshot.state,actor,d,r,g);
   if(!plan?.some(p=>p.id===target.id)||plan.some(p=>snapshot.state.some(a=>a.id===p.id&&a.side===actor.side))||planIssue(snapshot,d,r,g))continue;
   if(previewReviewedSaveAbility(snapshot,d,r,g).allowed)return r;
  }
 }
}
