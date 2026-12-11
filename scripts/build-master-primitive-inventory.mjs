// Generate a searchable inventory from the canonical concept ledger and rules sources.
// This is discovery evidence, never runtime authorization.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const prefix='src/lib/rules/';
const ledger=prefix+'diagnostics/mechanicalConcepts.json';
const binding=prefix+'integration/primitiveSpellBinding.ts';
const rule=prefix+'core/ruleRegistry.ts';
const recipient=prefix+'integration/compiledRecipientEffect.ts';
const basic=prefix+'integration/basicCombatResolver.ts';
const compilers=['primitiveCompositionCompiler.mjs','primitiveSourceContracts.mjs','primitiveMovementContracts.mjs'].map(p=>prefix+'core/'+p);
const unique=xs=>[...new Set(xs)].sort();
const capture=(s,re)=>[...s.matchAll(re)].map(m=>m[1]);
const link=p=>'['+p+'](../'+p+')';
const tick=s=>String.fromCharCode(96)+s+String.fromCharCode(96);

export function renderInventory(files,read){
 const concepts=JSON.parse(read(ledger)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const stages=['defined','implemented','integrated','exclusive','verified'];
 const modules=unique(files.filter(p=>p.startsWith(prefix)&&/\.(ts|mjs)$/.test(p)));
 const factories=modules.filter(p=>/\/nativePrimitive[^/]+\.ts$/.test(p));
 const native=unique(capture(read(binding),/\bnative\.register\(\s*['"]([^'"]+)['"]/g));
 const operations=unique(compilers.flatMap(p=>capture(read(p),/\boperation:\s*['"]([^'"]+)['"]/g)));
 const rules=unique(capture(read(rule),/\bthis\.registerElement\(([^;\n]+)\);/g));
 const recipients=unique(capture(read(recipient),/\bregistry\.register\(\{\s*type:\s*['"]([^'"]+)['"]/g));
 const combat=unique(capture(read(basic),/\blocalEffects\.register\(\s*([A-Za-z_$][\w$]*)\s*\(/g));
 const rows=['# Master primitive inventory','','Generated from source; do not edit directly. Run '+tick('node scripts/build-master-primitive-inventory.mjs')+' after adding, changing, moving or retiring a primitive. See [AGENTS.md](../AGENTS.md) and [mechanical concept contract](CORE_MECHANICAL_CONCEPTS.md).','','The sections overlap and must not be summed. A registration or implementation is not proof of complete automation. Compiler-only operations and module candidates are not credited as built primitives.','','## Summary','','| Evidence | Count |','| --- | ---: |','| Canonical mechanical concepts | '+concepts.length+' |'];
 for(const s of stages)rows.push('| '+s+' | '+concepts.filter(c=>c.stage===s).length+' |');
 for(const [label,list] of [['Native spell operation IDs',native],['Compiler output IDs',operations],['Native primitive factory modules',factories],['RuleRegistry constructor registrations',rules],['Recipient effect registrations',recipients],['Basic combat factory registration names',combat],['Rules modules indexed for reuse review',modules]])rows.push('| '+label+' | '+list.length+' |');
 rows.push('','## Native spell operation bindings','','Source: '+link(binding)+'. Registered contracts, not blanket approval for every input.','',...native.map(x=>'- '+tick(x)),'','## Compiler output vocabulary','','Sources: '+compilers.map(link).join(', ')+'. An unmatched operation is not proof of absence elsewhere; consult the module index before building it.','','| Operation | Spell binding match |','| --- | --- |',...operations.map(x=>'| '+tick(x)+' | '+(native.includes(x)?'Registered':'No literal match at this site')+' |'),'','## Native primitive factories','','Source-located modules; review callers and authority before promoting integration status.','',...factories.map(p=>'- '+link(p)),'','## Foundry RuleRegistry','','Constructor registration expressions from '+link(rule)+':','',...rules.map(x=>'- '+tick(x)),'','## Existing EffectRegistry routes','','Recipient effect IDs from '+link(recipient)+':','',...recipients.map(x=>'- '+tick(x)),'','Basic combat factory registrations from '+link(basic)+' (may be specialized or transitional):','',...combat.map(x=>'- '+tick(x)),'','## Canonical mechanical concept ledger','','Source: '+link(ledger)+'. Defined entries are audit targets, not claims of absence. Implemented means source-located; integrated means recorded production caller evidence. Test candidates are pointers, not passing results.','','| Stable concept ID | Stage | Implementation | Candidate test |','| --- | --- | --- | --- |');
 for(const c of concepts)rows.push('| '+tick(c.id)+' | '+c.stage+' | '+(c.implementation?link(c.implementation.path)+' · '+tick(c.implementation.symbol):'—')+' | '+(c.testCandidate?link(c.testCandidate):'—')+' |');
 rows.push('','## Complete rules module discovery index','','All tracked TypeScript and MJS modules under src/lib/rules/. These are search candidates, not verified individual primitives; a module may contain several mechanics, infrastructure or legacy code. Inspect unclassified mechanics and add canonical concept entries with stable IDs, source symbols and honest evidence. Other source locations declared in the concept ledger are listed above.','');
 for(const group of unique(modules.map(p=>p.slice(prefix.length).split('/')[0]))){rows.push('### '+group,'',...modules.filter(p=>p.slice(prefix.length).split('/')[0]===group).map(p=>'- '+link(p)),'');}
 return rows.join('\n')+'\n';
}

const root=fileURLToPath(new URL('../',import.meta.url));
const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
const output=resolve(root,'docs/MASTER_PRIMITIVE_INVENTORY.md');
const result=renderInventory(files,p=>readFileSync(resolve(root,p),'utf8'));
if(process.argv.includes('--check')){
 if(readFileSync(output,'utf8')!==result){console.error('Master primitive inventory is stale; run node scripts/build-master-primitive-inventory.mjs and commit the result.');process.exitCode=1;}
}else{writeFileSync(output,result);console.log('Updated docs/MASTER_PRIMITIVE_INVENTORY.md');}
