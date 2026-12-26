import type {CharacterSheet} from '../types/pf2e';
import type {CharacterBuilderDraft} from './characterBuilderDraft';
import {auditClassFeatSlots,classFeatSlots,type ClassFeatSlot} from './classFeatSlots';
import {classifyImportedFeat} from './compendium/characterRules';
import {toRecordedFeat} from './characterRecordedChoices';
import {gateChannelsImpulse,kineticGateElements} from './earlyClassFeatures';
import {optionSupport} from './optionSupport';
import {canonicalFeatName,featKind} from './rulesFilter';
import {listCompendiumFeats,lookupCompendiumFeat} from './pf2eRulesCompendium';

/** The 1st-level impulses a Kinetic Gate gives (class-features:IDBB44egwiQ4qZNh). The player
 * chooses each one; nothing here picks for them except the "Use class defaults" template. */
const GATE_LABEL=/^Kinetic Gate \d$/;
export type GateSlot=ClassFeatSlot&{elements:string[]};
type GateDraft=Pick<CharacterBuilderDraft,'className'|'subclassName'|'ancestryName'|'level'|'selectedFeats'>;

/** What a single gate adds besides its two impulses. */
const IMPULSE_JUNCTIONS:Readonly<Record<string,string>>={
 Air:'You can Stride up to half your Speed, or Step.',
 Earth:'You gain a +1 circumstance bonus to AC until the start of your next turn.',
 Fire:'The impulse\'s fire damage die grows by one step.',
 Metal:'Creatures that touch you or hit you in melee without reach take damage equal to half your level (minimum 1) until the start of your next turn.',
 Water:'You can move one creature the impulse affected 5 feet.',
 Wood:'You gain temporary Hit Points equal to your level until the start of your next turn.',
};
export function kineticGateSummary(gate:string):string{
 const elements=kineticGateElements(gate);
 return elements.length===1
  ?`Two 1st-level ${elements[0].toLowerCase()} impulses and the ${elements[0].toLowerCase()} impulse junction, once per round when you use a ${elements[0].toLowerCase()} impulse of 2 or more actions. ${IMPULSE_JUNCTIONS[elements[0]]}`
  :`One 1st-level ${elements.map(e=>e.toLowerCase()).join(' impulse and one 1st-level ')} impulse. A dual gate has no impulse junction at 1st level.`;
}
const gateSlots=(d:GateDraft)=>classFeatSlots(d).filter((s):s is GateSlot=>GATE_LABEL.test(s.label)&&!!s.elements);

export function gateImpulseOptions(slot:Pick<GateSlot,'elements'>):string[]{
 return listCompendiumFeats(f=>f.l===1&&featKind(f)==='class'&&f.t.includes('kineticist')&&f.t.includes('impulse')&&
  gateChannelsImpulse(f.t,slot.elements)).map(f=>f.n).sort((a,b)=>a.localeCompare(b));
}
/** Each gate slot of a draft with the impulse the shared slot audit put in it. */
export function draftGateImpulses(d:GateDraft):{slot:GateSlot;index?:number;impulse?:string}[]{
 if(d.className!=='Kineticist')return [];
 const assigned=[...auditClassFeatSlots(d).assigned];
 return gateSlots(d).map(slot=>{
  const index=assigned.find(([,s])=>s.label===slot.label)?.[0];
  return index===undefined?{slot}:{slot,index,impulse:d.selectedFeats[index]};
 });
}
export function chooseGateImpulse(d:GateDraft,label:string,impulse:string):string[]{
 const current=draftGateImpulses(d).find(g=>g.slot.label===label);
 if(!current||impulse&&!gateImpulseOptions(current.slot).includes(impulse))return d.selectedFeats;
 if(current.index===undefined)return impulse?[...d.selectedFeats,impulse]:d.selectedFeats;
 return d.selectedFeats.flatMap((name,i)=>i!==current.index?[name]:impulse?[impulse]:[]);
}
/** Changing the gate drops only the impulses the new gate cannot channel. */
export function keepGateImpulses(selectedFeats:readonly string[],gate:string):string[]{
 return selectedFeats.filter(name=>{
  const feat=lookupCompendiumFeat(name);
  return !feat?.t.includes('impulse')||gateChannelsImpulse(feat.t,kineticGateElements(gate));
 });
}
const DEFAULT_IMPULSES:Readonly<Record<string,readonly [string,string]>>={
 Air:['Aerial Boomerang','Four Winds'],Earth:['Tremor','Armor in Earth'],Fire:['Flying Flame','Scorching Column'],
 Metal:['Shard Strike','Metal Carapace'],Water:["Winter's Clutch",'Tidal Hands'],Wood:['Timber Sentinel','Fresh Produce'],
};
/** Template picks for "Use class defaults"; the player still reviews and confirms them. */
export function defaultGateImpulses(gate:string):string[]{
 const elements=kineticGateElements(gate);
 return elements.length===1?[...DEFAULT_IMPULSES[elements[0]]]:elements.map(e=>DEFAULT_IMPULSES[e][0]);
}

/** Gate impulses a sheet made in this builder never received (the builder once let them be skipped). */
export function missingGateImpulses(pc:CharacterSheet):{slot:GateSlot;options:string[]}[]{
 if(pc.source!=='builder'||pc.className!=='Kineticist')return [];
 const slots=gateSlots({className:pc.className,subclassName:pc.subclass??'',ancestryName:pc.ancestry,level:pc.level,selectedFeats:[]});
 const held=pc.feats.filter(f=>GATE_LABEL.test(f.slot??''));
 if(!slots.every(s=>s.elements.length)||held.length>=slots.length)return [];
 // An older sheet may hold its one impulse under the other element's label.
 const open=[...slots];
 for(const feat of held){
  const traits=lookupCompendiumFeat(feat.name)?.t??[];
  const at=open.findIndex(s=>gateChannelsImpulse(traits,s.elements));
  open.splice(Math.max(0,at),1);
 }
 const labels=slots.map(s=>s.label).filter(l=>!held.some(f=>f.slot===l));
 const owned=new Set(pc.feats.map(f=>canonicalFeatName(f.name)));
 return open.map((slot,i)=>({slot:{...slot,label:labels[i]},options:gateImpulseOptions(slot).filter(n=>!owned.has(canonicalFeatName(n)))}));
}
/** Add one missed gate impulse the player chose, and record it with the level 1 choices. */
export function addMissingGateImpulse(pc:CharacterSheet,label:string,impulse:string):CharacterSheet|undefined{
 const missing=missingGateImpulses(pc).find(m=>m.slot.label===label);
 if(!missing?.options.includes(impulse))return;
 const feat={...classifyImportedFeat(impulse,'Class',1),slot:label},recorded=toRecordedFeat(feat);
 const creation=pc.creationRecord;
 return {...pc,feats:[...pc.feats,feat],
  ...(creation?{creationRecord:{...creation,startingFeats:[...(creation.startingFeats??[]),recorded],
   ...(creation.builderDraft?{builderDraft:{...creation.builderDraft,selectedFeats:[...creation.builderDraft.selectedFeats,impulse]}}:{})}}:{}),
  ...(pc.levelHistory?{levelHistory:pc.levelHistory.map(row=>row.level===1?{...row,featsGained:[...(row.featsGained??[]),recorded]}:row)}:{})};
}

/** A threshold option reads "path — impulse (source)", then "— train skill" for a skill junction. */
export function thresholdParts(value:string){
 const [path,feat='',train='']=value.split(' — ');
 return {path,feat,name:feat.replace(/ \([^)]*:[^)]*\)$/,''),train};
}
/** Template pick: another junction, with an impulse that plays when the marks are known. */
export function defaultThreshold(options:readonly string[]):string{
 const pool=options.filter(o=>/^Expand: \w+ (critical|resistance|aura) /.test(o));
 return pool.find(o=>['complete','partial'].includes(optionSupport('feat',thresholdParts(o).name)??''))??pool[0]??options[0]??'';
}
