// Unified ranked worklist for the rules wiring pipeline (docs/RULES_WIRING_PIPELINE.md
// step D1). Groups every non-automated campaign census occurrence by its
// blocker, ranks blockers by what resolving them unlocks, adds catalog unlock
// counts from the level <= 8 feat audit when available, and marks blockers
// already claimed by an open PR or worker branch.
// Usage: node scripts/worklist.mjs census.json [--audit feat-audit.json] [--claims] [--json out.json] [--top N]
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

/** Stable slug and work type for a census blocker. */
export function classifyBlocker(b){
  let m;
  if((m=/^bind:no-native-route:(.+)$/.exec(b)))return {slug:'spell-route-'+m[1],type:'spell route contract',detail:m[1]};
  if(b==='bind:manual-only-spell')return {slug:'spell-manual-only',type:'spell route contract',detail:'spells marked manual-only'};
  if(b==='bind:not-castable')return {slug:'spell-not-castable',type:'spell acquisition',detail:'sheet spell not in cast options'};
  if((m=/^probe:(.+)$/.exec(b)))return {slug:'probe-'+slug(m[1]),type:'probe failure',detail:m[1]};
  if((m=/^strike:(.+)$/.exec(b)))return {slug:'strike-'+m[1],type:'enemy Strike',detail:m[1]};
  if((m=/^registry:([^:]+):(.+)$/.exec(b)))return {slug:'handler-'+slug(m[1])+'-'+m[2],type:m[1]==='source'?'activation/lifecycle':'rule element handler',detail:m[1]+' '+m[2]};
  if((m=/^integrability:(.+)$/.exec(b)))return {slug:'integrability-'+m[1],type:'integrability triage',detail:m[1]};
  if((m=/^text-coverage:(.+)$/.exec(b)))return {slug:'text-coverage-'+m[1],type:'text coverage gap',detail:m[1]};
  if((m=/^enemy:([^:]+):(.+)$/.exec(b)))return {slug:'enemy-'+m[1]+'-'+m[2],type:'enemy domain check',detail:m[1]+' '+m[2]};
  const known={
    'manual-ability':['enemy ability route','enemy ability typed manual: needs a native route (pipeline C2)'],
    'ability-campaign-route-verification-required':['enemy ability probe','enemy ability with a route but no execution probe (pipeline C2)'],
    'missing-exact-source-identity':['source linking','occurrence has no exact compendium ID'],
    'player-evidence:unverified':['feat probe or native registry','owned source with no proof (pipeline B1/B2)'],
    'registry:no-rule-inventory':['linked effect, inline rolls or drafted encoding','no rule elements of its own: bind linked Foundry effects or inline rolls, else draft (pipeline B2/E)'],
    'foundry-linked-effect':['linked effect binding','rules live in a linked Foundry effect item'],
    'foundry-inline-rolls':['inline roll binding','mechanics are Foundry inline roll macros'],
    'foundry-description-only':['drafted encoding','description text only in Foundry (pipeline E)'],
    'equipment-evidence-not-yet-indexed':['item route','equipment not indexed (coverage plan phase 4)'],
    'equipment-runtime-verification-required':['item probe','equipment without an execution probe'],
    'whole-enemy-verification-required':['enemy domain check','whole-enemy verification (pipeline C3)'],
    'hazard-campaign-route-verification-required':['hazard probe','hazard without an execution probe (pipeline C4)'],
    'campaign-route-verification-required':['probe missing','route exists but no execution probe'],
    'no-matching-player-evidence':['feat probe or native registry','exact source has no player evidence row (pipeline B1/B2)'],
  }[b];
  if(known)return {slug:slug(b),type:known[0],detail:known[1]};
  return {slug:slug(b),type:'other',detail:b};
}
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);

export function buildWorklist(census,{audit,claims=[]}={}){
  const groups=new Map();
  const discovery=new Map((census.implementation?.entries??[]).map(r=>[r.id,r.stage]));
  for(const e of census.entries){
    if(e.status==='automated'||e.suitability?.status==='DNI'||e.blockers.includes('integrability:DNI'))continue;
    for(const b of e.blockers){
      const c=classifyBlocker(b);
      const g=groups.get(c.slug)??{...c,blockers:new Set(),occurrences:0,sole:0,sources:new Set(),samples:new Map(),sessions:new Set(),implementation:{integrated:0,codeLinked:0,catalogued:0,undiscovered:0,unmeasured:0}};
      const stage=discovery.get(e.id);g.implementation[stage==='code-linked'?'codeLinked':stage&&stage!=='dni'?stage:'unmeasured']++;
      g.blockers.add(b);g.occurrences++;if(e.blockers.length===1)g.sole++;
      g.sources.add(e.sourceId??e.kind+':'+e.name);g.sessions.add(e.session);
      g.samples.set(e.kind+': '+e.name,(g.samples.get(e.kind+': '+e.name)??0)+1);
      groups.set(c.slug,g);
    }
  }
  // Catalog unlocks: feat audit sole blockers keyed like registry blockers.
  const catalog=new Map();
  for(const [b,n] of audit?.soleBlockers??[]){
    const m=/^unsupported:(.+)$/.exec(b);
    catalog.set(m?'handler-'+slug(m[1])+'-unsupported-element':b,n);
  }
  const items=[...groups.values()].map(g=>({
    slug:g.slug,type:g.type,detail:g.detail,blockers:[...g.blockers].sort(),
    occurrences:g.occurrences,soleOccurrences:g.sole,...(census.implementation?{implementation:g.implementation}:{}),uniqueSources:g.sources.size,firstSession:Math.min(...g.sessions),
    catalogSoleUnlocks:catalog.get(g.slug)??0,
    samples:[...g.samples].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,c])=>c>1?n+' ×'+c:n),
    claimedBy:claims.find(c=>c.text.includes(g.slug))?.ref??null,
  }));
  // Direct unlocks first, then total exposure, then catalog reach.
  const score=i=>i.soleOccurrences*3+i.occurrences+i.catalogSoleUnlocks/10;
  items.sort((a,b)=>score(b)-score(a)||a.slug.localeCompare(b.slug));
  return {revision:census.revision,generated:new Date(0).toISOString(),counts:census.counts,...(census.implementation?{implementation:{total:census.implementation.total,prioritySources:census.implementation.worklist}}:{}),items};
}

export function openClaims(repo='drag0nblad3/pf2edm'){
  try{
    const prs=JSON.parse(execFileSync('gh',['api',`repos/${repo}/pulls?state=open&per_page=100`],{encoding:'utf8'}));
    return prs.map(p=>({ref:'#'+p.number,text:(p.title+' '+p.head.ref).toLowerCase()}));
  }catch{return [];}
}

export function worklistMarkdown(w,limit=25){
  return ['## Rules wiring worklist','',`Census \`${String(w.revision).slice(0,8)}\`: ${w.counts.automated} automated, ${w.counts.partial} partial, ${w.counts.manual} manual of ${w.counts.total}.`,'',
    '| # | Slug | Type | Occurrences (sole) | Sources | Catalog sole unlocks | Claimed | Samples |','|---:|---|---|---:|---:|---:|---|---|',
    ...w.items.slice(0,limit).map((i,n)=>`| ${n+1} | \`${i.slug}\` | ${i.type} | ${i.occurrences} (${i.soleOccurrences}) | ${i.uniqueSources} | ${i.catalogSoleUnlocks||''} | ${i.claimedBy??''} | ${i.samples.join(', ').replace(/\|/g,'/')} |`),''].join('\n');
}

if(import.meta.url===`file://${process.argv[1]}`){
  const args=process.argv.slice(2);
  const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:undefined;};
  const census=JSON.parse(readFileSync(args[0]??'campaign-census.json','utf8'));
  const auditPath=opt('--audit');
  const w=buildWorklist(census,{audit:auditPath?JSON.parse(readFileSync(auditPath,'utf8')):undefined,claims:args.includes('--claims')?openClaims():[]});
  if(opt('--json'))writeFileSync(opt('--json'),JSON.stringify(w,null,1)+'\n');
  console.log(worklistMarkdown(w,Number(opt('--top')??25)));
}
