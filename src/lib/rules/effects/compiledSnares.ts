import type {ConsumableItem,DegreeOfSuccess,SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {compiledBomb} from './compiledBombs';
import {itemEntries} from '../imports/compiledEntries';
import {validateExplicitSaveOutcomes} from '../integration/spellSaveOutcomes';

export const SNARE_SET='snare.set';
export const CALTROPS='equipment:7fSnvJ2xoSfa6JXD';
/** Something that lasts until the creature Escapes: a hold, a slower Speed or
 * worse attack rolls. One Escape ends everything that one snare did. */
export interface SnareHold {readonly dc:number;readonly rounds?:number;readonly name?:'Immobilized'|'Restrained';readonly speedFt?:number;readonly attack?:number;readonly penalty?:'status'|'circumstance'}
/** What else a result does. */
export interface SnareLeaves {
 /** Pushed the way the snare points. */
 readonly pushFt?:number;
 readonly slowsUntilHealed?:number;
 readonly saves?:{readonly trait:string;readonly type:'status'|'circumstance';readonly value:number;readonly rounds:number};
 /** Powder that gives away an invisible creature. */
 readonly powder?:'hidden'|'concealed';
 /** Everything else a direct hit with the bomb inside does. */
 readonly bombEffects?:true;
 /** Lasts as long as the persistent damage of this result. */
 readonly whilePersistent?:{readonly name:'Clumsy';readonly value:number};
}
/** One use of a snare, as its compiled entry states it. */
export interface CompiledSnare {
 readonly name:string;readonly traits:readonly string[];readonly magical:boolean;
 /** Entering its square, or moving next to it. */
 readonly trigger:'enter'|'adjacent';
 readonly largest?:'medium';
 /** Only a creature with this trait springs it. */
 readonly needs?:'incorporeal'|'spirit';
 /** It fills a 10-foot square, not one square. */
 readonly wide?:true;
 /** Chosen when it is set: where a push goes, which 10-foot square it forms, or which square it throws into. */
 readonly aim?:'direction'|'corner'|'square';
 readonly choices?:readonly {readonly name:string;readonly damageType:string}[];
 /** Made from this many of one moderate alchemical bomb. */
 readonly bombs?:3;
 /** What the creature rolls. A snare with neither only makes itself noticed or changes the ground. */
 readonly save?:SaveKey;readonly skill?:'acrobatics';readonly dc?:number;
 /** Everyone this close to its square. Without it, only the creature that sprang it. */
 readonly radiusFt?:number;
 /** Back the way the creature came. */
 readonly area?:{readonly shape:'line'|'cone';readonly feet:number};
 readonly damage:readonly {readonly formula:string;readonly type:string}[];
 readonly outcomes?:SpellSaveOutcomes;
 readonly holds?:Partial<Readonly<Record<DegreeOfSuccess,readonly SnareHold[]>>>;
 readonly leaves?:Partial<Readonly<Record<DegreeOfSuccess,SnareLeaves>>>;
 readonly ground?:{readonly rounds:string;readonly difficult?:true;readonly darkness?:true};
 /** It keeps working for a while after it is first sprung. */
 readonly again?:{readonly seconds:number;readonly on:readonly ('enter'|'end')[]};
 readonly scatters?:'caltrops';
 /** It lies in the open and is ruined by the first creature it hurts. */
 readonly scattered?:true;
 /** A mine: anyone can prime it, and it lies in the open until it explodes. */
 readonly mine?:true;
 readonly bleeds?:{readonly formula:string;readonly type:'bleed';readonly speedPenaltyFt:number;readonly recoveryInteract:true};
 readonly alert?:'noise'|'flare'|'mark';
}
const facts=['trigger','largest','needs','wide','aim','choices','bombs','save','skill','dc','radiusFt','area','damage','outcomes','holds','leaves','ground','again','scatters','scattered','mine','bleeds','alert'],magic=['arcane','divine','magical','occult','primal'];
const positive=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0,one=(v:unknown,...list:unknown[])=>v===undefined||list.includes(v);
const validHold=(h:SnareHold)=>positive(h.dc)&&(h.rounds===undefined||positive(h.rounds))&&[h.name,h.speedFt,h.attack].filter(v=>v!==undefined).length===1&&(h.name?['Immobilized','Restrained'].includes(h.name)&&!h.penalty:['status','circumstance'].includes(h.penalty!)&&positive(h.rounds)&&(h.speedFt??h.attack)!<0);
const leafFacts=['pushFt','slowsUntilHealed','saves','powder','bombEffects','whilePersistent'];
function valid(d:Omit<CompiledSnare,'name'|'traits'|'magical'>):boolean{
 if(Object.keys(d).some(k=>!facts.includes(k))||!['enter','adjacent'].includes(d.trigger)||!one(d.largest,'medium')||!one(d.needs,'incorporeal','spirit')||!one(d.aim,'direction','corner','square')||!one(d.wide,true)||!one(d.bombs,3)||!one(d.scatters,'caltrops')||!one(d.scattered,true)||!one(d.mine,true)||!one(d.alert,'noise','flare','mark'))return false;
 const rolls=!!d.outcomes;
 if(rolls!==positive(d.dc)||rolls!==((d.save!==undefined)!==(d.skill!==undefined))||rolls&&!!validateExplicitSaveOutcomes(d.outcomes!)||!rolls&&!d.alert&&!d.ground&&!d.scatters)return false;
 if(d.wide&&d.aim!=='corner'||d.ground&&(!/^(?:\d+|\d+d\d+)$/.test(d.ground.rounds)||!d.ground.difficult===!d.ground.darkness||d.ground.difficult&&d.aim!=='corner')||d.scatters&&d.aim!=='square'||d.scattered&&!d.bleeds||d.mine&&(d.scattered||!d.radiusFt||!d.damage.length))return false;
 if(d.area&&(!['line','cone'].includes(d.area.shape)||!positive(d.area.feet))||d.again&&(!positive(d.again.seconds)||!d.again.on.every(m=>['enter','end'].includes(m))))return false;
 return Object.values(d.holds??{}).flat().every(validHold)&&Object.values(d.leaves??{}).every(l=>Object.keys(l).every(k=>leafFacts.includes(k))&&(!l.pushFt||d.aim==='direction'&&l.pushFt%5===0)&&(!l.bombEffects||!!d.bombs)&&(!l.whilePersistent||l.whilePersistent.name==='Clumsy'&&positive(l.whilePersistent.value)));
}
let read:Map<string,CompiledSnare>|undefined;
// Read on first use: the save outcome rules can still be loading when this module is.
const snares=()=>read??=new Map<string,CompiledSnare>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==SNARE_SET)return [];
 const data={damage:[],...effect.data} as unknown as Omit<CompiledSnare,'name'|'traits'|'magical'>,traits=(action.traits.action??[]).map(t=>t.id);
 if(action.effects.length!==1||!data.scattered&&entry.resources[0]?.max!==1||!valid(data))throw Error('Unsupported compiled snare: '+entry.sourceId);
 return [[entry.sourceId,{...data,name:action.source.name,traits,magical:traits.some(t=>magic.includes(t))}] as const];
}));
export const compiledSnare=(sourceId:string|undefined):CompiledSnare|undefined=>sourceId===undefined?undefined:snares().get(sourceId);
/** Bombs a snare can be made from: moderate, 3rd level, damaging, with every
 * effect of their direct hit in play here (no second save, no metal). */
export const snareBombs=():readonly {id:string;name:string}[]=>bombs??=itemEntries.flatMap(e=>{
 const bomb=compiledBomb(e.sourceId),record=lookupEquipment(e.sourceId);
 return bomb?.formula&&record?.l===3&&/\(Moderate\)$/.test(record.n)&&!bomb.save&&!bomb.material&&!bomb.harmsOnly?[{id:e.sourceId,name:record.n.replace(/ \(Moderate\)$/,'')}]:[];
});
let bombs:readonly {id:string;name:string}[]|undefined;
/** The versions its maker picks from, if it comes in several. */
export const snareChoices=(rule:CompiledSnare):readonly {id:string;name:string}[]=>rule.bombs?snareBombs():(rule.choices??[]).map(c=>({id:c.name,name:c.name[0].toUpperCase()+c.name.slice(1)}));
/** What it deals in the version that was made. */
export function snareDamage(rule:CompiledSnare,choice:string|undefined):CompiledSnare['damage']{
 if(rule.choices)return rule.damage.map(d=>({...d,type:rule.choices!.find(c=>c.name===choice)!.damageType}));
 const bomb=rule.bombs&&compiledBomb(choice);
 return bomb?[{formula:bomb.formula!.replace(/^\d+/,n=>String(Number(n)*rule.bombs!)),type:bomb.damageType}]:rule.damage;
}
const springs=(r:CompiledSnare)=>(r.needs?'creature with the '+r.needs+' trait':r.largest?'Small or Medium creature':'Small or larger creature')+(r.trigger==='adjacent'?' moves next to it':r.wide?' enters its 10-foot square':' enters its square');
export function compiledSnareStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 const snare=source&&lookupEquipment(source.id)===source?compiledSnare(source.id):undefined;
 if(!source||!snare||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'other',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t],
  effectNote:snare.scattered?'Scatter them in an empty square next to you (Interact). The first creature to enter must succeed at an Acrobatics check (DC '+snare.dc+') or is hurt and bleeds.':
   snare.mine?'Place and prime it in your own or an adjacent square (2 actions). It explodes when a '+springs(snare)+': '+snare.damage.map(p=>p.formula+' '+p.type).join(' and ')+' within '+snare.radiusFt+' ft, DC '+snare.dc+' basic '+snare.save+'.':
   'Set it in your own or an adjacent square with Quick Snares, Snarecrafter Dedication, Snare Genius (3 actions) or Lightning Snares (1 action). It springs when a '+springs(snare)+(snare.save?': DC '+snare.dc+' '+snare.save:'')+'.'};
}
