// Exact low-level poison source reviews. No source-prose inference or live promotion.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {bindAfflictionStageOperations} from '../src/lib/rules/integration/afflictionComposition.ts';
const read=file=>readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const conditionIds={Enfeebled:'conditions:MIRkyAjyBeXivMa7',Clumsy:'conditions:i3OJZU2nk64Df3xm',Stupefied:'conditions:e1XGnhKNSQIm5IXg',Slowed:'conditions:xYTAsEpcJE1Ccni3'};
const condition=(name,value)=>'@UUID[Compendium.pf2e.conditionitems.Item.'+name+']{'+name+' '+value+'}';
const damage=formula=>'@Damage['+formula+'[poison]]';
const families={
 viper:{name:'Viper Venom',slug:'viper-venom',rounds:4,stages:[{formula:'1d8',conditions:[],text:damage('1d8')+' (1 round).'}]},
 serpent:{name:'Serpentfolk Venom',slug:'serpentfolk-venom',rounds:6,stages:[
  {formula:'1d4',conditions:[['Enfeebled',1]],text:damage('1d4')+' damage and '+condition('Enfeebled',1)+' (1 round)'},
  {formula:'2d4',conditions:[['Enfeebled',1]],text:damage('2d4')+' damage and enfeebled 1 (1 round)'}]},
 jungle:{name:'Jungle Drake Venom',slug:'jungle-drake-venom',rounds:6,stages:[1,2].map(v=>({formula:'1d6',conditions:[['Enfeebled',v]],text:damage('1d6')+' damage and '+condition('Enfeebled',v)+' (1 round)'}))},
 imp:{name:'Imp Venom',slug:'imp-venom',rounds:6,stages:[
  {formula:'1d6',conditions:[['Clumsy',1]],text:damage('1d6')+' damage and '+condition('Clumsy',1)+' (1 round)'},
  {formula:'1d6',conditions:[['Clumsy',1],['Slowed',1]],text:damage('1d6')+' damage, clumsy 1, and '+condition('Slowed',1)+' (1 round)'}]},
 doru:{name:'Doru Venom',slug:'doru-venom',rounds:6,stages:[0,1,2].map(v=>({formula:'1d6',conditions:v?[['Stupefied',v]]:[],text:damage('1d6')+' damage'+(v?' and '+condition('Stupefied',v):'')+' (1 round)'}))}
};
const reviews=[
 ['pathfinder-monster-core-001','pathfinder-monster-core:1uVwkGlqYzyWaDMy','TnaXi3v3iBDjotwd','viper',16,['iHa81hIBKMF5eXxi']],
 ['pathfinder-monster-core-001','pathfinder-monster-core:0jSkyGbnMiN6kzwH','TQzV6HYAwG8ru5Jc','serpent',16,['FHyqgRwAZouh37Gw','ewIhUHZqcxVqsG7x','wY7gOSBgpUJ4wcUI']],
 ['pathfinder-monster-core-002','pathfinder-monster-core:X3QcYLr2rBcIsJrC','HTGkYCrWWOoIvAja','serpent',20,['5rN2CIypbGA4N34M']],
 ['pathfinder-monster-core-003','pathfinder-monster-core:y2w2jjs2O3gP0H5v','WLcykyc9hp2QiTO4','serpent',19,['2yuX2a5ufNBYmWHK','H8b5ywUVrI7pjhB8','bMLV80N79GMyKDyo']],
 ['pathfinder-monster-core-002','pathfinder-monster-core:aYDbWuOj66nve8r4','WQqo16zlXzVAyGHX','jungle',24,['qrxSbCbHPvFU1sVs']],
 ['pathfinder-monster-core-003','pathfinder-monster-core:yPYQC2bfOYmqcfIB','hwvMSx3qTN1uk4iN','imp',16,['LD8TK8mGL7ubLU4I']],
 ['pathfinder-monster-core-2-002','pathfinder-monster-core-2:cneF8jYlvluvLkZM','zVDg72KpqmTWTtgS','doru',16,['6jXWp7OM7AukkRT3']]
];
export function readReviewedVenomProfiles(){
 const sources=new Map(),conditions=new Map(read('conditions-001').map(x=>[x.id,x]));
 return reviews.map(([file,parentId,itemId,familyId,dc,weaponIds])=>{
  if(!sources.has(file))sources.set(file,new Map(read(file).map(x=>[x.id,x])));
  const parent=sources.get(file).get(parentId),family=families[familyId],sourceId=parentId+'/item:'+itemId;
  if(!parent||parent.type!=='npc'||parent.license!=='ORC'||parent.publication?.remaster!==true||parent.system.details.level.value>6)throw Error('Stale venom root');
  const matches=parent.items.filter(i=>i.id===sourceId),source=matches[0],s=source?.system;
  const text=['<p><strong>Saving Throw</strong> @Check[fortitude|dc:'+dc+']</p>','<hr />','<p><strong>Maximum Duration</strong> '+family.rounds+' rounds</p>',
   ...family.stages.map((stage,i)=>'<p><strong>Stage '+(i+1)+'</strong> '+stage.text+'</p>')].join('\n');
  if(matches.length!==1||source.name!==family.name||source.type!=='action'||s.slug!==family.slug||s.actionType.value!=='passive'||s.actions.value!==null||!same(s.traits.value,['poison'])||!same(s.rules,[])||s.description.value!==text)throw Error('Stale venom occurrence: '+sourceId);
  const linked=parent.items.filter(w=>w.type==='melee'&&w.system.attackEffects?.value?.includes(family.slug));
  if(!same(linked.map(w=>w.sourceId).sort(),[...weaponIds].sort())||linked.some(w=>!same(w.system.attackEffects.value,[family.slug])||w.system.attackEffects.custom||w.system.description.value!==''||!same(w.system.rules,[])))throw Error('Stale venom Strike links');
  const effects=[],operations=[],stages=family.stages.map((stage,i)=>{
   const add=(id,lifetime,operation)=>{const effectId=JSON.stringify([sourceId,i+1,id]);effects.push({effectId,lifetime});operations.push({effectId,...operation});return effectId;};
   const effectIds=[add('damage','instant',{kind:'damage',formula:stage.formula,damageType:'poison'})];
   for(const [name,value] of stage.conditions){
    const conditionId=conditionIds[name],actual=conditions.get(conditionId);
    if(actual?.type!=='condition'||actual.name!==name)throw Error('Stale venom condition identity');
    effectIds.push(add(conditionId,'stage-bound',{kind:'condition',conditionId,name,value}));
   }
   return {intervalSeconds:6,effectIds};
  });
  const review={definition:{id:sourceId,kind:'poison',maximumSeconds:family.rounds*6,stages},effects,operations};
  bindAfflictionStageOperations(review);
  return {sourceId,sourceFingerprint:hash(source),parentId,parentFingerprint:hash(parent),level:parent.system.details.level.value,name:family.name,save:{statistic:'fortitude',dc},review,weaponBindings:linked.map(w=>({weaponId:w.id,weaponFingerprint:hash(w),effectSlug:family.slug,ranged:w.system.range!==null,traits:w.system.traits.value,productionActivated:false}))};
 });
}
