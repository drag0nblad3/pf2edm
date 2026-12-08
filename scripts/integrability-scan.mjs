// Integrability scan of the whole pinned archive. The goal is full automation
// with no GM adjudication. Some published mechanics cannot fit that paradigm:
// GM judgment, open-ended answers, free-form creation or commands, narrative
// or social outcomes, world-scale travel or knowledge. This scan flags them
// from published text so they can be redesigned as automatable alternatives
// or removed. It never promotes anything; it only marks.
//
// Confidence: 'not-integrable' = a phrase that by itself requires judgment or
// free-form content; 'suspect' = a phrase that often does, to be confirmed.
// Usage: node scripts/integrability-scan.mjs [out.json] [report.md]
import {readFileSync,writeFileSync} from 'node:fs';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {descriptionText} from './owned-text-coverage.mjs';

/** Each category: strong patterns mark not-integrable; weak ones mark suspect. */
export const CATEGORIES={
  'gm-adjudication':{
    label:'Requires GM judgment',
    strong:[/\b(the )?GM (decides|determines|chooses|sets|might|may (decide|allow|rule|choose|determine|grant|require|let|adjust|increase|decrease)|can (decide|choose|determine|allow)|has final say|judges?|adjudicates?|tells you|describes|provides|reveals|answers)\b/i,/\bat the GM'?s discretion\b/i,/\b(GM'?s|game master'?s) (discretion|judgment|choice|approval)\b/i,/\bwith (the )?GM'?s? (approval|permission)\b/i,/\bas (determined|decided|chosen) by the GM\b/i,/\badjudicat\w+/i],
    weak:[/\b(the )?GM\b(?! rolls?\b)/,/\bappropriate (to|for) the (situation|circumstances)\b/i,/\bif the GM\b/i],
  },
  'open-ended-information':{
    label:'Open-ended questions, answers or knowledge',
    strong:[/\bask (a|one|up to \w+|the GM( a)?|\w+) questions?\b/i,/\banswers? (to )?(your|the|a|one) questions?\b/i,/\b(cryptic|vague) (answer|response|message|vision|omen)\b/i,/\breceive (a|an) (vision|omen|answer|message)\b/i,/\byou learn (the answer|whether|what|where|who|one useful|a useful)\b/i],
    weak:[/\b(omen|portent|prophec\w+|vision of)\b/i,/\blearn (information|something|a secret|one piece)\b/i,/\bglimpse\b/i,/\bclues?\b/i],
  },
  'free-form-creation':{
    label:'Free-form illusions, images or creations',
    strong:[/\billusor(y|ily)? (image|object|creature|scene|sound|disguise)s? of (any|anything|whatever)\b/i,/\b(any|whatever) (object|image|scene|sound|shape|form|appearance)s? you (can )?(imagine|choose|wish|want|desire|like)\b/i,/\banything you (can )?(imagine|wish|want|desire)\b/i,/\bwhatever you (wish|want|desire|imagine)\b/i],
    weak:[/\billusion of\b/i,/\bcreate an? (illusory|illusion|image|figment)\b/i,/\byou (can )?(shape|sculpt|mold) (it|the|stone|earth|wood|metal)\b/i,/\bdisguise\b/i,/\bany (object|shape|form)\b/i],
  },
  'free-form-command':{
    label:'Free-form commands, suggestions or control',
    strong:[/\b(follows?|obeys?|carr(y|ies) out) (your|the|a) (command|suggestion|order|instruction)s?\b/i,/\byou (can )?(command|order|suggest|instruct) (it|them|the (target|creature))s? to\b(?! (approach|flee|drop|fall prone|release|stand|run))/i,/\b(seemingly )?reasonable (course of action|suggestion|request)\b/i],
    weak:[/\bunder your (control|command)\b/i,/\bdominat\w+/i,/\b(commands?|suggestions?)\b/i,/\bcontrol (of|over) (the|a) (creature|target|mind|body)\b/i],
  },
  'social-narrative':{
    label:'Social influence, attitudes, beliefs or narrative-only effects',
    strong:[/\b(believes?|convinced|accepts?) (that )?(your|the) (lie|story|claims?|deception|words)\b/i,/\bno (mechanical|direct) (effect|benefit)\b/i,/\b(purely|only) (cosmetic|flavor|narrative)\b/i],
    weak:[/\battitudes?\b/i,/\b(convinc|persuad|befriend|reputation|rumou?r)\w*\b/i,/\bcharm(ed|s)?\b/i,/\bfavou?r (of|with|from)\b/i,/\b(friendly|hostile|unfriendly|helpful|indifferent) (toward|to)\b/i],
  },
  'communication':{
    label:'Communication, languages or speaking with creatures',
    strong:[/\b(you|it|they|can|could) (can )?(understand and )?(speak|communicate|converse|talk) with (animals|plants|the dead|spirits|elementals|fungi|vermin|any creature|corpses|objects)\b/i,/\bask (it|the (corpse|spirit|plant|animal))\b/i,/\bunderstand (any|all|every) (spoken |written )?language\b/i],
    weak:[/\b(speak|communicate|converse|talk) with (animals|plants|the dead|spirits)\b/i,/\btelepath\w*\b/i,/\b(learn|learns|speak|speaks|read|reads) (one|two|a|an|additional|new) languages?\b/i,/\bcommunicat\w+\b/i,/\bmessage\b/i],
  },
  'world-scale-travel':{
    label:'Planar travel, long-range teleportation or locations off the map',
    strong:[/\b(travel|transport|teleport)\w* (you|yourself|creatures|them|the targets?)? ?(to|into) (another|a different|any|the) plane\b/i,/\b(any|a) (location|place|destination) you (have )?(seen|visited|know|chose|choose)\b/i,/\b(teleport|travel|transport)\w*\b[^.]{0,60}\b(miles|kilometers|leagues)\b/i,/\bdemiplane\b/i,/\bplane shift\b/i],
    weak:[/\b(planes?|planar)\b/i,/\bteleport\w*\b/i,/\bacross (the )?(world|continent|country)\b/i],
  },
  'remote-sensing':{
    label:'Scrying, detection or knowledge beyond the encounter',
    strong:[/\b(spy on|scry on|scrying sensor|invisible sensor)\b/i,/\b(see|hear|view|observe) (through|from) (the|a) (eyes|ears|senses) of\b/i,/\bdirection (to|toward) (the|a|an) (nearest|target|object|creature|location)\b/i,/\blocate (a|an|the) (creature|object|person|item|location)\b/i],
    weak:[/\bscry\w*\b/i,/\bdetect\w*\b/i,/\bsense the presence\b/i,/\bread (the )?(thoughts|mind|surface thoughts)\b/i],
  },
  'world-alteration':{
    label:'Reality changes, wishes, resurrection or permanent world effects',
    strong:[/\b(alter|reshape|rewrite) (reality|history|the past|fate|destiny)\b/i,/\bcasts? (Wish|Miracle)\b/,/\breturns? (a|the) (dead|deceased) (creature )?to life\b/i,/\b(raise|resurrect|revive)s? (a|the) dead\b/i,/\bpermanent(ly)? (changes?|alters?|transforms?)\b/i],
    weak:[/\bpermanent(ly)?\b/i,/\bresurrect\w*|reincarnat\w*/i,/\bsoul\b/i,/\bwish\b/i],
  },
  'no-modeled-effect':{label:'No effect the engine models (narrative, utility or information only)',strong:[],weak:[]},
  'creative-improvisation':{
    label:'Depends on player description or improvisation',
    strong:[/\byou (describe|explain|propose|invent|come up with)\b/i,/\b(describe|explain) (how|what|why) you\b/i,/\bimprovis\w+ (a|an|any)\b/i],
    weak:[/\bcreative\w*|clever(ly)?\b/i,/\bimprovis\w+\b/i],
  },
  'long-timescale':{
    label:'Downtime, days or longer, outside the encounter/exploration loop',
    strong:[/\bduring downtime\b/i,/\bdowntime activit(y|ies)\b/i,/\b(takes?|requires?|spend|spends|over) (a|one|\d+|several) (weeks?|months?|years?)\b/i],
    weak:[/\bdowntime\b/i,/\b(days?|weeks?|months?) of\b/i,/\bonce per (week|month|year)\b/i,/\bfor (a|one|\d+) (weeks?|months?|years?)\b/i],
  },
};

const SKIP_PACKS=new Set(['bestiary-effects','feat-effects','equipment-effects','spell-effects','other-effects','campaign-effects','conditions','criticaldeck','journals','macros','rollable-tables']);
function snippet(text,match){
  const at=Math.max(0,match.index-60),end=Math.min(text.length,match.index+match[0].length+60);
  return (at?'…':'')+text.slice(at,end).replace(/\s+/g,' ').trim()+(end<text.length?'…':'');
}
// Effects the engine models: if a description has none of these, its outcome
// probably lives outside game state (narrative, utility or information). Too
// coarse to mark on its own, so it only raises 'suspect'.
const MODELED=/\b(damage|Hit Points|HP|bonus|penalty|Speed|resistance|weakness|immun\w*|saving throws?|saves?|attack rolls?|Strikes?|flat check|counteract\w*|difficult terrain|cover|temporary|heal\w*|dying|wounded|persistent|DC|checks?|proficien\w*|trained|expert|master|legendary|spell slots?|Focus Points?|gain the|burst|cone|emanation|initiative|Perception|off-guard|AC|Armor Class|reach|range increment|conditions?|auras?|Stride|Step|Fly|Swim|Climb|Burrow|squares?|feet|light|bright|dim|darkness|summon\\w*|minions?|Sustain\\w*|ends?|attacks?|blinded|clumsy|concealed|confused|controlled|dazzled|deafened|doomed|drained|enfeebled|fascinated|fatigued|fleeing|frightened|grabbed|hidden|immobilized|invisible|paralyzed|petrified|prone|quickened|restrained|sickened|slowed|stunned|stupefied|unconscious|undetected)\b/i;
/** Foundry traits that by themselves signal out-of-model outcomes. */
const TRAIT_FLAGS={prediction:['open-ended-information','suspect'],scrying:['remote-sensing','not-integrable'],detection:['remote-sensing','suspect'],illusion:['free-form-creation','suspect'],linguistic:['communication','suspect'],downtime:['long-timescale','suspect']};
export function classifyText(html,{traits=[],type,structured=false}={}){
  const text=descriptionText(html).replace(/\s+/g,' ');
  const flags=[];
  // Rule elements or weapon/armor statistics carry mechanics outside the text.
  if(!structured&&text.trim().length>40&&!MODELED.test(text))
    flags.push({code:'no-modeled-effect',confidence:'suspect',evidence:text.trim().slice(0,140)+(text.trim().length>140?'…':'')});
  for(const t of traits){const f=TRAIT_FLAGS[t];if(f&&!flags.some(x=>x.code===f[0]))flags.push({code:f[0],confidence:f[1],evidence:'trait:'+t});}
  for(const [code,c] of Object.entries(CATEGORIES)){
    for(const [confidence,list] of [['not-integrable',c.strong],['suspect',c.weak]]){
      const hit=list.map(p=>p.exec(text)).find(Boolean);
      const prior=flags.find(f=>f.code===code);
      if(hit&&(!prior||prior.confidence==='suspect'&&confidence==='not-integrable')){if(prior)flags.splice(flags.indexOf(prior),1);flags.push({code,confidence,evidence:snippet(text,hit)});break;}
      if(hit)break;
    }
  }
  return flags;
}
/** Rulable categories describe a clause that a fixed house rule can replace
 * (an alternative version); the rest put the outcome outside game state. */
export const RULABLE=new Set(['gm-adjudication','long-timescale']);
export function statusOf(flags,modeled=true){
  const strong=flags.filter(f=>f.confidence==='not-integrable');
  if(strong.length)return strong.every(f=>RULABLE.has(f.code))&&modeled?'needs-ruling':'not-integrable';
  // Corroborated weak evidence: no modeled effect plus another out-of-model
  // signal, or three independent weak signals.
  const codes=new Set(flags.map(f=>f.code));
  if(!modeled&&codes.size>=2||codes.size>=3)return 'likely-not-integrable';
  return flags.length?'suspect':'integrable';
}

export function scanArchive(root){
  const manifest=JSON.parse(readFileSync(root+'/manifest.json','utf8'));
  const packs=manifest.packs.map(p=>p.pack).filter(p=>!SKIP_PACKS.has(p));
  const out=[];
  for(const r of readSourcePacks(root,manifest,packs)){
    const STAT_TYPES=new Set(['weapon','armor','shield','ammo']);
    const units=[{id:r.id,name:r.name,type:r.type,html:r.system?.description?.value,traits:r.system?.traits?.value??[],structured:STAT_TYPES.has(r.type)||(r.system?.rules??[]).length>0}];
    // Creature abilities live as embedded action items; Strikes and spells are
    // scanned through their own packs.
    if(Array.isArray(r.items))for(const it of r.items)if(it.type==='action')
      units.push({id:r.id+'#'+(it.sourceId??it.id),name:r.name+': '+it.name,root:r.id,ability:it.name,type:'creature-ability',html:it.system?.description?.value,traits:it.system?.traits?.value??[],structured:(it.system?.rules??[]).length>0});
    for(const u of units){
      const flags=classifyText(u.html,{traits:Array.isArray(u.traits)?u.traits:[],type:u.type,structured:u.structured});
      const modeled=!flags.some(f=>f.code==='no-modeled-effect');
      out.push({id:u.id,name:u.name,...(u.root?{root:u.root,ability:u.ability}:{}),pack:r.pack,type:u.type,level:Number(r.system?.level?.value??r.system?.details?.level?.value??0),license:r.publication?.license??r.license??null,status:statusOf(flags,modeled),flags});
    }
  }
  return {revision:manifest.revision,scanned:out.length,rows:out};
}

export const DATA_PATH='src/data/compendium/integrability-scan.json';
export const DECISIONS_PATH='src/data/compendium/integrability-decisions.json';
export const REPORT_PATH='docs/INTEGRABILITY_SCAN.md';
export function scanData(root='data/pf2e-source'){
  const scan=scanArchive(root);
  // Suspects keep identity and codes only; stronger tiers keep evidence.
  const rows=scan.rows.filter(r=>r.status!=='integrable').map(({license,...r})=>r.status==='suspect'?
    {id:r.id,name:r.name,...(r.root?{root:r.root,ability:r.ability}:{}),status:r.status,codes:r.flags.map(f=>f.code)}:r);
  // Confirmed decisions override the scan's tier.
  const decisions=new Map(JSON.parse(readFileSync(DECISIONS_PATH,'utf8')).decisions.map(d=>[d.id,d]));
  for(const r of rows){const d=decisions.get(r.id);if(d){r.decision=d.decision;if(d.note)r.note=d.note;if(d.replacement)r.replacement=d.replacement;}}
  const counts={scanned:scan.scanned};
  for(const st of ['not-integrable','needs-ruling','likely-not-integrable','suspect'])counts[st]=rows.filter(r=>r.status===st).length;
  return {schemaVersion:1,archiveRevision:scan.revision,generator:'scripts/integrability-scan.mjs',counts,rows};
}
const serialize=data=>JSON.stringify({...data,rows:undefined})
  .replace(/}$/,',"rows":[\n'+data.rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]}')+'\n';

const PLAYER_PACKS=new Set(['feats','class-features','ancestry-features','spells','actions','heritages','ancestries','backgrounds','classes','familiar-abilities','deities','boons-and-curses']);
const group=r=>r.type==='creature-ability'||/bestiary|monster-core|npc-core|hazards/.test(r.pack??'')?'Creatures and hazards':r.pack==='equipment'?'Equipment':PLAYER_PACKS.has(r.pack)?'Player options':'Other';
export function report(data){
  const tiers=['not-integrable','needs-ruling','likely-not-integrable','suspect'];
  const strong=data.rows.filter(r=>r.status!=='suspect');
  const groups=[...new Set(strong.map(group))].sort();
  const n=(list,f)=>list.filter(f).length;
  const codes=Object.keys(CATEGORIES);
  const lowPlayer=strong.filter(r=>group(r)==='Player options'&&r.level<=8);
  const examples=(code,tier)=>strong.filter(r=>r.status===tier&&r.flags.some(f=>f.code===code&&f.confidence!=='suspect'||tier==='likely-not-integrable'&&f.code===code)).slice(0,6)
    .map(r=>'  - '+r.name+' ('+r.pack+'): '+String((r.flags.find(f=>f.code===code)??r.flags[0]).evidence??'').replace(/\|/g,'/').slice(0,140));
  return ['# Integrability scan','',
`Generated by \`node scripts/integrability-scan.mjs\` over the pinned archive (\`${String(data.archiveRevision).slice(0,12)}\`): ${data.counts.scanned.toLocaleString('en-US')} published descriptions (every record plus every creature ability; effect packs excluded). Full results: \`${DATA_PATH}\`. Confirmed decisions: \`${DECISIONS_PATH}\`.`,'',
'Goal: every mechanic fully automated, with no GM adjudication. This scan flags published mechanics that cannot fit that paradigm so they can be redesigned as an automatable alternative or removed. It never turns anything on.','',
'| Tier | Meaning | Count |','|---|---|---:|',
`| not-integrable | Text or trait that by itself puts the outcome outside game state (open-ended answers, free-form commands, scrying, planar travel, reality changes) | ${data.counts['not-integrable']} |`,
`| needs-ruling | Otherwise modeled, but a clause leaves a decision to the GM or to downtime; a fixed house rule can replace it (alternative version) | ${data.counts['needs-ruling']} |`,
`| likely-not-integrable | Corroborated weak signals: no modeled effect plus another out-of-model signal, or three independent signals | ${data.counts['likely-not-integrable']} |`,
`| suspect | One weak signal; triage list | ${data.counts.suspect} |`,'',
'Precision: keyword and trait based. The two strong tiers were sampled by hand during tuning; the likely tier is a triage queue, and suspect is a long tail. Confirm or overturn individual results in the decisions file; the scan never overrides a decision.','',
'## By content group (strong tiers)','','| Group | not-integrable | needs-ruling | likely |','|---|---:|---:|---:|',
...groups.map(g=>`| ${g} | ${n(strong,r=>group(r)===g&&r.status==='not-integrable')} | ${n(strong,r=>group(r)===g&&r.status==='needs-ruling')} | ${n(strong,r=>group(r)===g&&r.status==='likely-not-integrable')} |`),'',
`Player options up to level 8: ${n(lowPlayer,r=>r.status==='not-integrable')} not-integrable, ${n(lowPlayer,r=>r.status==='needs-ruling')} needs-ruling, ${n(lowPlayer,r=>r.status==='likely-not-integrable')} likely.`,'',
'## By category','','| Category | not-integrable | needs-ruling | likely |','|---|---:|---:|---:|',
...codes.map(c=>`| ${CATEGORIES[c].label} (\`${c}\`) | ${n(strong,r=>r.status==='not-integrable'&&r.flags.some(f=>f.code===c&&f.confidence==='not-integrable'))} | ${n(strong,r=>r.status==='needs-ruling'&&r.flags.some(f=>f.code===c&&f.confidence==='not-integrable'))} | ${n(strong,r=>r.status==='likely-not-integrable'&&r.flags.some(f=>f.code===c))} |`),'',
'## Examples','',...codes.flatMap(c=>{const ex=[...examples(c,'not-integrable'),...examples(c,'needs-ruling')].slice(0,6);return ex.length?['- **'+CATEGORIES[c].label+'**',...ex]:[];}),'',
'## Workflow','','1. The campaign census marks occurrences whose source is in a strong tier with an `integrability:<tier>` blocker, so they can never count as automated.','2. Triage the campaign hits first, then player options up to level 8, then everything else.','3. Record each outcome in the decisions file: `alternative` (with a replacement design), `remove`, `not-integrable` (confirmed) or `integrable` (false positive, with a note).','4. Regenerate with `node scripts/integrability-scan.mjs`. CI checks that the committed scan is current (`--check`).',''].join('\n');
}

if(import.meta.url===`file://${process.argv[1]}`){
  const data=scanData();
  const text=serialize(data);
  if(process.argv[2]==='--check'){
    if(readFileSync(DATA_PATH,'utf8')!==text){console.error('integrability scan is stale: run node scripts/integrability-scan.mjs');process.exit(1);}
  }else{writeFileSync(DATA_PATH,text);writeFileSync(REPORT_PATH,report(data));}
  console.log(JSON.stringify(data.counts));
}
