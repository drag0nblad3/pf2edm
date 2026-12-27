import type {Combatant} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';

/** Ordinary sense authority from the generated bestiary. No dependence on
 * creature names, descriptions, action IDs, or a second saved sense ledger. */
type SenseSource={id:string;senses?:{type:string;range?:number;acuity?:string}[];abilities?:{name:string;action:string;actions:number|null;traits:string[];text:string;slug?:string}[]};
const sources=new Map((raw as unknown as SenseSource[]).map(c=>[c.id,c]));
export const publishedSenseSource=(id:string)=>sources.get(id);
export function ownedSenseSource(actor:Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'>>):SenseSource|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 return publishedSenseSource(root.parentId);
}
export function publishedSenseRange(source:SenseSource|undefined,type:'scent'|'wavesense'|'tremorsense',acuity:'imprecise'|'precise'):number|undefined{
 const rows=source?.senses?.filter(s=>s.type===type)??[];
 const s=rows[0];
 return rows.length===1&&s.acuity===acuity&&Number.isSafeInteger(s.range)&&s.range!>0?s.range:undefined;
}
export const impreciseRange=(source:SenseSource|undefined,type:'scent'|'wavesense'|'tremorsense')=>publishedSenseRange(source,type,'imprecise');

/** Source-owned, sightless published creatures with a single precise motion sense.
 * Keep other mixtures of senses outside this narrow projection. */
export function isPublishedMotionSenseRoot(id:string):boolean{
 const senses=publishedSenseSource(id)?.senses;
 if(senses?.length!==1)return false;
 const sense=senses[0];
 return sense.type==='motion-sense'&&sense.acuity==='precise'&&Number.isSafeInteger(sense.range)&&sense.range!>0;
}

export function publishedMotionSenseRange(actor:Combatant):number|undefined{
 const senses=ownedSenseSource(actor)?.senses;
 if(senses?.length!==1)return;
 const sense=senses[0];
 return sense.type==='motion-sense'&&sense.acuity==='precise'&&Number.isSafeInteger(sense.range)&&sense.range!>0?sense.range:undefined;
}

// Pinned Monster Core 2 Blood Scent occurrence ZvqnxVWvm9QdJZVi.
const bloodScentRoot='pathfinder-monster-core-2:V96EY8vLy7alnun9';
const bloodScentText='A mandragora can smell creatures with blood as an imprecise sense at a range of 30 feet, and it can smell demons, fey, and sorcerers with blood as a precise sense at a range of 30 feet.';
export function publishedBloodScentRange(actor:Combatant):number|undefined{
 const source=ownedSenseSource(actor);
 if(source?.id!==bloodScentRoot)return;
 const rows=source.abilities?.filter(a=>a.name==='Blood Scent'&&a.action==='passive'&&a.actions===null&&a.text===bloodScentText&&!a.traits.length)??[];
 const owned=actor.abilities?.filter(a=>a.name==='Blood Scent')??[];
 if(rows.length===1&&owned.length===1&&owned[0].type==='passive'&&owned[0].actions==='free'&&owned[0].description==='Published rule (manual unless separately automated): '+bloodScentText&&owned[0].traits?.length===0)return 30;
}
/** Only ordinary blood-bearing creature categories are inferred from the
 * existing encounter traits; unusual physiology remains unclassified. */
export function bloodBearingCreature(target:Combatant):boolean{
 const traits=new Set((target.traits??[]).map(t=>t.toLowerCase()));
 if(['construct','undead','elemental','spirit','incorporeal','ooze','plant','fungus','swarm'].some(t=>traits.has(t)))return false;
 return ['humanoid','animal','beast','dragon','giant','demon','fey','aberration','fiend','celestial','monitor'].some(t=>traits.has(t));
}
export function publishedBloodScentAcuity(actor:Combatant,target:Combatant):'precise'|'imprecise'|undefined{
 if(publishedBloodScentRange(actor)===undefined||!bloodBearingCreature(target))return;
 const traits=(target.traits??[]).map(t=>t.toLowerCase());
 return traits.includes('demon')||traits.includes('fey')||target.side==='pc'&&target.className?.trim().toLowerCase()==='sorcerer'?'precise':'imprecise';
}

// Source glossary Telepathy: ordinary range and the exact Touch variant.
function telepathyRow(source:SenseSource|undefined){
 const rows=source?.abilities?.filter(a=>a.slug==='telepathy')??[];
 const a=rows[0];
 if(rows.length!==1||a.action!=='passive'||a.actions!==null||a.text!=='[Reference: Telepathy]'||
    [...a.traits].sort().join(',')!=='aura,magical,mental')return;
 const touch=a.name==='Telepathy (Touch)';
 const range=touch?5:Number(/^Telepathy (\d+) feet$/.exec(a.name)?.[1]);
 if(!Number.isSafeInteger(range)||range<=0)return;
 return {a,range,touch};
}
export const isPublishedTelepathyRoot=(id:string)=>!!telepathyRow(publishedSenseSource(id));
export function publishedTelepathyProfile(actor:Combatant):{range:number;touch:boolean}|undefined{
 const row=telepathyRow(ownedSenseSource(actor));
 if(!row)return;
 const owned=actor.abilities?.filter(a=>a.ruleSlug==='telepathy')??[];
 const a=owned[0];
 if(owned.length===1&&a.name===row.a.name&&a.type==='passive'&&a.actions==='free'&&
    a.description==='Published rule (manual unless separately automated): '+row.a.text&&
    [...(a.traits??[])].sort().join(',')==='aura,magical,mental')return {range:row.range,touch:row.touch};
}

export const publishedTelepathyRange=(actor:Combatant)=>publishedTelepathyProfile(actor)?.range;
