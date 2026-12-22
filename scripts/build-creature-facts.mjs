// Source-ID keyed, checked-in mechanical supplements for existing playable creatures.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,creatureMechanicalFacts,creatureShield} from './build-pf2e-bestiary.mjs';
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
const records=new Map(packs.map(p=>[p,[]])),innate=[];
for(const r of current){
 const source=byId.get(r.id);
 if(!source||source.name!==r.name||source.license!=='ORC'||source.type!=='npc')throw Error('Creature source mismatch '+r.id);
 const shield=creatureShield(source),facts={...creatureMechanicalFacts({system:source.system}),...(shield?{shield}:{})};
 if(!['str','dex','con','int','wis','cha'].every(k=>Number.isFinite(facts.attributes[k])))throw Error('Missing creature ability modifier '+r.id);
 if(Number.isFinite(r.intelligenceMod)&&r.intelligenceMod!==facts.attributes.int)throw Error('Creature Intelligence drift '+r.id);
 records.get(source.pack).push([r.id,facts]);
 const spells=[];
 for(const item of source.items??[]){
  const sys=item.system,location=sys?.location,entry=source.items.find(e=>e.type==='spellcastingEntry'&&e.sourceId===location?.value);
  const match=/^Compendium\.pf2e\.spells-srd\.Item\.([A-Za-z0-9]+)$/.exec(item.sourceIdReference??'');
  if(item.type!=='spell'||!match||entry?.system?.prepared?.value!=='innate'||sys.traits?.value?.includes('cantrip'))continue;
  const rank=location.heightenedLevel??sys.level?.value,dc=entry.system.spelldc?.dc,attack=entry.system.spelldc?.value;
  const dailyUses=location.uses?.max??(/\bAt Will\b/i.test(item.name)?null:1);
  if(!Number.isSafeInteger(rank)||rank<1||rank>10||!Number.isSafeInteger(dc)||dc<1||!Number.isSafeInteger(attack)||dailyUses!==null&&(!Number.isSafeInteger(dailyUses)||dailyUses<1||dailyUses>100))continue;
  const tradition=['arcane','divine','occult','primal'].includes(entry.system.tradition?.value)?entry.system.tradition.value:null;
  spells.push({name:item.name,itemId:item.sourceId,entryId:entry.sourceId,spellSourceId:'spells:'+match[1],rank,dc,attack,dailyUses,tradition});
 }
 if(spells.length)innate.push([r.id,spells]);
}
for(const [pack,rows] of records){
 rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
 const value=JSON.stringify({revision:manifest.revision,records:Object.fromEntries(rows)}),file=path.join(output,pack+'.json');
 if(check){if(fs.readFileSync(file,'utf8')!==value)throw Error('Stale creature facts '+file);}else fs.writeFileSync(file,value);
}
innate.sort(([a],[b])=>a<b?-1:a>b?1:0);
const innateFile=path.join(compact,'creature-innate-spells.json'),innateValue=JSON.stringify({revision:manifest.revision,records:Object.fromEntries(innate)});
if(check){if(fs.readFileSync(innateFile,'utf8')!==innateValue)throw Error('Stale creature innate spells');}else fs.writeFileSync(innateFile,innateValue);
console.log((check?'Verified':'Generated')+' mechanical facts for '+current.length+' creatures.');
