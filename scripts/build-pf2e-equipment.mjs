import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {equipmentExclusion} from './equipment-admission.mjs';
const allowed=new Set(['weapon','armor','shield','consumable','equipment','backpack','treasure','book','ammo']);
const clean=x=>String(x??'').replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/@Localize\[([^\]]+)\]/g,(_,k)=>'[Reference: '+k.split('.').at(-1)+']').replace(/<\/(?:p|li|tr)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim();
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined&&o[k]!==null).map(k=>[k,o[k]]));
export function convertEquipment(d){
 const s=d.system??{},p=s.publication??{};
 if(!allowed.has(d.type)||!d._id||!d.name||equipmentExclusion(d._id,p.license))return null;
 const price=s.price?.value??{},pricePer=s.price?.per??1;
 const priceGp=Object.values(price).length&&Object.keys(price).every(k=>['pp','gp','sp','cp'].includes(k))&&Object.values(price).every(v=>typeof v==='number'&&Number.isFinite(v))?((price.pp??0)*10+(price.gp??0)+(price.sp??0)/10+(price.cp??0)/100):undefined;
 return {id:'equipment:'+d._id,n:d.name,type:d.type,l:s.level?.value??0,t:s.traits?.value??[],ra:s.traits?.rarity??'common',src:p.title??'',rm:!!p.remaster,license:p.license,price,pricePer,priceGp,bulk:s.bulk?.value,usage:s.usage?.value,category:s.category,group:s.group,baseItem:s.baseItem??undefined,d:clean(s.description?.value),stats:pick(s,['damage','acBonus','dexCap','checkPenalty','speedPenalty','strength','hardness','hp','range','reload','runes','uses','splashDamage','bonusDamage','material','capacity']),manual:true};
}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()?walk(p):e.name.endsWith('.json')&&!e.name.startsWith('_')?[p]:[];});}
export function buildEquipment(dir){
 return catalogOf(walk(path.join(dir,'equipment')).map(f=>JSON.parse(fs.readFileSync(f,'utf8'))));
}
/** The same catalog, read offline from the pinned archive. */
export async function buildArchivedEquipment(){
 const {readSourcePacks}=await import('./audit-content-fidelity.mjs'),archive=fileURLToPath(new URL('../data/pf2e-source',import.meta.url));
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 return catalogOf(readSourcePacks(archive,manifest,['equipment']).map(r=>({...r,_id:r.sourceId})));
}
function catalogOf(documents){
 const entries=documents.map(convertEquipment).filter(Boolean);
 if(new Set(entries.map(c=>c.id)).size!==entries.length)throw Error('Duplicate equipment IDs');
 return entries.sort((a,b)=>a.l-b.l||a.n.localeCompare(b.n)||a.id.localeCompare(b.id));
}
function write(entries){
 if(entries.length<1000)throw Error('Incomplete equipment snapshot: '+entries.length);
 fs.writeFileSync(new URL('../src/data/compendium/equipment.json',import.meta.url),JSON.stringify(entries));
 console.log('Generated '+entries.length+' equipment records');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Supply packs/pf2e or --archive');
 // Not awaited: the archive reader imports this module, so it must finish loading first.
 if(process.argv[2]==='--archive')void buildArchivedEquipment().then(write);
 else write(buildEquipment(process.argv[2]));
}
