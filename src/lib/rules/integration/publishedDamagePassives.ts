import type {Combatant,WeaponAttack,GridTile} from '../../../types/pf2e';
import creatures from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';
import dni from '../../../data/compendium/content-dni.json';
import {creatureRuleRecords} from '../imports/creatureRules';
import {submergedWaterFootprint} from '../combat/waterMovement';

type SourceAbility={name:string;slug?:string;action:string;actions:number|null;traits:readonly string[];text:string};
type Source={id:string;abilities:readonly SourceAbility[];strikes:readonly {id:string;name:string;traits:readonly string[];isRanged:boolean;damageType:string}[]};
type Owner=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>;
const prefix='Published rule (manual unless separately automated): ';
const blocked=(root:string,name:string)=>dni.archiveRevision!==catalog.revision||dni.entries.some(e=>e.status==='DNI'&&(e.id===root||('root' in e&&e.root===root&&'ability' in e&&e.ability===name)));
const fullFerocity='Trigger The monster is reduced to 0 HP.\nEffect The monster avoids being knocked out and remains at 1 HP, but its @UUID[Compendium.pf2e.conditionitems.Item.Wounded] value increases by 1. When it is Wounded 3, it can no longer use this ability';
const predatorClause=/^(?:An|The) [\w -]+ deals ([1-9]\d?d(?:4|6|8|10|12)) additional damage on a successful weapon Strike while (?:it is|they are) underwater\.$/;
function unique(source:Source,name:string,slug:string,action:'reaction'|'passive'){
 const rows=source.abilities.filter(a=>a.name===name||a.slug===slug);
 const a=rows[0];
 return rows.length===1&&a.name===name&&(a.slug??slug)===slug&&a.action===action&&a.actions===null&&!a.traits.length&&!blocked(source.id,name)?a:undefined;
}
const ferocity=new Map<string,SourceAbility>();
const predators=new Map<string,{source:Source;ability:SourceAbility;formula:string}>();
for(const s of creatures as unknown as readonly Source[]){
 const f=unique(s,'Ferocity','ferocity','reaction');
 if(f&&(f.text==='[Reference: Ferocity]'||f.text===fullFerocity))ferocity.set(s.id,f);
 const p=unique(s,'Aquatic Predator','aquatic-predator','passive');
 const match=p&&predatorClause.exec(p.text);
 if(p&&match)predators.set(s.id,{source:s,ability:p,formula:match[1]});
}
export const isPublishedFerocityRoot=(id:string)=>ferocity.has(id);
export const isPublishedAquaticPredatorRoot=(id:string)=>predators.has(id);
function parent(a:Owner):string|undefined{
 const r=a.monsterSaveRoot;
 return a.side==='enemy'&&r?.revision===catalog.revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&r.placementId?r.parentId:undefined;
}
function owned(a:Owner,source:SourceAbility,key:string,type:'manual'|'passive',actions:'reaction'|'free'){
 const rows=a.abilities?.filter(v=>v.name===source.name||v.ruleSlug===key)??[];
 const v=rows[0];
 return rows.length===1&&v.name===source.name&&(v.ruleSlug===key||v.ruleSlug===undefined)&&v.type===type&&v.actions===actions&&v.traits?.length===0&&v.description===prefix+source.text;
}
/** Ordinary glossary Ferocity and the equivalent complete prose use the
 * same damage/zero-HP reaction, reaction debit and Wounded recovery. */
export function publishedFerocity(a:Owner):boolean{
 const id=parent(a),f=id&&ferocity.get(id);
 return !!f&&owned(a,f,'ferocity','manual','reaction');
}
/** Additional ordinary weapon damage, not precision, while the source
 * actually occupies the existing board's submerged-water footprint. */
export function aquaticPredatorDamage(a:Combatant,w:WeaponAttack,tiles:Map<string,GridTile>|undefined):string|undefined{
 const id=parent(a),p=id&&predators.get(id);
 if(!p||!tiles||!owned(a,p.ability,'aquatic-predator','passive','free')||!submergedWaterFootprint(a,tiles))return;
 const matches=p.source.strikes.filter(s=>s.id===w.id);
 const row=matches[0];
 if(matches.length!==1||row.name!==w.name||row.isRanged!==w.isRanged||row.damageType!==w.damageType||row.traits.includes('unarmed')||w.traits.includes('unarmed')||a.weapons.filter(v=>v.id===w.id).length!==1)return;
 return p.formula;
}
const constructArmor=/^Construct Armor \(Hardness ([1-9]\d?)\)$/;
/** Hardness a published construct still has: its armor breaks once damage
 * takes it below half its Hit Points or a critical hit damages it. */
export function constructArmorHardness(a:Combatant):number{
 if(a.side!=='enemy'||a.conditions.some(c=>c.name==='Broken Construct Armor'))return 0;
 return Math.max(0,...creatureRuleRecords(a).map(r=>Number(constructArmor.exec(r.name)?.[1]??0)));
}
export const constructArmorBreaks=(a:Combatant,hpAfter:number,critical:boolean):boolean=>constructArmorHardness(a)>0&&(critical||hpAfter*2<a.maxHp);
