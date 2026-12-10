// Generate encounter-safe, short public lore from the pinned ORC actor archive.
// No private notes, stat blocks, ability descriptions or full lore paragraphs.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source');
const packs=new Set(['pathfinder-monster-core','pathfinder-monster-core-2','pathfinder-npc-core']);
export function publicCreatureDescription(row) {
  const details=row.system?.details??{};
  const clean=value=>String(value??'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
  const candidates=[details.blurb,details.publicNotes].flatMap(value=>clean(value).match(/[^.!?]+[.!?]+(?:["'”’])?|[^.!?]+$/g)??[]).map(s=>s.trim()).filter(s=>s.length>=28&&s.length<=260&&/^[A-Z]/.test(s)&&/[.!?]["'”’]?$/.test(s)&&!/@|\[|\]|&[a-z#]+;|\b(?:DC|HP|AC|saving throws?|checks?|damage|weakness(?:es)?|resist(?:ance|ances|ant)?|immun(?:e|ity|ities)|regenerat\w*|vulnerab\w*|incapacitat\w*|counteract\w*|spell(?:s|casting)?|reaction(?:s)?|ability|abilities|secret(?:ly|s)?|disguis\w*|transform\w*|true form|invisib\w*|teleport\w*|poison\w*|venom\w*)\b/i.test(s));
  // Prefer an explicitly physical sentence, then general published public lore.
  const appearance=/\b(?:appearance|appear as|looks? like|resemble\w*|skin|scales|fur|feathers|eyes|limbs|wings|flesh|hide|claws|snout|face|hair|body|bodies|wears?|clad|dressed|built|shaped|form)\b/i;
  return candidates.find(s=>appearance.test(s))??candidates[0]??'';
}
export function buildDescriptions(rows) {
  return Object.fromEntries(rows.filter(r=>r.type==='npc'&&r.license==='ORC').map(r=>[r.id,publicCreatureDescription(r)]).filter(([,description])=>description).sort(([a],[b])=>a<b?-1:a>b?1:0));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
  const rows=manifest.packs.filter(p=>packs.has(p.pack)).flatMap(p=>p.source.files.flatMap(f=>fs.readFileSync(path.join(archive,f.file),'utf8').trim().split('\n').map(JSON.parse)));
  const output=path.join(root,'src/data/compendium/creature-descriptions.json');
  const data=JSON.stringify({revision:manifest.revision,records:buildDescriptions(rows)})+'\n';
  if(process.argv.includes('--check')){if(fs.readFileSync(output,'utf8')!==data)throw Error('Stale creature descriptions');}
  else fs.writeFileSync(output,data);
  console.log(Object.keys(JSON.parse(data).records).length+' published creature descriptions');
}
