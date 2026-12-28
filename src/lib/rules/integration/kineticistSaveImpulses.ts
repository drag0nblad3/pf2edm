import type {Combatant,DegreeOfSuccess,ImportedFeat,SpellSaveOutcome,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements,type BlastElement} from '../../playerRules';
import {freeForImpulses} from '../effects/createdArmor';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {OVERFLOW_USE,availableBlastJunction,blastJunctionDie,metalJunctionTypes,type MetalJunctionType} from './kineticistJunctions';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';
import {roundUseIssue,type AbilityClock} from './abilityResources';

export const BLAZING_WAVE='kineticist:blazing-wave';
/** One row for each impulse that is an area, damage and a save. `every` is how many levels add a die. */
interface SaveImpulseSpec {
 readonly name:string;readonly level:number;readonly elements:readonly BlastElement[];readonly overflow?:true;
 readonly shape:'burst'|'cone'|'line';readonly size:number;/** For a burst: how far away its corner can be. */readonly rangeFt?:number;
 readonly type:string;readonly die:number;readonly base:number;readonly every?:3|4;
 readonly actions?:3;readonly save?:'fortitude';/** Besides the elements and those of every impulse. */readonly traits?:readonly string[];
 /** Damage of a second type. */
 readonly also?:(level:number)=>{formula:string;type:string};
 /** What a result adds to the damage of a basic save. */
 readonly adds?:(dice:number)=>Partial<Record<DegreeOfSuccess,Partial<SpellSaveOutcome>>>;
 /** The second row of a 10-foot-wide line; whoever fails is pushed out of it. */
 readonly secondRow?:1|-1;
 readonly leaves?:NonNullable<OwnedSaveAbility['leaves']>;
}
const row=<T extends Record<string,SaveImpulseSpec>>(rows:T):Readonly<Record<keyof T,SaveImpulseSpec>>=>rows;
const push=(feet:number)=>({forcedMovement:{direction:'away' as const,feet}});
const until=(name:'Clumsy'|'Dazzled'|'Blinded',value?:number)=>({name,...(value?{value}:{}),durationRounds:1,expiresOn:'caster' as const,expiresAt:'start' as const});
const prone={conditions:[{name:'Prone' as const}]};
const lumber={name:'Tumbling Lumber',level:4,elements:['wood'],shape:'line',size:30,type:'bludgeoning',die:8,base:2,every:3,adds:()=>({criticalFailure:prone})} as const;
const specs=row({
 'winters-clutch':{name:"Winter's Clutch",level:1,elements:['water'],shape:'burst',size:10,rangeFt:60,type:'cold',die:4,base:2,traits:['cold']},
 'scorching-column':{name:'Scorching Column',level:1,elements:['fire'],overflow:true,shape:'burst',size:5,rangeFt:60,type:'fire',die:6,base:1,every:3,actions:3},
 'flying-flame':{name:'Flying Flame',level:1,elements:['fire'],shape:'line',size:30,type:'fire',die:6,base:1},
 'aerial-boomerang':{name:'Aerial Boomerang',level:1,elements:['air'],shape:'line',size:60,type:'slashing',die:4,base:2},
 'tremor':{name:'Tremor',level:1,elements:['earth'],overflow:true,shape:'burst',size:10,rangeFt:30,type:'bludgeoning',die:8,base:1,save:'fortitude',adds:()=>({criticalFailure:prone})},
 'tidal-hands':{name:'Tidal Hands',level:1,elements:['water'],overflow:true,shape:'cone',size:30,type:'bludgeoning',die:8,base:1,adds:()=>({criticalFailure:push(5)})},
 'tidal-hands-split':{name:'Tidal Hands',level:1,elements:['water'],overflow:true,shape:'cone',size:15,type:'bludgeoning',die:8,base:1,adds:()=>({criticalFailure:push(5)})},
 'blazing-wave':{name:'Blazing Wave',level:4,elements:['fire'],overflow:true,shape:'cone',size:30,type:'fire',die:6,base:4,adds:()=>({criticalFailure:prone})},
 'hail-of-splinters':{name:'Hail of Splinters',level:1,elements:['wood'],overflow:true,shape:'cone',size:30,type:'piercing',die:4,base:1,
  adds:n=>({success:{persistent:[{formula:n+'d4',type:'bleed',persistentMultiplier:0.5}]},failure:{persistent:[{formula:n+'d4',type:'bleed'}]},criticalFailure:{persistent:[{formula:2*n+'d4',type:'bleed'}]}})},
 'tumbling-lumber':{...lumber,secondRow:1},
 'tumbling-lumber-left':{...lumber,secondRow:-1},
 'shard-strike-shards':{name:'Shard Strike',level:1,elements:['metal'],shape:'cone',size:15,type:'slashing',die:6,base:1,adds:()=>({criticalFailure:{persistent:[{formula:'1d6',type:'bleed'}]}})},
 'shard-strike-spines':{name:'Shard Strike',level:1,elements:['metal'],shape:'line',size:30,type:'piercing',die:6,base:1,adds:()=>({criticalFailure:{conditions:[until('Clumsy',1)]}})},
 'driving-rain':{name:'Driving Rain',level:6,elements:['water'],overflow:true,shape:'burst',size:15,rangeFt:120,type:'bludgeoning',die:8,base:3,actions:3,leaves:{terrain:'concealment',rounds:1}},
 'rising-hurricane':{name:'Rising Hurricane',level:6,elements:['air','water'],overflow:true,shape:'burst',size:15,rangeFt:120,type:'bludgeoning',die:6,base:2,every:3,actions:3,save:'fortitude',traits:['composite']},
 'roiling-mudslide':{name:'Roiling Mudslide',level:6,elements:['earth','water'],shape:'cone',size:30,type:'bludgeoning',die:8,base:2,every:4,save:'fortitude',adds:()=>({failure:push(5),criticalFailure:push(10)})},
 'weight-of-stone':{name:'Weight of Stone',level:6,elements:['earth'],overflow:true,shape:'burst',size:10,rangeFt:120,type:'bludgeoning',die:8,base:4,actions:3},
 'retch-rust':{name:'Retch Rust',level:8,elements:['metal'],overflow:true,shape:'cone',size:30,type:'slashing',die:10,base:4,save:'fortitude'},
 'solar-detonation':{name:'Solar Detonation',level:8,elements:['fire'],overflow:true,shape:'burst',size:20,rangeFt:60,type:'fire',die:6,base:6,actions:3,traits:['incapacitation','vitality'],
  also:level=>({formula:2+Math.floor((level-8)/2)+'d6',type:'vitality'}),
  adds:()=>({success:{conditions:[until('Dazzled')]},failure:{conditions:[until('Blinded')]},criticalFailure:{conditions:[{name:'Blinded',durationRounds:10}]}})},
 'storm-spiral':{name:'Storm Spiral',level:8,elements:['air'],overflow:true,shape:'burst',size:20,rangeFt:60,type:'electricity',die:12,base:3,every:3,actions:3,traits:['electricity','sonic'],
  also:()=>({formula:'1d10',type:'sonic'}),
  adds:()=>({failure:{conditions:[{name:'Deafened',durationRounds:1,expiresOn:'target',expiresAt:'end'}]},criticalFailure:{conditions:[{name:'Deafened',durationRounds:10}]}})},
});
export type SaveImpulseKind=keyof typeof specs;
export type SaveImpulseChoice={kind:SaveImpulseKind;aim:{x:number;y:number};metalType?:MetalJunctionType;aim2?:{x:number;y:number};path?:{x:number;y:number}[]};
/** How tall the column of a burst is, when it is a column and not a sphere. */
export const impulseColumnFt=(id:string):number|undefined=>({'kineticist:scorching-column':30,'kineticist:weight-of-stone':80,'kineticist:rising-hurricane':40} as Readonly<Record<string,number>>)[id];
export const AERIAL_BOOMERANG='kineticist:aerial-boomerang';
/** The boomerang still in the air. It can come back from its owner's next turn on. */
export function flyingBoomerang(actor:Combatant){
 const zone=actor.temporaryTerrain?.find(z=>z.sourceId===AERIAL_BOOMERANG);
 return zone&&{x:zone.cells[0].x,y:zone.cells[0].y,zFt:zone.cells[0].elevationFt,returns:zone.duration.remaining===1};
}
export const withoutBoomerang=(state:readonly Combatant[],ownerId:string):Combatant[]=>state.map(c=>{
 if(c.id!==ownerId||!c.temporaryTerrain?.some(z=>z.sourceId===AERIAL_BOOMERANG))return c;
 const left=c.temporaryTerrain.filter(z=>z.sourceId!==AERIAL_BOOMERANG);
 return {...c,temporaryTerrain:left.length?left:undefined};
});
export const saveImpulseActions=(kind:SaveImpulseKind)=>specs[kind].actions??2;
const isMetal=(kind:SaveImpulseKind)=>specs[kind].elements.includes('metal');
export function isSaveImpulseKind(kind:string):kind is SaveImpulseKind{return Object.hasOwn(specs,kind);}
function sourceFor(kind:SaveImpulseKind){
 const spec=specs[kind],row=lookupCompendiumFeat(spec.name);
 if(!row?.sourceId||row.l!==spec.level||row.c!=='class'||row.a!==String(saveImpulseActions(kind))||![...spec.elements,...(spec.traits??[]),'impulse','kineticist','primal'].every(t=>row.t.includes(t))||row.t.includes('overflow')!==!!spec.overflow||isDniFeat(row.n,row.sourceId))return;
 return row;
}
export function saveImpulseKinds(feat:ImportedFeat):SaveImpulseKind[]{
 return (Object.keys(specs) as SaveImpulseKind[]).filter(kind=>{const source=sourceFor(kind);return !!source&&feat.category==='Class'&&feat.publishedFeatSourceId===source.sourceId;});
}
export function isBlazingWaveFeat(feat:ImportedFeat){return saveImpulseKinds(feat).includes('blazing-wave');}
export function saveImpulseActionChoice(id:string,aim:{x:number;y:number},aim2?:{x:number;y:number},path?:{x:number;y:number}[]):SaveImpulseChoice|undefined{
 const [prefix,kind,metal,...rest]=id.split(':');
 if(prefix!=='kineticist'||!isSaveImpulseKind(kind)||rest.length||metal!==undefined&&(!isMetal(kind)||!metalJunctionTypes.includes(metal as MetalJunctionType)))return;
 return {kind,aim,...(path?{path}:{}),...(aim2?{aim2}:{}),...(metal?{metalType:metal as MetalJunctionType}:{})};
}
export function saveImpulseDefinition(actor:Combatant,clock:AbilityClock,choice:Pick<SaveImpulseChoice,'kind'|'metalType'>):OwnedSaveAbility|undefined{
 const spec=specs[choice.kind],source=sourceFor(choice.kind),known=knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]);
 const hasOverlap=actor.level>=8&&!!actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&(f.publishedFeatSourceId==='feats:mIL5Qw3mBgvNggZ0'||f.name.trim().toLowerCase()==='elemental overlap'));
 const elementEligible=spec.elements.every(e=>known.includes(e))||(hasOverlap&&spec.elements.length>1&&spec.elements.some(e=>known.includes(e)));
 if(!source||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||actor.level<spec.level||!actor.kineticAuraActive||
 !elementEligible||
 actor.feats?.filter(f=>saveImpulseKinds(f).includes(choice.kind)&&f.level<=actor.level).length!==1||
 cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||!freeForImpulses(actor)||!Number.isSafeInteger(actor.classDC)||actor.classDC!<=0)return;
 if(spec.overflow&&roundUseIssue(actor,OVERFLOW_USE,clock))return;
 // An impulse of two elements can use the junction of either.
 const junction=spec.elements.map(e=>availableBlastJunction(actor,e,spec.type,2,clock,choice.metalType)).find(j=>!!j);
 if(choice.metalType!==undefined&&junction!=='metal')return;
 const count=spec.base+Math.floor((actor.level-spec.level)/(spec.every??2)),adds=spec.adds?.(count);
 const result=(degree:DegreeOfSuccess,damageMultiplier:0|0.5|1|2):SpellSaveOutcome=>({damageMultiplier,conditions:[],...adds?.[degree]});
 const outcomes:SpellSaveOutcomes={criticalSuccess:result('criticalSuccess',0),success:result('success',0.5),failure:result('failure',1),criticalFailure:result('criticalFailure',2)};
 const id='kineticist:'+choice.kind+(choice.metalType?':'+choice.metalType:''),traits=['impulse','kineticist','primal','concentrate',...(spec.overflow?['overflow']:[])];
 return {owner:'player',id,source:{id,kind:'feat',name:source.n,origin:source.sourceId},frequency:'unlimited',actions:spec.actions??2,traits:[...spec.elements,...(spec.traits??[]),...traits],save:spec.save??'reflex',dc:actor.classDC!,magical:true,
  target:{kind:'area',shape:spec.shape,rangeFt:spec.rangeFt??spec.size,sizeFt:spec.size,includeOrigin:spec.shape==='burst',...(spec.secondRow?{secondRow:spec.secondRow}:{})},...(spec.secondRow?{clearsArea:true as const}:{}),
  damage:[{formula:count+'d'+blastJunctionDie(spec.die,junction),type:spec.type},...(spec.also?[spec.also(actor.level)]:[])],outcomes,...(spec.leaves?{leaves:spec.leaves}:{}),
  ...(junction==='fire'||junction==='wood'||junction==='metal'||junction==='earth'?{impulseJunction:junction}:{}),...(choice.metalType?{metalJunctionType:choice.metalType}:{})};
}
export function blazingWaveDefinition(actor:Combatant,clock:AbilityClock){return saveImpulseDefinition(actor,clock,{kind:'blazing-wave'});}
