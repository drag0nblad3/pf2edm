import {lookupEquipment} from '../../equipmentCompendium';
import type {CompiledEntry,Json} from '../core/contracts';
import {itemEntries} from '../imports/compiledEntries';
import {levelBasedDC} from '../resolution/levelBasedDC';

type Grant=Readonly<Record<string,Json|undefined>>;
export type MutagenFamily='stone-body'|'juggernaut'|'quicksilver'|'ommatophoric'|'cognitive'|'bestial'|'bendy-arm'|'serene'|'silvertongue'|'drakeheart'|'deadweight'|'energy';
/** What one mutagen's own text states, as the live mutagen owners read it.
 * `value` is the one number that the live condition also carries. The
 * counteract numbers are the item's own level and its level-based DC. */
export interface Mutagen {
 readonly family:MutagenFamily;readonly level:number;readonly dc:number;readonly seconds:number;readonly value:number;
 readonly temporaryHp?:number;readonly fortitudeUpgrade?:'success'|'both';readonly speedBonus?:number;readonly reachFt?:number;
 /** How many sizes larger a creature it lets the drinker Shove or Trip. */
 readonly sizeLimit?:number;
 readonly unarmed?:{readonly claw:string;readonly jaws:string;readonly specialization:boolean};
 readonly armorBonus?:number;readonly dexterityCap?:number;
 /** Extra energy damage on a melee weapon hit, and the cone that ends the mutagen. */
 readonly damage?:string;readonly burst?:{readonly dicePerInterval:number;readonly maxDice:number;readonly dc:number};
 readonly skillRank?:{readonly phase:'creation'|'activation';readonly mode:'at-least-trained'|'untrained';readonly intOnly?:true};
}
type Numbers=Omit<Mutagen,'family'|'level'|'dc'|'seconds'>;
interface Family {readonly read:(all:Reader)=>Numbers;readonly grants:(n:Numbers)=>readonly Grant[];readonly drawbacks:(n:Numbers)=>readonly Grant[]}
type Reader=(kind:string,key?:string)=>Json|undefined;

const checks=(value:number,type:string,...skills:string[]):Grant[]=>skills.map(skill=>({kind:'skill-modifier',skill,type,value}));
const recall=(value:number,type:string):Grant=>({kind:'skill-modifier',skill:'any',actions:['recall-knowledge'],type,value});
const save=(name:string,value:number,type:string,traits:string[]=[]):Grant=>({kind:'save-modifier',save:name,traits,type,value});
const attack=(attacks:string,value:number,type:string):Grant=>({kind:'attack-modifier',attacks,type,value});
const recallDegree=(from:string,to:string):Grant=>({kind:'skill-degree',from,to,skill:'any',actions:['recall-knowledge']});
const better=(name:string,which:'success'|'both'|undefined,traits:string[]=[]):Grant[]=>[...(which?[{kind:'save-degree',from:'success',to:'criticalSuccess',save:name,traits}]:[]),...(which==='both'?[{kind:'save-degree',from:'criticalFailure',to:'failure',save:name,traits}]:[])];
const knowledge=['arcana','crafting','lore','occultism','society'],social=['deception','diplomacy','intimidation','performance'];
const mental=(value:number)=>value>=4?'both':value===3?'success':undefined;
const rank=(n:Numbers):Grant[]=>n.skillRank?[{kind:'skill-rank',rank:n.skillRank.mode,chosen:n.skillRank.phase,...(n.skillRank.intOnly?{skills:knowledge}:{})}]:[];
const unarmed=(name:string,formula:string,damageType:string,traits:string[],specialization:boolean):Grant=>({kind:'unarmed-attack',name,formula,damageType,traits,strikingRunes:false,...(specialization?{specialization:true}:{})});

/** Everything the live owner of each family plays, for the numbers it was
 * given. An entry is played only when that is exactly what its text grants. */
const families:Readonly<Record<MutagenFamily,Family>>={
 'stone-body':{read:r=>({value:Number(r('resistance'))}),
  grants:n=>[{kind:'resistance',damageType:'physical',except:['bludgeoning'],value:n.value}],drawbacks:()=>[save('reflex',-2,'untyped'),{kind:'speed-modifier',type:'untyped',value:-10,speeds:'all'}]},
 juggernaut:{read:r=>({value:Number(r('save-modifier')),temporaryHp:Number(r('temporary-hp')),...(r('save-degree','from')?{fortitudeUpgrade:r('save-degree','last')==='failure'?'both' as const:'success' as const}:{})}),
  grants:n=>[save('fortitude',n.value,'item'),{kind:'temporary-hp',value:n.temporaryHp!,renewsAfterFullHealthSeconds:60},...better('fortitude',n.fortitudeUpgrade)],
  drawbacks:()=>[save('will',-2,'untyped'),{kind:'perception-modifier',type:'untyped',value:-2},{kind:'initiative-modifier',type:'untyped',value:-2}]},
 quicksilver:{read:r=>({value:Number(r('skill-modifier')),speedBonus:Number(r('speed-modifier'))}),
  grants:n=>[...checks(n.value,'item','acrobatics','stealth','thievery'),save('reflex',n.value,'item'),attack('dexterity',n.value,'item'),{kind:'speed-modifier',type:'status',value:n.speedBonus!,speeds:'land'}],
  drawbacks:()=>[{kind:'damage-taken',perLevel:2,unrecoverable:true},save('fortitude',-2,'untyped')]},
 ommatophoric:{read:r=>({value:Number(r('perception-modifier'))}),
  grants:n=>[{kind:'sense',sense:'all-around-vision'},{kind:'sense',sense:'low-light-vision'},{kind:'perception-modifier',traits:['visual'],type:'item',value:n.value}],drawbacks:()=>[save('all',-2,'untyped',['visual'])]},
 cognitive:{read:r=>({value:Number(r('skill-modifier')),...(r('skill-rank','rank')?{skillRank:{phase:'creation' as const,mode:'at-least-trained' as const,...(r('skill-rank','skills')?{intOnly:true as const}:{})}}:{})}),
  grants:n=>[...checks(n.value,'item',...knowledge),recall(n.value,'item'),recallDegree('criticalFailure','failure'),...rank(n)],
  drawbacks:()=>[attack('strike',-2,'untyped'),...checks(-2,'untyped','athletics','acrobatics'),{kind:'bulk-limit-decrease',encumbered:2,maximum:4}]},
 bestial:{read:r=>({value:Number(r('skill-modifier')),unarmed:{claw:String(r('unarmed-attack','formula')),jaws:String(r('unarmed-attack','last')),specialization:r('unarmed-attack','specialization')===true}}),
  grants:n=>[...checks(n.value,'item','athletics'),attack('unarmed',n.value,'item'),unarmed('claw',n.unarmed!.claw,'slashing',['agile'],n.unarmed!.specialization),unarmed('jaws',n.unarmed!.jaws,'piercing',[],n.unarmed!.specialization)],
  drawbacks:()=>[save('reflex',-2,'untyped'),...checks(-2,'untyped','acrobatics','stealth')]},
 'bendy-arm':{read:r=>({value:Number(r('skill-modifier')),reachFt:Number(r('reach-increase','feet'))}),
  grants:n=>[{kind:'skill-modifier',skill:'acrobatics',actions:['escape','squeeze','tumble-through'],type:'item',value:n.value},{kind:'reach-increase',feet:n.reachFt!}],
  drawbacks:()=>[...checks(-1,'untyped','athletics','stealth','thievery'),attack('all',-1,'untyped'),{kind:'damage-per-die',value:-1,damage:['weapon','unarmed']}]},
 serene:{read:r=>({value:Number(r('skill-modifier'))}),
  grants:n=>[save('will',n.value,'item'),{kind:'perception-modifier',type:'item',value:n.value},...checks(n.value,'item','medicine','nature','religion','survival'),...(n.value<4?[save('will',n.value+1,'item',['mental'])]:[]),...better('will',mental(n.value),['mental'])],
  drawbacks:()=>[attack('all',-1,'untyped'),{kind:'spell-dc-modifier',spells:'offensive',type:'untyped',value:-1},{kind:'damage-per-die',value:-1,damage:['weapon','unarmed','spell']}]},
 silvertongue:{read:r=>({value:Number(r('skill-modifier')),skillRank:{phase:'activation',mode:'untrained'}}),
  grants:n=>[...checks(n.value,'item',...social),...social.map(skill=>({kind:'skill-degree',from:'criticalFailure',to:'failure',skill}))],
  drawbacks:n=>[...checks(-2,'item',...knowledge),...rank(n),recallDegree('failure','criticalFailure')]},
 drakeheart:{read:r=>({value:Number(r('perception-modifier')),armorBonus:Number(r('ac-modifier')),dexterityCap:Number(r('dexterity-cap'))}),
  grants:n=>[{kind:'ac-modifier',type:'item',value:n.armorBonus!,proficiency:'worn-armor'},{kind:'dexterity-cap',value:n.dexterityCap!},{kind:'perception-modifier',type:'item',value:n.value},{kind:'action',action:'final-surge',ends:true}],
  drawbacks:()=>[save('will',-1,'untyped'),save('reflex',-1,'untyped'),recall(-1,'untyped')]},
 deadweight:{read:r=>({value:Number(r('skill-modifier')),sizeLimit:Number(r('maneuver-size','sizes')??1)}),
  grants:n=>[{kind:'skill-modifier',skill:'athletics',actions:['shove','trip'],type:'item',value:n.value},...['fortitude','reflex'].map(name=>({kind:'save-dc-modifier',save:name,against:['shove','trip'],type:'item',value:n.value})),
   {kind:'save-modifier',save:'all',traits:[],inflicts:['forced-movement','prone'],type:'item',value:n.value},...(n.sizeLimit!>1?[{kind:'maneuver-size',actions:['shove','trip'],sizes:n.sizeLimit!}]:[])],
  drawbacks:()=>[{kind:'condition',condition:'encumbered',removable:false}]},
 energy:{read:r=>({value:Number(r('resistance')),damage:String(r('strike-damage','formula')),...(r('burst','dc')?{burst:{dicePerInterval:Number(r('burst','dicePerInterval')),maxDice:Number(r('burst','maxDice')),dc:Number(r('burst','dc'))}}:{})}),
  grants:n=>[{kind:'attunement',options:['acid','cold','electricity','fire'],chosen:'creation'},{kind:'resistance',damageType:'attuned',value:n.value},{kind:'strike-damage',attacks:'melee-weapon',formula:n.damage!,damageType:'attuned'},
   ...(n.burst?[{kind:'burst',area:'cone',feet:30,actions:2,ends:true,damageType:'attuned',intervalSeconds:600,die:6,save:'reflex',basic:true,...n.burst}]:[])],
  drawbacks:()=>[{kind:'weakness',damageType:'not-attuned',value:5}]},
};
const ordered=(grants:readonly Grant[])=>grants.map(g=>JSON.stringify(Object.entries(g).sort(([a],[b])=>a<b?-1:1))).sort().join('\n');
/** The one family that plays exactly these grants, with its numbers. */
export function mutagenOf(data:Readonly<Record<string,Json|undefined>>):Omit<Mutagen,'level'|'dc'>|undefined{
 const grants=(Array.isArray(data.grants)?data.grants:[]) as readonly Grant[],drawbacks=(Array.isArray(data.drawbacks)?data.drawbacks:[]) as readonly Grant[];
 // 'last' reads the result or formula of the last grant of a kind that has two.
 const read:Reader=(kind,key='value')=>{const mine=grants.filter(g=>g.kind===kind);return key==='last'?mine.at(-1)?.to??mine.at(-1)?.formula:mine[0]?.[key];};
 const matches=(Object.keys(families) as MutagenFamily[]).flatMap(family=>{
  const {read:numbers,...plays}=families[family],n=numbers(read);
  return ordered(plays.grants(n))===ordered(grants)&&ordered(plays.drawbacks(n))===ordered(drawbacks)?[{family,seconds:Number(data.seconds),...n}]:[];
 });
 return matches.length===1&&Number.isSafeInteger(data.seconds)&&Number(data.seconds)>0?matches[0]:undefined;
}
function playable(entry:CompiledEntry):[string,Mutagen][]{
 const effect=entry.actions.find(a=>a.automation==='automated')?.effects.find(e=>e.type==='item.mutagen');
 if(!effect)return [];
 const mutagen=mutagenOf(effect.data),level=lookupEquipment(entry.sourceId)?.l;
 if(!mutagen||level===undefined)throw Error('Unsupported compiled mutagen: '+entry.sourceId);
 return [[entry.sourceId,{level,dc:levelBasedDC(level),...mutagen}]];
}
/** Every mutagen that plays from its compiled entry. */
export const compiledMutagens:Readonly<Record<string,Mutagen>>=Object.fromEntries(itemEntries.flatMap(playable));
export const compiledMutagen=(sourceId:string|undefined):Mutagen|undefined=>sourceId!==undefined&&Object.hasOwn(compiledMutagens,sourceId)?compiledMutagens[sourceId]:undefined;
/** The skill one mutagen changes, chosen when it is made or when it is drunk. */
export type MutagenSkillRule=NonNullable<Mutagen['skillRank']>&{readonly value:number;readonly seconds:number};
export function mutagenSkillRule(sourceId:string|undefined):MutagenSkillRule|undefined{
 const m=compiledMutagen(sourceId);
 return m?.skillRank?{...m.skillRank,value:m.value,seconds:m.seconds}:undefined;
}
/** The mutagens of one family, by source ID. */
export const mutagensOf=(family:MutagenFamily):Readonly<Record<string,Mutagen>>=>Object.fromEntries(Object.entries(compiledMutagens).filter(([,m])=>m.family===family));
