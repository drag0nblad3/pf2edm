import raw from '../data/compendium/equipment.json';
import {ADVENTURERS_KIT,isReplacedAdventuringGear} from '../data/campaigns/adventurersKit';
import {isDniCompendiumEquipment} from './compendium/contentDni';
import {equipmentNameKey as normalize} from './textKeys';
export interface EquipmentRecord {
 id:string;n:string;type:string;l:number;t:string[];ra:string;src:string;rm:boolean;license:string;
 price:Record<string,number>;priceGp?:number;pricePer:number;bulk?:number|string;usage?:string;category?:string;group?:string;baseItem?:string;
 d:string;stats:Record<string,unknown>;manual:boolean;
}
/** Narrow, hand-authored compatibility facts for the published kineticist
 * progression items absent from the ORC-only generated snapshot. No legacy
 * source prose is imported and the generated snapshot remains unchanged.
 * The source identity and OGL provenance are preserved, not relabeled ORC.
 * Only the passive attack bonus is supported; activations remain manual.
 */
const gateAttenuatorFacts:EquipmentRecord[] = [
 {id:'equipment:ioiMUDqv85BI4shY',n:'Gate Attenuator',type:'equipment',l:3,t:['invested','magical'],ra:'common',src:'Pathfinder Rage of Elements',rm:true,license:'OGL',price:{gp:60},pricePer:1,priceGp:60,bulk:0,usage:'worn',d:'While invested, grants +1 item bonus to your impulse attack modifier (but not to your impulse DC). Elemental attunement and spell activation are not automated.',stats:{},manual:true},
 {id:'equipment:RC3axCXEWwiSEEUl',n:'Gate Attenuator (Greater)',type:'equipment',l:11,t:['invested','magical'],ra:'common',src:'Pathfinder Rage of Elements',rm:true,license:'OGL',price:{gp:1400},pricePer:1,priceGp:1400,bulk:0,usage:'worn',d:'While invested, grants +2 item bonus to your impulse attack modifier (but not to your impulse DC). Elemental attunement and spell activation are not automated.',stats:{},manual:true},
];
const published=raw as unknown as EquipmentRecord[];
const publishedIds=new Set(published.map(e=>e.id));
const all=[...published,...gateAttenuatorFacts.filter(e=>!publishedIds.has(e.id)),ADVENTURERS_KIT];
const byId=new Map(all.map(e=>[e.id,e]));
const byName=new Map<string,EquipmentRecord[]>();
for(const e of all){
 const key=normalize(e.n),same=byName.get(key);
 if(same)same.push(e);else byName.set(key,[e]);
}
/** Every record with this published name, in catalog order. */
const named=(name:string):readonly EquipmentRecord[]=>byName.get(normalize(name))??[];
/** The catalog and both exclusion lists are fixed at load, so filter them once. */
const current=all.filter(e=>!isReplacedAdventuringGear(e.n));
const offered=current.filter(e=>!isDniCompendiumEquipment(e));
const offeredIds=new Set(offered.map(e=>e.id));
/** Selectable (not replaced or DNI) records with exactly this published name. */
export function offeredEquipmentNamed(name:string,type?:string):EquipmentRecord[]{
 return named(name).filter(e=>offeredIds.has(e.id)&&(!type||e.type===type));
}
export function lookupEquipment(id:string){return byId.get(id);}
export function lookupEquipmentByName(name:string){
 return [...named(name)].sort((a,b)=>Number(b.rm)-Number(a.rm)||a.l-b.l)[0];
}
export function searchEquipment(opts:{query?:string;type?:string;maxLevel?:number;minLevel?:number;commonOnly?:boolean;includeDni?:boolean}={}){
 const q=normalize(opts.query??'');
 return (opts.includeDni?current:offered).filter(e=>(!opts.type||e.type===opts.type)
  &&(opts.maxLevel===undefined||e.l<=opts.maxLevel)&&(opts.minLevel===undefined||e.l>=opts.minLevel)
  &&(!opts.commonOnly||e.ra==='common')
  &&(!q||[e.n,e.src,e.category??'',...e.t].some(v=>normalize(v).includes(q))));
}
export function equipmentPrice(e:EquipmentRecord){
 return Object.entries(e.price).filter(([,v])=>v!==0).map(([k,v])=>v+' '+k).join(' ')+(e.pricePer>1?' / '+e.pricePer:'');
}

/** Resolve external equipment references once, at the import boundary. An explicit
 * identity is authoritative: do not fall back to a different item if it fails. */
export function resolveEquipmentReference(id:unknown, labels:unknown[], type?:string):EquipmentRecord|undefined{
 if(typeof id==='string'&&id.trim()){
  const source=lookupEquipment(id);
  return source&&(!type||source.type===type)?source:undefined;
 }
 for(const label of labels){
  if(typeof label!=='string'||!label.trim())continue;
  const candidates=named(label).filter(e=>!type||e.type===type);
  const preferred=candidates.filter(e=>e.rm);
  const matches=preferred.length?preferred:candidates;
  if(matches.length===1)return matches[0];
  if(matches.length>1)return undefined;
 }
 return undefined;
}
/** Published tier variants may be exported with the tier as a prefix.
 * Explicit IDs remain authoritative; an alias is only a lookup spelling,
 * never a mechanical inference or a fallback for an invalid explicit ID. */
/** Foundry represents disposable thrown bombs as weapons, not consumable documents. */
export function isPublishedBomb(e:EquipmentRecord|undefined):e is EquipmentRecord & {type:'weapon';group:'bomb'}{
 return !!e&&e.type==='weapon'&&e.group==='bomb'&&e.t.includes('bomb')&&e.t.includes('consumable');
}
/** Pinned divine splash vials (Holy Water, Unholy Water) are simple thrown weapon consumables, not alchemical bombs. */
export function isPublishedSplashVial(e:EquipmentRecord|undefined):e is EquipmentRecord & {type:'weapon';category:'simple'}{
 return !!e&&e.type==='weapon'&&e.category==='simple'&&e.t.includes('consumable')&&e.t.includes('splash')&&e.t.includes('thrown')&&e.t.includes('divine');
}
export function resolveConsumableReference(id:unknown,label:string):EquipmentRecord|undefined{
 const eligible=(e:EquipmentRecord)=>e.type==='consumable'||isPublishedBomb(e)||isPublishedSplashVial(e);
 if(typeof id==='string'&&id.trim()){
  const e=lookupEquipment(id);
  return e&&eligible(e)?e:undefined;
 }
 const exact=(name:string)=>named(name).filter(eligible);
 const choose=(matches:EquipmentRecord[])=>{const preferred=matches.filter(e=>e.rm),pool=preferred.length?preferred:matches;return pool.length===1?pool[0]:undefined;};
 const direct=exact(label);
 if(direct.length)return choose(direct);
 const tier=/^(Minor|Lesser|Moderate|Greater|Major|True) (.+)$/i.exec(label.trim());
 if(!tier)return;
 const source=choose(exact(tier[2]+' ('+tier[1]+')'));
 return source&&['ORC','OGL'].includes(source.license)?source:undefined;
}
export function equipmentUnitPrice(e:EquipmentRecord|undefined):number|undefined{
 if(!e||typeof e.priceGp!=='number'||!Number.isFinite(e.priceGp)||e.priceGp<0||!Number.isFinite(e.pricePer)||e.pricePer<=0)return undefined;
 return e.priceGp/e.pricePer;
}
export function equipmentMerchantType(e:EquipmentRecord):string{
 if(isPublishedBomb(e))return 'bomb';
 if(e.type==='consumable')return e.t.includes('bomb')?'bomb':e.category||'other consumable';
 if(e.type==='equipment'){
  if(e.usage?.startsWith('etched-onto-')||e.t.includes('rune'))return 'rune';
  if(e.t.includes('wand'))return 'wand';
  if(e.t.includes('staff'))return 'staff';
  if(e.t.includes('invested'))return 'worn magic';
 }
 return e.type;
}
/** Convert Foundry trait slugs to the existing engine's spaced trait syntax.
 * Identity comes from the record, never from the weapon display name. */
export function equipmentWeaponTraits(e:EquipmentRecord|undefined):string[]{
 return e?.t.map(t=>t.replace(/-/g,' '))??[];
}
export function equipmentWeaponRange(e:EquipmentRecord|undefined):number|undefined{
 const range=e?.stats.range;
 return typeof range==='number'&&Number.isFinite(range)&&range>0?range:undefined;
}
export function equipmentWeaponReload(e:EquipmentRecord|undefined):number|undefined{
 if(!e)return undefined;
 const reload=e.stats.reload as {value?:unknown}|undefined;
 const value=reload?.value;
 if(value===null||value==='-'||value==='')return 0;
 if(typeof value==='number'&&Number.isInteger(value)&&value>=0)return value;
 if(typeof value==='string'&&/^\d+$/.test(value))return Number(value);
 return undefined;
}

export {lookupEquipmentSourceMechanics} from '../data/compendium/equipment-facts';

/** Baseline AC of a published mundane physical suit. The instance owns its
 * rune tiers separately; do not use a named magic item's base as plain armor. */
export function mundaneArmorRecord(e:EquipmentRecord|undefined){
 if(!e||e.type!=='armor'||!['ORC','OGL'].includes(e.license)||
    !['unarmored','light','medium','heavy'].includes(e.category??'')||
    e.t.some(t=>['magical','invested','artifact','rune'].includes(t)))return;
 const {acBonus,dexCap,runes,material}=e.stats;
 const r=runes as {potency?:unknown;resilient?:unknown;property?:unknown}|undefined;
 const m=material as {grade?:unknown;type?:unknown}|undefined;
 if(typeof acBonus!=='number'||!Number.isSafeInteger(acBonus)||acBonus<0||
    typeof dexCap!=='number'||!Number.isSafeInteger(dexCap)||dexCap<0||
    r?.potency!==0||r.resilient!==0||!Array.isArray(r.property)||r.property.length||
    m?.grade!=null||m?.type!=null)return;
 return {id:e.id,name:e.n,category:e.category as 'unarmored'|'light'|'medium'|'heavy',acBonus,dexCap};
}
type RuneTier=0|1|2|3;
const resilientNames=['','resilient ','greater resilient ','major resilient '];
/** A specific magic suit. Its record gives the suit's own numbers and its
 * fundamental runes; the runes count only when its text prints the same ones. */
export function specificArmorRecord(e:EquipmentRecord|undefined):{armor:NonNullable<ReturnType<typeof mundaneArmorRecord>>;runes:{potency:RuneTier;resilient:RuneTier;property?:string[]}}|undefined{
 const r=e?.stats.runes as {potency?:unknown;resilient?:unknown;property?:unknown}|undefined,potency=Number(r?.potency),resilient=Number(r?.resilient);
 if(!e||![0,1,2,3].includes(potency)||![0,1,2,3].includes(resilient)||!Array.isArray(r?.property)||e.t.some(t=>t==='artifact'||t==='rune'))return;
 // A suit without runes prints no "+1" beyond the bonuses it grants.
 const printed=!potency&&!resilient?/^(?!.*\+[1-3] (?!item\b|status\b|circumstance\b))/i:new RegExp('\\+'+potency+' '+resilientNames[resilient]+'(?!(?:greater |major )?resilient)','i');
 const armor=printed.test(e.d.replace(/\s+/g,' '))?mundaneArmorRecord({...e,t:e.t.filter(t=>t!=='magical'&&t!=='invested'),stats:{...e.stats,runes:{potency:0,resilient:0,property:[]},material:{grade:null,type:null}}}):undefined;
 if(!armor)return;
 const property=(r.property as unknown[]).map(p=>String(p).replace(/[A-Z]/g,c=>'-'+c.toLowerCase()));
 return {armor,runes:{potency:potency as RuneTier,resilient:resilient as RuneTier,...(property.length?{property}:{})}};
}
