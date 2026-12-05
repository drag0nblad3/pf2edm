// Structural triage only: candidate != automated or RAW-verified.
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const archive=read('../data/pf2e-source/spells-001.jsonl').trim().split('\n').map(JSON.parse);
const catalog=JSON.parse(read('../src/data/compendium/runtime-spell-save-rules.json'));
const reviewed=new Set([...catalog.records,...(catalog.variantRecords??[])].map(x=>x.id));
const rows=archive.filter(x=>x.system?.level?.value<=3&&x.system?.defense?.save).map(x=>{
 const s=x.system,d=Object.values(s.damage??{}),traits=s.traits?.value??[],reasons=[];
 if(!/^[123]$/.test(s.time?.value??''))reasons.push('cast variant or reaction');
 if(s.duration?.sustained)reasons.push('sustained');
 if(s.area?.details)reasons.push('special area');
 if(s.target?.value&&s.target.value!=='1 creature')reasons.push('target eligibility or count');
 if(s.requirements)reasons.push('requirements');
 if(traits.includes('hex'))reasons.push('hex');
 if(traits.includes('linguistic'))reasons.push('language eligibility');
 if(d.some(v=>v.applyMod))reasons.push('attribute scaling');
 if(d.some(v=>v.category==='persistent'))reasons.push('persistent damage degree scaling');
 if(d.length>1)reasons.push('multiple components');
 if(s.heightening?.type==='fixed')reasons.push('fixed heightening');
 const basicInstant=!!s.defense.save.basic&&s.duration?.value===''&&/^[123]$/.test(s.time?.value??'')&&d.length>0&&!s.area?.details&&(!s.target?.value||s.target.value==='1 creature')&&!s.requirements&&!traits.includes('hex');
 const text=s.description?.value??'';
 return {id:x.id,name:x.name,rank:traits.includes('cantrip')?0:s.level.value,focus:traits.includes('focus'),source:x.publication?.title,reviewed:reviewed.has(x.id),basicInstant,flags:reasons,conditionRefs:[...new Set([...text.matchAll(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.([^\]]+)\]/g)].map(m=>m[1]))],description:text.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()};
}).sort((a,b)=>Number(a.reviewed)-Number(b.reviewed)||Number(b.basicInstant)-Number(a.basicInstant)||a.flags.length-b.flags.length||a.rank-b.rank||a.name.localeCompare(b.name));
console.log(JSON.stringify({summary:{saveSpells:rows.length,basicInstantCandidates:rows.filter(x=>x.basicInstant).length,unreviewedBasicInstantCandidates:rows.filter(x=>x.basicInstant&&!x.reviewed).length},rows},null,2));
