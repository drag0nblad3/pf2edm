import type {Combatant,ImportedFeat,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements} from '../../playerRules';
import {freeForImpulses} from '../effects/createdArmor';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {OVERFLOW_USE,availableBlastJunction,blastJunctionDie,metalJunctionTypes,type MetalJunctionType} from './kineticistJunctions';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';
import {roundUseIssue,type AbilityClock} from './abilityResources';

export const BLAZING_WAVE='kineticist:blazing-wave';
export type SaveImpulseKind='blazing-wave'|'hail-of-splinters'|'shard-strike-shards'|'shard-strike-spines'|'tremor'|'tidal-hands'|'tidal-hands-split'|'flying-flame'|'winters-clutch'|'scorching-column'|'tumbling-lumber'|'tumbling-lumber-left';
export type SaveImpulseChoice={kind:SaveImpulseKind;aim:{x:number;y:number};metalType?:MetalJunctionType;aim2?:{x:number;y:number};path?:{x:number;y:number}[]};
const specs={
 'winters-clutch':{name:"Winter's Clutch",level:1,element:'water',overflow:false,shape:'burst',size:10,type:'cold',die:4,base:2},
 'scorching-column':{name:'Scorching Column',level:1,element:'fire',overflow:true,shape:'burst',size:5,type:'fire',die:6,base:1},
 'flying-flame':{name:'Flying Flame',level:1,element:'fire',overflow:false,shape:'line',size:30,type:'fire',die:6,base:1},
 'tremor':{name:'Tremor',level:1,element:'earth',overflow:true,shape:'burst',size:10,type:'bludgeoning',die:8,base:1},
 'tidal-hands':{name:'Tidal Hands',level:1,element:'water',overflow:true,shape:'cone',size:30,type:'bludgeoning',die:8,base:1},
 'tidal-hands-split':{name:'Tidal Hands',level:1,element:'water',overflow:true,shape:'cone',size:15,type:'bludgeoning',die:8,base:1},
 'blazing-wave':{name:'Blazing Wave',level:4,element:'fire',overflow:true,shape:'cone',size:30,type:'fire',die:6,base:4},
 'hail-of-splinters':{name:'Hail of Splinters',level:1,element:'wood',overflow:true,shape:'cone',size:30,type:'piercing',die:4,base:1},
 'tumbling-lumber':{name:'Tumbling Lumber',level:4,element:'wood',overflow:false,shape:'line',size:30,type:'bludgeoning',die:8,base:2},
 'tumbling-lumber-left':{name:'Tumbling Lumber',level:4,element:'wood',overflow:false,shape:'line',size:30,type:'bludgeoning',die:8,base:2},
 'shard-strike-shards':{name:'Shard Strike',level:1,element:'metal',overflow:false,shape:'cone',size:15,type:'slashing',die:6,base:1},
 'shard-strike-spines':{name:'Shard Strike',level:1,element:'metal',overflow:false,shape:'line',size:30,type:'piercing',die:6,base:1},
} as const;
export function isSaveImpulseKind(kind:string):kind is SaveImpulseKind{return Object.hasOwn(specs,kind);}
function sourceFor(kind:SaveImpulseKind){
 const spec=specs[kind],row=lookupCompendiumFeat(spec.name);
 if(!row?.sourceId||row.l!==spec.level||row.c!=='class'||row.a!==(kind==='scorching-column'?'3':'2')||![spec.element,'impulse','kineticist','primal'].every(t=>row.t.includes(t))||row.t.includes('overflow')!==spec.overflow||isDniFeat(row.n,row.sourceId))return;
 return row;
}
export function saveImpulseKinds(feat:ImportedFeat):SaveImpulseKind[]{
 return (Object.keys(specs) as SaveImpulseKind[]).filter(kind=>{const source=sourceFor(kind);return !!source&&feat.category==='Class'&&feat.publishedFeatSourceId===source.sourceId;});
}
export function isBlazingWaveFeat(feat:ImportedFeat){return saveImpulseKinds(feat).includes('blazing-wave');}
export function saveImpulseActionChoice(id:string,aim:{x:number;y:number},aim2?:{x:number;y:number},path?:{x:number;y:number}[]):SaveImpulseChoice|undefined{
 const [prefix,kind,metal,...rest]=id.split(':');
 if(prefix!=='kineticist'||!isSaveImpulseKind(kind)||rest.length||metal!==undefined&&(!kind.startsWith('shard-strike-')||!metalJunctionTypes.includes(metal as MetalJunctionType)))return;
 return {kind,aim,...(path?{path}:{}),...(aim2?{aim2}:{}),...(metal?{metalType:metal as MetalJunctionType}:{})};
}
export function saveImpulseDefinition(actor:Combatant,clock:AbilityClock,choice:Pick<SaveImpulseChoice,'kind'|'metalType'>):OwnedSaveAbility|undefined{
 const spec=specs[choice.kind],source=sourceFor(choice.kind);
 if(!source||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||actor.level<spec.level||!actor.kineticAuraActive||
 !knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(spec.element)||
 actor.feats?.filter(f=>saveImpulseKinds(f).includes(choice.kind)&&f.level<=actor.level).length!==1||
 cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||!freeForImpulses(actor)||!Number.isSafeInteger(actor.classDC)||actor.classDC!<=0)return;
 if(spec.overflow&&roundUseIssue(actor,OVERFLOW_USE,clock))return;
 const junction=availableBlastJunction(actor,spec.element,spec.type,2,clock,choice.metalType);
 if(choice.metalType!==undefined&&(junction!=='metal'||spec.element!=='metal'))return;
 const lumber=choice.kind==='tumbling-lumber'||choice.kind==='tumbling-lumber-left';
 const count=spec.base+Math.floor((actor.level-spec.level)/(choice.kind==='scorching-column'||lumber?3:2));
 const outcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
 if(choice.kind==='blazing-wave'||choice.kind==='tremor'||lumber)outcomes.criticalFailure.conditions=[{name:'Prone'}];
 if(choice.kind==='hail-of-splinters'){
  outcomes.success.persistent=[{formula:count+'d4',type:'bleed',persistentMultiplier:0.5}];
  outcomes.failure.persistent=[{formula:count+'d4',type:'bleed'}];
  outcomes.criticalFailure.persistent=[{formula:(2*count)+'d4',type:'bleed'}];
 }
 if(choice.kind==='shard-strike-shards')outcomes.criticalFailure.persistent=[{formula:'1d6',type:'bleed'}];
 if(choice.kind==='shard-strike-spines')outcomes.criticalFailure.conditions=[{name:'Clumsy',value:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'}];
 if(choice.kind==='tidal-hands'||choice.kind==='tidal-hands-split')outcomes.criticalFailure.forcedMovement={direction:'away',feet:5};
 const id='kineticist:'+choice.kind+(choice.metalType?':'+choice.metalType:'');
 return {owner:'player',id,source:{id,kind:'feat',name:source.n,origin:source.sourceId},frequency:'unlimited',actions:choice.kind==='scorching-column'?3:2,traits:[spec.element,...(choice.kind==='winters-clutch'?['cold']:[]),'impulse','kineticist','primal','concentrate',...(spec.overflow?['overflow']:[])],save:choice.kind==='tremor'?'fortitude':'reflex',dc:actor.classDC!,magical:true,target:{kind:'area',shape:spec.shape,rangeFt:choice.kind==='tremor'?30:choice.kind==='winters-clutch'||choice.kind==='scorching-column'?60:spec.size,sizeFt:spec.size,includeOrigin:spec.shape==='burst',...(lumber?{secondRow:choice.kind==='tumbling-lumber'?1 as const:-1 as const}:{})},...(lumber?{clearsArea:true as const}:{}),damage:[{formula:count+'d'+blastJunctionDie(spec.die,junction),type:spec.type}],outcomes,...(junction==='fire'||junction==='wood'||junction==='metal'||junction==='earth'?{impulseJunction:junction}:{}),...(choice.metalType?{metalJunctionType:choice.metalType}:{})};
}
export function blazingWaveDefinition(actor:Combatant,clock:AbilityClock){return saveImpulseDefinition(actor,clock,{kind:'blazing-wave'});}
