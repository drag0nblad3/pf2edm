import {explicitEffectTraitImmunities} from './creatureImmunity';
import type {Combatant,CombatEncounterData,GridTile,SaveKey} from '../../../types/pf2e';
import type {RuleIssue} from '../core/contracts';
import type {SourceOccurrence} from '../core/runtimeOwnership';
import type {StampedRuntimeSource} from '../core/reviewedRollProjection';
import type {ReviewedGrantTarget} from '../core/reviewedGrantInventory';
import {validateEffectGroups,type EffectGroup,type EffectMember} from '../effects/effectGroups';
import {validateSpellPoint} from './spellTargeting';
import {durationActivity} from '../effects/durations';

/** Reviewed slice: literal radius, enter-only while-inside linked effects.
 * This contract is a planning input, not a compiler activation decision.
 * Save-gated membership is latched at cast and paid expansions, not movement. */
export interface ReviewedAuraDefinition{
 readonly occurrence:SourceOccurrence;
 readonly sourceFingerprint:string;
 readonly rawFingerprint:string;
 readonly reviewId:string;
 readonly radiusFt:number;
 /** Reviewed incoming effect traits with native whole-effect immunity semantics.
  * Action traits and sensory/complex immunity policies are not inferred. */
 readonly immunityTraits?:readonly ('mental'|'poison'|'disease'|'death'|'sleep'|'fear')[];
 /** Independently reviewed special Sustain; fixed source radius is immutable. */
 readonly growth?:{readonly expandFt:number;readonly maximumRadiusFt:number;readonly frequency:'once-per-round'|'each-action'};
 /** Optional hostile save gate for an aura described directly by its source
  * spell. Only failure and critical failure establish membership eligibility. */
 readonly saveGate?:{readonly save:SaveKey;readonly traits:readonly string[];readonly timing:'initial-and-expansion'};
 readonly ownerMayDismiss?:boolean;
 /** Explicit reviewed native policy for this narrow geometry/lifecycle slice. */
 readonly policy:'native-creature-sides-active-combatants';
 readonly effects:readonly {
  readonly target:ReviewedGrantTarget;
  readonly affects:'all'|'allies'|'enemies';
  readonly includesSelf:boolean;
  readonly events:readonly ['enter'];
  readonly removeOnExit:true;
 }[];
}
export interface ReviewedAuraApplication{
 readonly groupId:string;
 readonly originId:string;
 readonly source:StampedRuntimeSource;
 readonly definition:ReviewedAuraDefinition;
 /** Trusted application lifecycle state, never inferred from saved children. */
 readonly expansion?:{readonly count:number;readonly castRound:number;readonly lastRound?:number};
 readonly saveGate?:{readonly dc:number;readonly affectedIds:readonly string[]};
 /** The apparition its caster dedicated to it (Spiritual Expansion Spell). */
 readonly dedicated?:string;
}
export interface AuraMembershipIntent{
 readonly groupId:string;
 readonly originId:string;
 readonly recipientId:string;
 readonly target:ReviewedGrantTarget;
 /** A stable reversible membership link, NOT a cast/transaction replay ID.
  * The child adapter must own the matching actual effect occurrence. */
 readonly member:EffectMember;
}
export interface AuraMembershipPlan{
 readonly enter:readonly AuraMembershipIntent[];
 readonly exit:readonly AuraMembershipIntent[];
 readonly retained:readonly AuraMembershipIntent[];
 readonly issues:readonly RuleIssue[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const same=(a:EffectMember,b:EffectMember)=>a.kind===b.kind&&a.entityId===b.entityId&&a.occurrenceId===b.occurrenceId;
export function auraAnchor(application:ReviewedAuraApplication):EffectMember{
 const {groupId,originId,definition}=application;
 return {kind:'aura',entityId:originId,occurrenceId:JSON.stringify([groupId,originId,definition.occurrence.path])};
}
export function reviewedAuraRadius(app:ReviewedAuraApplication):number|undefined{
 const {definition:d,expansion:e}=app,g=d.growth;
 if(!g)return e===undefined?d.radiusFt:undefined;
 if(!Number.isSafeInteger(g.expandFt)||g.expandFt<=0||g.expandFt%5!==0||!Number.isSafeInteger(g.maximumRadiusFt)||g.maximumRadiusFt<=d.radiusFt||g.maximumRadiusFt>500||g.maximumRadiusFt%5!==0||!['once-per-round','each-action'].includes(g.frequency)||!e||!Number.isSafeInteger(e.count)||e.count<0||e.count>Math.ceil((g.maximumRadiusFt-d.radiusFt)/g.expandFt)||!Number.isSafeInteger(e.castRound)||e.castRound<1|| (e.count===0?e.lastRound!==undefined:!Number.isSafeInteger(e.lastRound)||e.lastRound!<e.castRound||e.lastRound===e.castRound&&g.frequency!=='each-action')||g.frequency==='once-per-round'&&e.count>0&&e.count>e.lastRound!-e.castRound)return;
 return Math.min(g.maximumRadiusFt,d.radiusFt+e.count*g.expandFt);
}
/** Whether Sustaining it in this round makes it larger. */
export function auraGrowsNow(app:ReviewedAuraApplication,round:number):boolean{
 const {expansion:e,definition:{growth:g}}=app,radius=reviewedAuraRadius(app);
 return !!g&&!!e&&radius!==undefined&&radius<g.maximumRadiusFt&&(g.frequency==='each-action'?round>=e.castRound:round>e.castRound&&e.lastRound!==round);
}
function memberFor(app:ReviewedAuraApplication,e:ReviewedAuraDefinition['effects'][number],recipientId:string):AuraMembershipIntent{
 return {groupId:app.groupId,originId:app.originId,recipientId,target:e.target,
  member:{kind:'other',entityId:recipientId,occurrenceId:JSON.stringify([app.groupId,recipientId,e.target.referenceId])}};
}
/** Read authoritative current combat geometry and the native parent group's
 * current links. Produce intents only. The owning action transaction must
 * apply/remove the actual child effect before appending/detaching members
 * with the existing native group APIs. No separate timers or remembered
 * spatial membership; repeated calls on settled membership are idempotent. */
export function planReviewedAuraMembership(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,
 groups:readonly EffectGroup[],application:ReviewedAuraApplication,nowSeconds?:number):AuraMembershipPlan{
 const issues:RuleIssue[]=[];
 const reject=(code:string,message:string):AuraMembershipPlan=>({enter:[],exit:[],retained:[],issues:[{code,ruleId:application.groupId,message}]});
 const {source,definition:d}=application,radius=reviewedAuraRadius(application);
 const a=source.acquisition,o=d.occurrence;
 const index=/^system\.rules\.(0|[1-9][0-9]*)$/.exec(o.path)?.[1];
 const described=!!d.saveGate&&o.path==='system.description.value'&&o.source.id.startsWith('spells:');
 const gate=application.saveGate;
 const gateValid=d.saveGate?!!gate&&Number.isSafeInteger(gate.dc)&&gate.dc>0&&Array.isArray(gate.affectedIds)&&gate.affectedIds.every(text)&&new Set(gate.affectedIds).size===gate.affectedIds.length&&
   ['fortitude','reflex','will'].includes(d.saveGate.save)&&d.saveGate.timing==='initial-and-expansion'&&Array.isArray(d.saveGate.traits)&&d.saveGate.traits.every(text)&&!!d.growth&&d.effects.every(e=>e.affects==='enemies'&&!e.includesSelf):gate===undefined;
 if(!text(application.groupId)||!text(application.originId)||!text(d.reviewId)||!text(o.source.origin)||
  (!index&&!described)||!gateValid||(d.immunityTraits!==undefined&&(!Array.isArray(d.immunityTraits)||new Set(d.immunityTraits).size!==d.immunityTraits.length||d.immunityTraits.some(t=>!['mental','poison','disease','death','sleep','fear'].includes(t))))||radius===undefined||(d.ownerMayDismiss!==undefined&&typeof d.ownerMayDismiss!=='boolean')||d.policy!=='native-creature-sides-active-combatants'||!hash(d.sourceFingerprint)||!hash(d.rawFingerprint)||source.fingerprint!==d.sourceFingerprint||
  source.revision!==o.revision||a.documentId!==o.source.id||a.ownerId!==application.originId||
  !['active','inactive'].includes(a.activation)||!text(a.instanceId)||!Number.isSafeInteger(d.radiusFt)||d.radiusFt<=0||d.radiusFt%5!==0||d.radiusFt>500||
  !d.effects.length||d.effects.length>64||new Set(d.effects.map(e=>e.target.referenceId)).size!==d.effects.length||
  d.effects.some((e,i)=>!e.target.documentId.startsWith('spell-effects:')&&!e.target.documentId.startsWith('feat-effects:')||
   !hash(e.target.fingerprint)||!['exact-id','reviewed-name','upstream-compiled-name'].includes(e.target.identity)||
   e.target.referenceId!==(described?o.source.id+'/description/ref:'+e.target.documentId:o.source.id+'/rule:'+index+'/ref:'+JSON.stringify(['effects',i,'uuid']))||
   !['all','allies','enemies'].includes(e.affects)||typeof e.includesSelf!=='boolean'||e.removeOnExit!==true||
   e.events.length!==1||e.events[0]!=='enter')){
  return reject('unsupported-aura-review','Exact reviewed source, literal radius and enter-only removable effect dependencies required');
 }
 if(validateEffectGroups(groups))return reject('invalid-aura-groups','Invalid native effect group inventory');
 if(!Number.isSafeInteger(encounter.gridWidth)||!Number.isSafeInteger(encounter.gridHeight)||encounter.gridWidth<=0||encounter.gridHeight<=0||
  new Set(actors.map(c=>c.id)).size!==actors.length||
  actors.some(c=>!text(c.id)||typeof c.defeated!=='boolean'||!['pc','ally','enemy'].includes(c.side)||![c.x,c.y,c.zFt].every(Number.isFinite)||
   !Number.isSafeInteger(c.x)||!Number.isSafeInteger(c.y)||c.x<0||c.y<0||c.x>=encounter.gridWidth||c.y>=encounter.gridHeight))
  return reject('invalid-aura-geometry','Complete actor identities, sides and in-bounds positions required');
 const origin=actors.find(c=>c.id===application.originId);
 const group=groups.find(g=>g.id===application.groupId);
 if(!group||group.ownerId!==application.originId||group.sourceId!==o.source.id||
  !group.members.some(m=>same(m,auraAnchor(application))))
  return reject('unbound-aura-group','Existing exact native parent group and aura occurrence required');
 if(group.duration.kind==='encounter'&&group.duration.encounterId!==encounter.id||
   (group.duration.kind==='turns'||group.duration.kind==='sustained'||group.duration.kind==='daily-preparations')&&group.duration.actorId!==application.originId||
   group.duration.kind==='sustained-turn'&&group.duration.ownerId!==application.originId)
  return reject('invalid-aura-clock','Native group clock must match the owning encounter/origin');
 const durationActive=durationActivity(group.duration,{encounterId:encounter.id,nowSeconds});
 if(a.activation==='active'&&origin&&!origin.defeated&&durationActive===undefined)
  return reject('unknown-aura-clock','Authoritative time required for an absolute aura duration');
 const all=new Map<string,AuraMembershipIntent>();
 const desired=new Map<string,AuraMembershipIntent>();
 // Enumerate exact reviewed child identities from authoritative actors.
 // An absent actor in the complete encounter roster can only contribute a
 // cleanup intent. Reconstruct its exact link from the reviewed dependency,
 // never infer a new application or silently accept arbitrary saved IDs.
 for(const e of d.effects)for(const recipient of actors){
  const intent=memberFor(application,e,recipient.id);all.set(intent.member.occurrenceId,intent);
  if(a.activation!=='active'||durationActive!==true||!origin||origin.defeated||recipient.defeated||recipient.id===origin.id&&!e.includesSelf)continue;
  if(explicitEffectTraitImmunities(recipient,d.immunityTraits).length||gate&&!gate.affectedIds.includes(recipient.id))continue;
  const allied=(origin.side==='enemy')===(recipient.side==='enemy');
  if(e.affects==='allies'&&!allied||e.affects==='enemies'&&allied)continue;
  const point=validateSpellPoint(origin,recipient,radius!,encounter,tileMap);
  if(!point.ok&&point.reason==='invalid-point')return reject('invalid-aura-geometry','Native distance/point unavailable');
  if(point.ok)desired.set(intent.member.occurrenceId,intent);
 }
 const current=new Map<string,AuraMembershipIntent>();
 const anchor=auraAnchor(application);
 for(const link of group.members){
  if(same(link,anchor))continue;
  let intent=all.get(link.occurrenceId);
  if(!intent&&!actors.some(actor=>actor.id===link.entityId)&&text(link.entityId)){
   const exact=d.effects.map(e=>memberFor(application,e,link.entityId)).filter(candidate=>same(link,candidate.member));
   if(exact.length===1)intent=exact[0];
  }
  if(!intent||!same(link,intent.member))return reject('unknown-aura-member','Parent contains a member outside the complete reviewed aura inventory');
  current.set(link.occurrenceId,intent);
 }
 const sorted=(list:AuraMembershipIntent[])=>list.sort((a,b)=>a.member.occurrenceId<b.member.occurrenceId?-1:a.member.occurrenceId>b.member.occurrenceId?1:0);
 return {issues,enter:sorted([...desired].filter(([id])=>!current.has(id)).map(([,v])=>v)),
  exit:sorted([...current].filter(([id])=>!desired.has(id)).map(([,v])=>v)),
  retained:sorted([...desired].filter(([id])=>current.has(id)).map(([,v])=>v))};
}
