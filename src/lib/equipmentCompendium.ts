import raw from '../data/compendium/equipment.json';
export interface EquipmentRecord {
 id:string;n:string;type:string;l:number;t:string[];ra:string;src:string;rm:boolean;license:string;
 price:Record<string,number>;priceGp?:number;pricePer:number;bulk?:number|string;usage?:string;category?:string;group?:string;baseItem?:string;
 d:string;stats:Record<string,unknown>;manual:boolean;
 /** Optional on older pinned snapshots. Raw source data is for review, not execution. */
 sourceData?:{mechanics:Record<string,unknown>;description?:unknown;bulk?:unknown;usage?:unknown;price?:unknown;traits?:unknown;publication?:unknown};
}
const all=raw as unknown as EquipmentRecord[];
const byId=new Map(all.map(e=>[e.id,e]));
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
export function lookupEquipment(id:string){return byId.get(id);}
const byName=new Map<string,EquipmentRecord[]>();
for(const e of all){
 const key=normalize(e.n), entries=byName.get(key)??[];
 entries.push(e);byName.set(key,entries);
}
for(const entries of byName.values())entries.sort((a,b)=>Number(b.rm)-Number(a.rm)||a.l-b.l||a.id.localeCompare(b.id));
export function lookupEquipmentByName(name:string,type?:string){
 const q=normalize(name);
 const exact=byName.get(q)?.find(e=>!type||e.type===type);
 if(exact)return exact;
 // Pathbuilder and narrative labels frequently put a variant before its name.
 const variant=/^(minor|lesser|moderate|greater|major|true) (.+)$/.exec(q);
 return variant?byName.get(variant[2]+' ('+variant[1]+')')?.find(e=>!type||e.type===type):undefined;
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
