// Compile ordinary standalone thrown profiles from exact pinned creature/item occurrences.
// Paired modes and existing specialized stock owners remain in their current routes.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,revision,convert} from './build-pf2e-bestiary.mjs';
const doc=r=>({_id:r.sourceId,name:r.name,type:r.type,system:r.system,items:r.items?.map(doc)});
const existing=new Set(['pathfinder-npc-core:Wv4jaiD6X8negvH2','pathfinder-monster-core:YReM6QbqwUz3UTP7','pathfinder-npc-core:8IVbWVMYUhBE4Yyc']);
export function compileStandaloneThrown(roots,paired=[]){
 const records=[];
 for(const root of roots){
  if(root.type!=='npc'||root.license!=='ORC'||existing.has(root.id)||paired.some(p=>p.parentId===root.id))continue;
  const items=root.items??[],normal=convert(doc(root),root.pack),recovered=convert(doc(root),root.pack,{reviewTraitOnlyThrown:true});
  if(!normal||!recovered)continue;
  const candidates=[];
  for(const p of recovered.strikes){
   if(normal.strikes.some(s=>s.id===p.id))continue;
   const strike=items.find(i=>i.type==='melee'&&i.sourceId===p.id),s=strike?.system;
   if(!s||strike.parentId!==root.id||items.filter(i=>i.type==='melee'&&i.name===strike.name).length!==1||s.rules?.length||s.attackEffects?.value?.length||s.attackEffects?.custom||s.description?.value||p.damageComponents.length!==1||p.damageComponents[0].category||!p.traits.every(t=>/^(agile|finesse|nonlethal|thrown-[1-9][0-9]*|versatile-[bps])$/.test(t)))continue;
   const physical=items.filter(i=>i.type==='weapon'&&i.name===strike.name);
   if(physical.length===0){
    // An absent quantity is unlimited only when the complete archived inventory has no plausible physical stock match. Preserve ambiguous aliases and quantities for later compilation.
    const tokens=strike.name.toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>2&&t!=='or');
    const potential=items.some(i=>!['melee','action','feat','spell','spellcastingEntry','lore','effect','condition'].includes(i.type)&&tokens.some(t=>i.name.toLowerCase().includes(t)));
    if(!potential)candidates.push({parentId:root.id,itemId:null,weaponId:p.id,name:strike.name,quantity:null,initiallyReady:true,profile:{...p,handsRequired:1,attackHands:1,traits:p.traits.map(t=>t.replace(/^(thrown|versatile)-/,'$1 '))}});
    continue;
   }
   if(physical.length!==1)continue;
   const item=physical[0],v=item.system??{},held=v.equipped?.handsHeld;
   if(item.parentId!==root.id||!Number.isSafeInteger(v.quantity)||v.quantity<1||v.quantity>100||v.containerId!==null||v.usage?.value!=='held-in-one-hand'||!((held===1&&v.equipped?.carryType==='held')||(held===0&&v.equipped?.carryType==='worn'))||v.rules?.length||v.runes?.property?.length||v.material?.type||!v.traits?.value?.includes('thrown')||v.range!==null&&v.range!==p.rangeIncrementFt)continue;
   candidates.push({parentId:root.id,itemId:item.sourceId,weaponId:p.id,name:item.name,quantity:v.quantity,initiallyReady:held===1,profile:{...p,handsRequired:1,attackHands:1,traits:p.traits.map(t=>t.replace(/^(thrown|versatile)-/,'$1 '))}});
  }
  // The existing readiness interface selects one standalone weapon per actor.
  if(candidates.length===1)records.push(candidates[0]);
 }
 return {revision,records:records.sort((a,b)=>a.parentId.localeCompare(b.parentId))};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(archive+'manifest.json','utf8'));
 if(manifest.revision!==revision)throw Error('Archive revision mismatch');
 const roots=readSourcePacks(archive,manifest,packs);
 const pairs=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-monster-physical-modes.json',import.meta.url),'utf8'));
 const catalog=compileStandaloneThrown(roots,pairs.records);
 const out=new URL('../src/data/compendium/runtime-monster-standalone-thrown.json',import.meta.url);
 const bytes=JSON.stringify(catalog,null,2)+'\n';
 if(process.argv.includes('--check')){if(readFileSync(out,'utf8')!==bytes)throw Error('Standalone thrown catalog stale');}else writeFileSync(out,bytes);
 console.log('Standalone thrown profiles: '+catalog.records.length);
}
