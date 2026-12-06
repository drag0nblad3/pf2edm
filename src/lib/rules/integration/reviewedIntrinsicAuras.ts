import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {sourceOccurrenceId} from '../core/runtimeOwnership';
import type {StampedRuntimeSource} from '../core/reviewedRollProjection';
import {registerEffectGroup} from '../effects/effectGroups';
import {equalJson} from '../core/predicates';
import type {Json} from '../core/contracts';
import {auraAnchor,type ReviewedAuraDefinition,type ReviewedAuraApplication} from './reviewedAuraMembership';
import type {ReviewedAuraAuthority,ReviewedAuraChildBinding} from './reviewedAuraEffects';
import {settleReviewedAuraBoundary} from './reviewedAuraBoundary';

/** An independently reviewed intrinsic source row, not a spell cast.
 * The campaign acquisition producer supplies a complete stamped census
 * for these rows. No raw imported aura, name match or saved child can mint
 * permission to create a parent. Fixed radius, while acquired, encounter-local. */
export interface ReviewedIntrinsicAura {
 definition:ReviewedAuraDefinition;
 bindings:readonly ReviewedAuraChildBinding[];
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
const equal=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const key=(r:ReviewedIntrinsicAura)=>JSON.stringify([r.definition.occurrence.source.id,r.definition.occurrence.revision,r.definition.occurrence.path]);
function application(row:ReviewedIntrinsicAura,stamp:StampedRuntimeSource):ReviewedAuraApplication{
 return {groupId:'intrinsic-aura:'+sourceOccurrenceId(row.definition.occurrence,stamp.acquisition),originId:stamp.acquisition.ownerId,source:stamp,definition:row.definition};
}
/** Reconcile actual acquisition changes in one private transition with
 * exact parent/child settlement. A missing formerly active acquisition
 * in a COMPLETE census authorizes removal; unknown/stale data blocks.
 * Existing non-intrinsic applications are not touched by this adapter. */
export function reconcileReviewedIntrinsicAuras(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,
 authority:ReviewedAuraAuthority,census:readonly StampedRuntimeSource[],reviewed:readonly ReviewedIntrinsicAura[]){
 if(new Set(reviewed.map(key)).size!==reviewed.length||reviewed.some(r=>('growth' in r.definition&&r.definition.growth!==undefined)||('ownerMayDismiss' in r.definition&&r.definition.ownerMayDismiss!==undefined&&r.definition.ownerMayDismiss!==false)))throw Error('Invalid intrinsic aura review inventory');
 const docs=new Set(reviewed.map(r=>r.definition.occurrence.source.id));
 const relevant=census.filter(s=>docs.has(s.acquisition.documentId));
 if(new Set(relevant.map(s=>JSON.stringify([s.acquisition.ownerId,s.acquisition.instanceId]))).size!==relevant.length)throw Error('Duplicate intrinsic aura acquisition');
 const desired=new Map<string,ReviewedAuraAuthority['applications'][number]>();
 for(const stamp of relevant){
  const a=stamp.acquisition;
  if(a.kind!=='intrinsic'||!['active','inactive'].includes(a.activation)||!actors.some(c=>c.id===a.ownerId))throw Error('Unknown intrinsic aura acquisition');
  const rows=reviewed.filter(r=>r.definition.occurrence.source.id===a.documentId);
  if(rows.some(r=>r.definition.occurrence.revision!==stamp.revision||r.definition.sourceFingerprint!==stamp.fingerprint))throw Error('Stale intrinsic aura acquisition');
  if(a.activation!=='active'||actors.find(c=>c.id===a.ownerId)!.defeated)continue;
  for(const row of rows){
   const app=application(row,stamp);
   desired.set(app.groupId,{application:app,bindings:row.bindings});
  }
 }
 let groups=[...authority.groups];
 const applications:ReviewedAuraAuthority['applications'][number][]=[];
 for(const entry of authority.applications){
  const app=entry.application;
  if(!app.groupId.startsWith('intrinsic-aura:')){
   applications.push(entry);continue;
  }
  const row=reviewed.find(r=>key(r)===key({definition:app.definition,bindings:entry.bindings}));
  if(!row||!equal(row.definition,app.definition)||!equal(row.bindings,entry.bindings)||app.groupId!==application(row,app.source).groupId)throw Error('Unreviewed intrinsic aura parent');
  const group=groups.find(g=>g.id===app.groupId);
  if(!group||group.duration.kind!=='encounter'||group.duration.encounterId!==encounter.id)throw Error('Invalid intrinsic aura parent clock');
  const next=desired.get(app.groupId);
  if(next){
   if(!equal(next,entry))throw Error('Changed intrinsic aura authority');
   applications.push(entry);desired.delete(app.groupId);
  }else applications.push({...entry,application:{...app,source:{...app.source,acquisition:{...app.source.acquisition,activation:'inactive'}}}});
 }
 for(const entry of desired.values()){
  const app=entry.application;
  groups=registerEffectGroup(groups,{id:app.groupId,ownerId:app.originId,sourceId:app.definition.occurrence.source.id,duration:{kind:'encounter',encounterId:encounter.id},members:[auraAnchor(app)]});
  applications.push(entry);
 }
 return settleReviewedAuraBoundary(actors,encounter,tiles,{...authority,groups,applications});
}
