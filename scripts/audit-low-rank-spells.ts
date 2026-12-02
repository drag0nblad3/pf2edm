/** Run: npx tsx scripts/audit-low-rank-spells.ts [--json]
 * Report base-rank resolver coverage without pretending that implementation
 * labels constitute passing integration tests. Includes remaster, legacy, focus.
 */
import { readFileSync } from 'node:fs';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import type { SpellEntry } from '../src/types/pf2e';
import type { CompendiumSpell } from '../src/lib/pf2eRulesCompendium';

const snapshot=JSON.parse(readFileSync(new URL('../src/data/compendium/spells.json',import.meta.url),'utf8')) as Record<string,CompendiumSpell>;
const rows=Object.entries(snapshot).filter(([,s])=>s.r<=2).map(([key,s])=>{
  const tradition=(s.tr?.[0] ?? (s.fo?'focus':'arcane')) as SpellEntry['tradition'];
  const spell=resolveSpellEntry(key,s.r,tradition,Math.max(1,s.r*2-1),Boolean(s.fo));
  return {key,name:s.n,rank:s.r,focus:Boolean(s.fo),remaster:Boolean(s.rm),status:spell.ruleStatus,actions:spell.actions};
});
const counts=[0,1,2].map(rank=>{
  const spells=rows.filter(s=>s.rank===rank);
  return {rank,total:spells.length,automated:spells.filter(s=>s.status==='automated').length,resolved:spells.filter(s=>s.status==='resolved').length,manual:spells.filter(s=>s.status==='custom').length};
});
if(process.argv.includes('--json')) console.log(JSON.stringify({counts,rows},null,2));
else {
  console.table(counts);
  console.log('Manual review queue (remaster, then legacy; base ranks 0–2):');
  for(const row of rows.filter(s=>s.status==='custom').sort((a,b)=>Number(b.remaster)-Number(a.remaster)||a.rank-b.rank||a.name.localeCompare(b.name))) console.log(`R${row.rank} ${row.name}${row.focus?' [focus]':''}${row.remaster?'':' [legacy]'}`);
  console.log('Automated denotes an explicit handler, not full RAW coverage or a passing test.');
}
