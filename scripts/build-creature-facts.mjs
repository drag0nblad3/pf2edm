// Source-ID keyed, checked-in mechanical supplements for existing playable creatures.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,creatureFacts} from './build-pf2e-bestiary.mjs';
/** What a creature can cast, from its own spellcasting entries. Each spell row is
 * [name, item, entry index, spell, rank, uses]. Cantrips and focus spells are rank
 * 0 and rise with the creature. Uses are a day's castings of that row; null means
 * no limit of its own (at will, or a pool in the entry's slots or focus points). */
function creatureSpells(source){
 const entries=[],spells=[],whole=n=>Number.isSafeInteger(n);
 for(const entry of source.items??[]){
  if(entry.type!=='spellcastingEntry')continue;
  const kind=entry.system.prepared?.value,{dc,value:attack}=entry.system.spelldc??{},slots={};
  if(!['innate','prepared','spontaneous','focus'].includes(kind)||!whole(dc)||dc<1||!whole(attack))continue;
  const list=source.items.filter(i=>i.type==='spell'&&i.system.location?.value===entry.sourceId),index=entries.length,before=spells.length;
  const tradition=['arcane','divine','occult','primal'].includes(entry.system.tradition?.value)?entry.system.tradition.value:null;
  for(const item of list){
   const sys=item.system,match=/^Compendium\.pf2e\.spells-srd\.Item\.([A-Za-z0-9]+)$/.exec(item.sourceIdReference??'');
   if(!match)continue;
   const add=(rank,uses)=>{if(whole(rank)&&rank>=0&&rank<=10&&(uses===null||whole(uses)&&uses>0&&uses<=100))spells.push([item.name,item.sourceId,index,'spells:'+match[1],rank,uses]);};
   if(sys.traits?.value?.includes('cantrip')||kind==='focus')add(0,null);
   else if(kind==='innate')add(sys.location.heightenedLevel??sys.level?.value,sys.location.uses?.max??(/\bAt Will\b/i.test(item.name)?null:1));
   else if(kind==='spontaneous')add(sys.location.heightenedLevel??sys.level?.value,null);
   // The same spell may fill several slots, and slots of more than one rank.
   else for(let rank=1;rank<=10;rank++){const count=(entry.system.slots?.['slot'+rank]?.prepared??[]).filter(p=>p.id===item.sourceId).length;if(count)add(rank,count);}
  }
  if(kind==='spontaneous')for(let rank=1;rank<=10;rank++){const max=entry.system.slots?.['slot'+rank]?.max;if(whole(max)&&max>0)slots[rank]=max;}
  if(spells.length>before)entries.push({id:entry.sourceId,kind,tradition,dc,attack,...(kind==='spontaneous'?{slots}:{}),...(kind==='focus'?{points:source.system.resources?.focus?.max??0}:{})});
 }
 return spells.length?{entries,spells}:undefined;
}
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
const bytes=fs.readFileSync(path.join(compact,'creatures.json'));
const meta=snapshots.datasets['creatures.json'];
if(meta.upstreamRevision!==manifest.revision||createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Creature snapshot/archive revision or hash mismatch');
const current=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,packs),byId=new Map(sources.map(r=>[r.id,r]));
if(byId.size!==sources.length||new Set(current.map(r=>r.id)).size!==current.length||current.length!==meta.count)throw Error('Invalid creature identities');
const output=path.join(compact,'creature-facts'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(output,{recursive:true});
const records=new Map(packs.map(p=>[p,[]])),casting=[],magicItems=[];
const TANGIBLE=['weapon','armor','shield','equipment','consumable','backpack','treasure','book','ammo'],MAGICAL=['magical','arcane','divine','occult','primal'];
/** Whether it carries a magic item: one with a magical trait, or one with runes. */
const carriesMagic=source=>(source.items??[]).some(i=>TANGIBLE.includes(i.type)&&(i.system.traits?.value?.some(t=>MAGICAL.includes(t))||i.system.runes?.potency>0));
for(const r of current){
 const source=byId.get(r.id);
 if(!source||source.name!==r.name||source.license!==r.license||source.type!=='npc')throw Error('Creature source mismatch '+r.id);
 const facts=creatureFacts(source);
 if(!['str','dex','con','int','wis','cha'].every(k=>Number.isFinite(facts.attributes[k])))throw Error('Missing creature ability modifier '+r.id);
 if(Number.isFinite(r.intelligenceMod)&&r.intelligenceMod!==facts.attributes.int)throw Error('Creature Intelligence drift '+r.id);
 records.get(source.pack).push([r.id,facts]);
 const row=creatureSpells(source);
 if(row)casting.push([r.id,row]);
 if(carriesMagic(source))magicItems.push(r.id);
}
for(const [pack,rows] of records){
 rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
 const value=JSON.stringify({revision:manifest.revision,records:Object.fromEntries(rows)}),file=path.join(output,pack+'.json');
 if(check){if(fs.readFileSync(file,'utf8')!==value)throw Error('Stale creature facts '+file);}else fs.writeFileSync(file,value);
}
casting.sort(([a],[b])=>a<b?-1:a>b?1:0);
const spellFile=path.join(compact,'creature-spells.json'),spellValue='{"revision":'+JSON.stringify(manifest.revision)+',"records":{\n'+casting.map(([id,row])=>JSON.stringify(id)+':'+JSON.stringify(row)).join(',\n')+'\n}}\n';
if(check){if(fs.readFileSync(spellFile,'utf8')!==spellValue)throw Error('Stale creature spells');}else fs.writeFileSync(spellFile,spellValue);
const magicFile=path.join(compact,'creature-magic-items.json'),magicValue='{"revision":'+JSON.stringify(manifest.revision)+',"creatures":[\n'+magicItems.sort().map(id=>JSON.stringify(id)).join(',\n')+'\n]}\n';
if(check){if(fs.readFileSync(magicFile,'utf8')!==magicValue)throw Error('Stale creature magic items');}else fs.writeFileSync(magicFile,magicValue);
console.log((check?'Verified':'Generated')+' mechanical facts for '+current.length+' creatures.');
