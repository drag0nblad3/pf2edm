// Catalog audit of every open-licensed feat and feature up to a level cap
// (default 8): default-on admission and published-text coverage, using the
// same decision functions as runtime admission and the campaign census.
// Usage: bun scripts/owned-feat-audit.ts [maxLevel] [out.json|''] [out.md]
import {readFileSync,writeFileSync} from 'node:fs';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {textCoverage,descriptionText} from './owned-text-coverage.mjs';
import {effectIndex,foundryShape} from './foundry-shape.mjs';
import {defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';

const maxLevel=Number(process.argv[2]??8);
const outPath=process.argv[4]||`docs/FEAT_AUDIT_LEVEL_${maxLevel}.md`;
const archive='data/pf2e-source';
const manifest=JSON.parse(readFileSync(archive+'/manifest.json','utf8'));
const packs=['feats','class-features','ancestry-features'];
type Foundry={ownRules:number;linkedEffects:{id:string;name:string;ruleKeys:string[]}[];inline:string[]};
type Row={id:string;name:string;pack:string;level:number;category:string;action:string;status:'automated'|'partial'|'manual'|'no-mechanics';blockers:string[];textGaps?:string[];foundry:Foundry};
const rows:Row[]=[];
const effects=effectIndex(archive,manifest);
for(const r of readSourcePacks(archive,manifest,packs) as any[]){
 const level=Number(r.system?.level?.value??0);
 if(r.parentId!==null||!['ORC','OGL'].includes(r.publication?.license)||level>maxLevel||r.type!=='feat')continue;
 const category=r.pack==='feats'?String(r.system?.category??'other'):r.pack;
 const action=String(r.system?.actionType?.value??'passive');
 const rules=(r.system?.rules??[]).filter((x:any)=>x.ignored!==true);
 const foundry=foundryShape(r,effects) as Foundry;
 const base={id:r.id,name:r.name,pack:r.pack,level,category,action,foundry};
 if(!rules.length){
  // Keyword detection is not reliable enough to excuse a source from
  // implementation, so only an empty description counts as no mechanics.
  const text=descriptionText(r.system?.description?.value).trim();
  // Classify where Foundry encodes this source's mechanics.
  const suffix=action==='passive'?'':':'+action;
  const encoded=foundry.linkedEffects.filter(e=>e.ruleKeys.length);
  const blockers=encoded.length?['foundry-linked-effect'+suffix]:foundry.inline.length?['foundry-inline-rolls'+suffix]:['foundry-description-only'+suffix];
  rows.push({...base,status:text?'manual':'no-mechanics',blockers:text?blockers:[]});
  continue;
 }
 const issues=defaultOwnedRuleDisposition(r.id);
 if(issues===undefined){rows.push({...base,status:'manual',blockers:['not-in-rule-inventory']});continue;}
 if(issues.length){rows.push({...base,status:'manual',blockers:[...new Set(issues.map(i=>i.code==='unsupported-element'?'unsupported:'+i.message.replace('No production handler for ',''):i.code))]});continue;}
 const coverage=textCoverage(r);
 rows.push(coverage.status==='covered'?{...base,status:'automated',blockers:[]}:{...base,status:'partial',blockers:['text-coverage:'+coverage.status],textGaps:coverage.uncovered});
}
rows.sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
const count=(list:Row[])=>({total:list.length,automated:list.filter(r=>r.status==='automated').length,partial:list.filter(r=>r.status==='partial').length,manual:list.filter(r=>r.status==='manual').length,noMechanics:list.filter(r=>r.status==='no-mechanics').length});
const groupBy=(f:(r:Row)=>string)=>Object.fromEntries([...new Set(rows.map(f))].sort().map(k=>[k,count(rows.filter(r=>f(r)===k))]));
const blockerCounts=new Map<string,number>(),soleCounts=new Map<string,number>();
for(const r of rows.filter(r=>r.status==='manual'||r.status==='partial')){
 for(const b of r.blockers)blockerCounts.set(b,(blockerCounts.get(b)??0)+1);
 if(r.blockers.length===1)soleCounts.set(r.blockers[0],(soleCounts.get(r.blockers[0])??0)+1);
}
const top=(m:Map<string,number>,n=25)=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n);
const shape=(r:Row)=>r.foundry.ownRules?'own rule elements':r.foundry.linkedEffects.some(e=>e.ruleKeys.length)?'linked effect rule elements':r.foundry.inline.length?'inline roll macros only':'description text only';
const report={revision:manifest.revision,maxLevel,counts:count(rows),byFoundryShape:groupBy(shape),byCategory:groupBy(r=>r.category),byLevel:groupBy(r=>String(r.level).padStart(2,'0')),byAction:groupBy(r=>r.action),blockers:top(blockerCounts,60),soleBlockers:top(soleCounts,60),rows};
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,1)+'\n');
const table=(o:Record<string,ReturnType<typeof count>>)=>['| Group | Total | Automated | Partial | Manual | No mechanics |','|---|---:|---:|---:|---:|---:|',...Object.entries(o).map(([k,c])=>`| ${k} | ${c.total} | ${c.automated} | ${c.partial} | ${c.manual} | ${c.noMechanics} |`)].join('\n');
const c=report.counts;
const md=[`# Feat and feature audit (level ≤ ${maxLevel})`,'',
`Generated by \`bun run audit:feats\` (\`bun scripts/owned-feat-audit.ts ${maxLevel} '' ${outPath}\`) from the pinned archive (\`${String(manifest.revision).slice(0,12)}\`). Open-licensed (ORC/OGL) feats, class features and ancestry features. Same decision functions as runtime admission (\`defaultOwnedRuleDisposition\`) and the census text coverage (\`textCoverage\`).`,'',
'- **Automated**: every rule element admitted by default-on handlers and every mechanical sentence of the description encoded.',
'- **Partial**: admitted, but the description has mechanics the rule elements do not encode.',
'- **Manual**: blocked by admission (unsupported element, activation, unbound consumer), or the mechanics are not in the item\'s own rule elements (see Foundry data shape).',
'- **No mechanics**: no rule elements and an empty description.','',
`**${c.total} sources: ${c.automated} automated, ${c.partial} partial, ${c.manual} manual, ${c.noMechanics} no mechanics.**`,'',
'## Foundry data shape','','Every source comes from the pinned Foundry archive. Foundry stores mechanics in an item\'s own rule elements, in linked effect items (`selfEffect` or `@UUID` links to the effect packs, which carry their own rule elements), or as inline roll macros (`@Check`, `@Damage`, `@Template`). Some sources are description text only: Foundry itself leaves them to the players, so they need a native encoding here.','',table(report.byFoundryShape),'','Blockers: `foundry-linked-effect` (bind the linked effect\'s rule elements on activation), `foundry-inline-rolls` (bind the inline macros through the primitive compiler), `foundry-description-only` (draft an encoding, pipeline step E). An `:action`, `:reaction` or `:free` suffix marks sources that also need activation.','',
'## By category','',table(report.byCategory),'','## By action type','',table(report.byAction),'','## By level','',table(report.byLevel),'',
'## Blockers (sources affected)','','| Blocker | Sources | Only blocker |','|---|---:|---:|',...report.blockers.map(([b,n])=>`| ${b} | ${n} | ${soleCounts.get(b)??0} |`),'',
'## Automated sources','',rows.filter(r=>r.status==='automated').map(r=>`${r.name} (${r.level})`).join(', '),'',
'## Partial sources (uncovered text)','',...rows.filter(r=>r.status==='partial').slice(0,80).map(r=>`- **${r.name}** (${r.level}): ${(r.textGaps??[]).join(' / ').slice(0,240)}`),''];
writeFileSync(outPath,md.join('\n'));
console.log(JSON.stringify({counts:report.counts,byCategory:report.byCategory,soleBlockers:report.soleBlockers.slice(0,15)},null,1));
