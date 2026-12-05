import raw from '../data/compendium/equipment.json';
export interface EquipmentRecord {
 id:string;n:string;type:string;l:number;t:string[];ra:string;src:string;rm:boolean;license:string;
 price:Record<string,number>;priceGp?:number;pricePer:number;bulk?:number|string;usage?:string;category?:string;group?:string;baseItem?:string;
 d:string;stats:Record<string,unknown>;manual:boolean;
}
const all=raw as unknown as EquipmentRecord[];
const byId=new Map(all.map(e=>[e.id,e]));
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
export function lookupEquipment(id:string){return byId.get(id);}
export function lookupEquipmentByName(name:string){
 const q=normalize(name);
 return all.filter(e=>normalize(e.n)===q).sort((a,b)=>Number(b.rm)-Number(a.rm)||a.l-b.l)[0];
}
export function searchEquipment(opts:{query?:string;type?:string;maxLevel?:number;minLevel?:number;commonOnly?:boolean}={}){
 const q=normalize(opts.query??'');
 return all.filter(e=>(!opts.type||e.type===opts.type)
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
  const candidates=all.filter(e=>(!type||e.type===type)&&normalize(e.n)===normalize(label));
  const preferred=candidates.filter(e=>e.rm);
  const matches=preferred.length?preferred:candidates;
  if(matches.length===1)return matches[0];
  if(matches.length>1)return undefined;
 }
 return undefined;
}
export function equipmentUnitPrice(e:EquipmentRecord|undefined):number|undefined{
 if(!e||typeof e.priceGp!=='number'||!Number.isFinite(e.priceGp)||e.priceGp<0||!Number.isFinite(e.pricePer)||e.pricePer<=0)return undefined;
 return e.priceGp/e.pricePer;
}
export function equipmentMerchantType(e:EquipmentRecord):string{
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
 if(value===null||value==='-')return 0;
 if(typeof value==='number'&&Number.isInteger(value)&&value>=0)return value;
 if(typeof value==='string'&&/^\d+$/.test(value))return Number(value);
 return undefined;
}

export {lookupEquipmentSourceMechanics} from '../data/compendium/equipment-facts';
