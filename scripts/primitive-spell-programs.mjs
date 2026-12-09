// Reproducible publication of reviewed primitive programs. No content-name
// branches. Structured base/heightening packets come from the pinned archive;
// prose-only check/branch riders and exact linked-source reviews are data.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const archive=p=>read(p).trim().split('\n').map(JSON.parse);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason);};
function formulaParts(s){const m=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(s);requireThat(m,'Unsupported structured formula '+s);return m.slice(1).map(x=>Number(x??0));}
export function generatePrimitiveSpellPrograms(sources,effects,reviews){
 const rows=[];
 requireThat(reviews.schemaVersion===1&&Array.isArray(reviews.records)&&new Set(reviews.records.map(r=>r.sourceId)).size===reviews.records.length,'Invalid review inventory');
 for(const review of reviews.records){
  const s=sources.get(review.sourceId);
  requireThat(s?.type==='spell'&&s.parentId===null&&hash(s)===review.sourceFingerprint&&s.publication.remaster,'Stale or unreviewed spell source '+review.sourceId);
  for(const d of review.dependencies??[])requireThat(effects.has(d.id)&&hash(effects.get(d.id))===d.fingerprint,'Stale linked source '+d.id);
  const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=Number.parseInt(sys.range.value);
  requireThat([1,2,3].includes(cost)&&Number.isSafeInteger(rangeFt)&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&['1 creature','1 willing creature'].includes(sys.target.value)&&['enemy','ally'].includes(review.target)&&!!review.check===attack,'Unsupported reviewed target or check profile');
  const packets=Object.values(sys.damage??{}),increments=Object.values(sys.heightening?.damage??{}),interval=sys.heightening?.interval;
  requireThat(packets.length===1&&increments.length===1&&Number.isSafeInteger(interval)&&interval>0,'Expected one structured scalable packet');
  const p=packets[0],healing=p.kinds.length===1&&p.kinds[0]==='healing';
  requireThat((healing||p.kinds.length===1&&p.kinds[0]==='damage')&&!p.category&&!p.applyMod&&!p.materials?.length&&!(healing&&attack),'Unsupported native packet');
  const [dice,sides,flat]=formulaParts(p.formula),[delta,deltaSides,deltaFlat]=formulaParts(increments[0]);
  requireThat(sides===deltaSides,'Mixed die heightening requires another primitive');
  const profiles={};
  const packet=(formula,critical=false)=>healing?{primitive:'vitality.healing',input:{recipient:'recipient',formula}}:{primitive:'damage.combat-application',input:{recipient:'recipient',formula,type:p.type,...(critical?{multiplier:2}:{})}};
  for(let rank=baseRank;rank<=10;rank++){
   const stepsUp=Math.floor((rank-baseRank)/interval),totalFlat=flat+stepsUp*deltaFlat;
   const formula=(dice+stepsUp*delta)+'d'+sides+(totalFlat?'+'+totalFlat:'');
   const steps=attack?[review.check,{primitive:'composition.branch',input:{on:review.check.result,branches:{criticalFailure:[],failure:[],success:[...review.onSuccess,packet(formula)],criticalSuccess:[...review.onCriticalSuccess,packet(formula,true)]}}}]:[packet(formula),...review.after];
   const compiled=compilePrimitiveSteps(steps);
   requireThat(compiled.status==='compiled-unbound'&&!compiled.issues.length,'Uncompilable source '+review.sourceId+' rank '+rank+': '+JSON.stringify(compiled.issues));
   profiles[String(rank)]=steps;
  }
  rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles});
 }
 return {schemaVersion:1,archiveRevision:reviews.archiveRevision,records:rows};
}
const reviews=JSON.parse(read('./primitive-spell-program-reviews.json'));
const manifest=JSON.parse(read('../data/pf2e-source/manifest.json'));
requireThat(manifest.revision===reviews.archiveRevision,'Pinned archive changed');
const index=xs=>new Map(xs.map(x=>[x.id,x]));
const generated=generatePrimitiveSpellPrograms(index(archive('../data/pf2e-source/spells-001.jsonl')),index(archive('../data/pf2e-source/spell-effects-001.jsonl')),reviews);
const destination=new URL('../src/data/compendium/primitive-spell-actions.json',import.meta.url),output=JSON.stringify(generated,null,2)+'\n';
if(process.argv.includes('--check'))requireThat(readFileSync(destination,'utf8')===output,'Published spell programs differ from compiled reviewed source');
else writeFileSync(destination,output);
console.log('Declarative primitive spell programs: '+generated.records.length+' roots / '+generated.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');
