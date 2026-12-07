// Independently reviewed source-pinned stage data; not a prose inference pass.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lowerReviewedDuration} from '../src/lib/rules/effects/reviewedDurationTranslation.ts';
import {stageEffectIds,validateReviewedAfflictionStageProfile} from '../src/lib/rules/integration/reviewedAfflictionStages.ts';
const root=new URL('../data/pf2e-source/',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8').trim().split('\n').map(JSON.parse);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const approvals=JSON.parse(readFileSync(new URL('./primitive-affliction-stage-approvals.json',import.meta.url),'utf8'));
const conditionCatalog=new Map(read('conditions-001.jsonl').map(x=>[x.id,x]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function materializeReviewedAffliction(source,approval,identity,conditions=conditionCatalog){
 if(!source||source.id!==identity.id||hash(source)!==identity.fingerprint||source.name!==approval.name||source.type!=='action'||
    source.system.actionType?.value!=='passive'||source.system.actions?.value!==null||
    !same(source.system.traits?.value,approval.virulent===true?['disease','virulent']:['disease'])||!same(source.system.rules,[])||
    approval.kind!=='disease'||approval.save.statistic!=='fortitude'||!approval.stages.length||approval.virulent!==undefined&&approval.virulent!==true)
  throw Error('Stale or unsupported reviewed affliction source');
 const grants=[],stages=[],description=['<p><strong>Saving Throw</strong> @Check[fortitude|dc:'+approval.save.dc+']</p>'];
 let rolledOnset,onsetSeconds;
 if(approval.onset){
  const onset=approval.onset;
  if(onset.kind==='single-die'){
   const duration=lowerReviewedDuration({value:1,unit:onset.unit});
   if(!duration.ok||duration.template.kind!=='elapsed'||![4,6,8,10,12,20].includes(onset.dieSides)||!['minutes','hours','days','weeks'].includes(onset.unit))throw Error('Unbound rolled onset');
   rolledOnset={dieSides:onset.dieSides,unitSeconds:duration.template.seconds};
   const formula='1d'+onset.dieSides;
   description.push('<p><strong>Onset</strong> [[/gmr '+formula+' #'+onset.unit+']]{'+formula+' '+onset.unit+'}</p>');
  }else if(onset.kind==='fixed'){
   const duration=lowerReviewedDuration({value:onset.value,unit:onset.unit});
   if(!duration.ok||duration.template.kind!=='elapsed')throw Error('Unbound fixed onset');
   onsetSeconds=duration.template.seconds;
   description.push('<p><strong>Onset</strong> '+onset.value+' '+onset.unit+'</p>');
  }else throw Error('Unsupported onset review');
 }
 if(approval.separator!==undefined&&approval.separator!==false||approval.trailingPeriod!==undefined&&approval.trailingPeriod!==true)throw Error('Unsupported source presentation review');
 if(approval.separator!==false)description.push('<hr />');
 for(const [i,stage] of approval.stages.entries()){
  const duration=lowerReviewedDuration(stage.duration);
  if(!duration.ok||duration.template.kind!=='elapsed')throw Error('Unbound stage interval');
  const members=[],labels=[];
  for(const c of stage.conditions){
   const actual=conditions.get(c.id);
   if(!actual||hash(actual)!==c.fingerprint||actual.name!==c.name||actual.type!=='condition')throw Error('Stale reviewed condition identity');
   members.push({conditionId:c.id,name:c.name,value:c.value});
   labels.push('@UUID[Compendium.pf2e.conditionitems.Item.'+c.name+']{'+c.name+' '+c.value+'}');
  }
  // Match this deliberately bounded complete source format, not a regex
  // guess about omitted qualifiers, conditions with recovery or other effects.
  description.push('<p><strong>Stage '+(i+1)+'</strong> '+(labels.length?labels.join(' and '):'carrier with no ill effect')+' ('+stage.duration.value+' '+stage.duration.unit+')'+(approval.trailingPeriod&&i===approval.stages.length-1?'.':'')+'</p>');
  grants.push(members);
  stages.push({intervalSeconds:duration.template.seconds,effectIds:stageEffectIds(source.id,i+1,members)});
 }
 if(source.system.description?.value!==description.join('\n'))throw Error('Stage declaration does not exactly match independently reviewed profile');
 const result={sourceId:source.id,sourceFingerprint:identity.fingerprint,save:approval.save,definition:{id:source.id,kind:approval.kind,stages,...(approval.virulent?{virulent:true}:{}),...(onsetSeconds!==undefined?{onsetSeconds}:{})},grants,...(rolledOnset?{rolledOnset}:{})};
 validateReviewedAfflictionStageProfile(result);
 return result;
}
export function readReviewedAfflictionProfiles(){
 const seen=new Set(),profiles=[];
 for(const approval of approvals){
  const docs=new Map(),visit=x=>{docs.set(x.id,x);for(const item of x.items??[])visit(item);};
  for(const row of read(approval.archiveFile))visit(row);
  for(const identity of approval.sources){
   if(seen.has(identity.id))throw Error('Duplicate reviewed affliction source');
   seen.add(identity.id);profiles.push(materializeReviewedAffliction(docs.get(identity.id),approval,identity));
  }
 }
 return profiles;
}
// Exact source-context review: the weapon attackEffects field is the
// exposure link, not the disease's name appearing elsewhere in prose.
// Co-riders and area effects retain explicit owner blockers.
const strikeReview={
 'Avernal Fever':{weapon:'kwMV2uj1jCdvIm7J',slug:'avernal-fever',name:'Beard'},
 'Cocytan Filth':{weapon:'DlQoJTMEjgmsWgCa',slug:'cocytan-filth',name:'Mandibles'}
};
export function readReviewedAfflictionExposureBindings(){
 const bindings=[],blocked=[];
 for(const approval of approvals){
  const roots=new Map(read(approval.archiveFile).map(x=>[x.id,x]));
  for(const identity of approval.sources){
   const parentId=identity.id.split('/item:')[0],parent=roots.get(parentId);
   const source=parent?.items?.find(i=>i.id===identity.id);
   materializeReviewedAffliction(source,approval,identity);
   const base={sourceId:identity.id,sourceFingerprint:identity.fingerprint,parentId,parentFingerprint:hash(parent)};
   const review=strikeReview[approval.name];
   if(review){
    const weaponId=parentId+'/item:'+review.weapon,weapon=parent.items.find(i=>i.id===weaponId);
    if(!weapon||weapon.type!=='melee'||weapon.name!==review.name||weapon.system.description?.value!==''||
       !same(weapon.system.attackEffects?.value,[review.slug])||weapon.system.attackEffects?.custom)
      throw Error('Stale reviewed affliction Strike linkage');
    bindings.push({...base,weaponId,weaponFingerprint:hash(weapon),trigger:'ordinary-strike-hit',effectSlug:review.slug});
   }else if(parentId==='pathfinder-bestiary-2:le7VaOJyQQnl37Wa'){
    const weapon=parent.items.find(i=>i.id===parentId+'/item:n6zbDHFEoD3NyVNv');
    if(!weapon||weapon.type!=='melee'||!same(weapon.system.attackEffects?.value,['attach','tick-fever']))throw Error('Stale co-rider review');
    blocked.push({...base,triggerId:weapon.id,triggerFingerprint:hash(weapon),reason:'attach-co-rider-order-unbound'});
   }else if(parentId==='pathfinder-bestiary-2:jgMFqFDNUWsrnnBH'){
    const action=parent.items.find(i=>i.id===parentId+'/item:fVaZtygxTBUfppLk');
    if(!action||action.type!=='action'||action.system.description?.value!=="<p>Each enemy in the swarm's space takes @Damage[3d6[piercing]|options:area-damage] damage (@Check[reflex|dc:28|basic|options:area-effect] save) plus Cling and exposure to tick fever.</p>")throw Error('Stale area exposure review');
    blocked.push({...base,triggerId:action.id,triggerFingerprint:hash(action),reason:'area-cling-and-exposure-order-unbound'});
   }else throw Error('Missing explicit affliction exposure review');
  }
 }
 return {bindings,blocked};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const out=process.argv[2];if(!out)throw Error('Expected output path');
 const profiles=readReviewedAfflictionProfiles(),exposure=readReviewedAfflictionExposureBindings();
 writeFileSync(out,JSON.stringify({schemaVersion:1,profiles,exposure,productionActivated:0},null,2)+'\n',{flag:'wx'});
 console.log('REVIEWED_AFFLICTION_STAGES '+JSON.stringify({sources:profiles.length,stages:profiles.reduce((n,p)=>n+p.grants.length,0),strikeExposureCandidates:exposure.bindings.length,blockedExposure:exposure.blocked.length,productionActivated:0}));
}
