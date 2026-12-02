import { readFileSync,writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { STANDALONE_ENCOUNTERS } from '../../src/data/initialCampaign';
import { createStarterRoster } from '../../src/lib/pathbuilderParser';
import { instantiateCreature } from '../../src/lib/bestiary';
import type { CharacterSheet, CombatEncounterData } from '../../src/types/pf2e';
import { simulateFight,summarize } from './engine';
import type { FightOptions,PartyPolicy } from './engine';

const {values:v}=parseArgs({options:{
  help:{type:'boolean'},list:{type:'boolean'},encounter:{type:'string',default:'all'},runs:{type:'string',default:'100'},seed:{type:'string',default:'20261202'},
  difficulty:{type:'string',default:'all'},policy:{type:'string',default:'tactical'},rounds:{type:'string',default:'30'},party:{type:'string'},'party-file':{type:'string'},'encounter-file':{type:'string'},flags:{type:'string',default:''},template:{type:'string',default:'none'},json:{type:'string'},trace:{type:'boolean'},'no-hero-points':{type:'boolean'}
}});
if(v.help){console.log('bun run fight:sim -- --list | --encounter ID|all --runs 100 --seed 42 --difficulty forgiving|standard|challenging|all --policy basic|tactical --rounds 30 --party ID,ID,... | --party-file party.json --encounter-file encounter.json --flags flag,flag --template none|weak|elite --json report.json --trace --no-hero-points');process.exit(0);}
const roster=createStarterRoster();
if(v.list){console.table(STANDALONE_ENCOUNTERS.map(e=>({id:e.id,title:e.title,severity:e.severity,enemies:e.enemies.length})));console.table(roster.map(p=>({id:p.id,name:p.name,level:p.level,class:p.className,companions:p.companions?.length??0})));process.exit(0);}
const integer=(x:string|undefined,min:number,max:number,label:string)=>{const n=Number(x);if(!Number.isInteger(n)||n<min||n>max)throw Error(label+' must be '+min+'..'+max);return n;};
const runs=integer(v.runs,1,100000,'runs'),seed=integer(v.seed,0,4294967295,'seed'),maxRounds=integer(v.rounds,1,200,'rounds');
if(!['basic','tactical'].includes(v.policy!))throw Error('Invalid party policy');
if(!['none','weak','elite'].includes(v.template!))throw Error('Invalid template');
if(!['forgiving','standard','challenging','all'].includes(v.difficulty!))throw Error('Invalid difficulty');
if(v.party&&v['party-file'])throw Error('Choose --party or --party-file');
if(v.trace&&(runs!==1||v.difficulty==='all'||(v.encounter==='all'&&!v['encounter-file'])))throw Error('--trace requires one encounter, one difficulty and --runs 1');
const party:CharacterSheet[]=v['party-file']?JSON.parse(readFileSync(v['party-file'],'utf8')):v.party?v.party.split(',').map(id=>{const p=roster.find(x=>x.id===id);if(!p)throw Error('Unknown party ID '+id);return p;}):roster.slice(0,4);
if(!Array.isArray(party)||!party.length)throw Error('Party file must be an array of CharacterSheet objects');
const encounters:CombatEncounterData[]=v['encounter-file']?[JSON.parse(readFileSync(v['encounter-file'],'utf8'))]:v.encounter==='all'?STANDALONE_ENCOUNTERS:STANDALONE_ENCOUNTERS.filter(e=>e.id===v.encounter);
if(!encounters.length)throw Error('Unknown encounter; use --list');
const difficulties=(v.difficulty==='all'?['forgiving','standard','challenging']:[v.difficulty]) as NonNullable<FightOptions['difficulty']>[];
const rows=[];
for(const raw of encounters){
  const enc=structuredClone(raw);enc.enemies=enc.enemies.map(e=>e.compendiumId&&typeof e.maxHp!=='number'?instantiateCreature({...e,compendiumId:e.compendiumId}):e);
  for(const difficulty of difficulties){
    const start=performance.now();
    const results=Array.from({length:runs},(_,i)=>simulateFight(party,enc,{seed:(seed+i)>>>0,maxRounds,difficulty,policy:v.policy as PartyPolicy,flags:v.flags!.split(',').filter(Boolean),template:v.template as FightOptions['template'],heroPoints:!v['no-hero-points'],trace:v.trace}));
    rows.push({encounter:enc.id,title:enc.title,severity:enc.severity,difficulty,...summarize(results),elapsedMs:Math.round(performance.now()-start),...(v.trace?{trace:results[0]}:{})});
  }
}
console.table(rows.map(r=>({encounter:r.encounter,difficulty:r.difficulty,n:r.trials,win:(r.winRate*100).toFixed(1)+'%',ci:r.winRate95.map(x=>(x*100).toFixed(1)).join('–')+'%',loss:r.losses,timeout:r.timeouts,rounds:r.meanRounds.toFixed(1),downs:r.meanDowns.toFixed(2),hp:(r.meanHpFraction*100).toFixed(0)+'%',ms:r.elapsedMs})));
for(const w of new Set(rows.flatMap(r=>r.warnings)))console.warn('Model limitation: '+w);
const report={schema:1,seed,runs,policy:v.policy,maxRounds,party:party.map(p=>({id:p.id,name:p.name,level:p.level})),flags:v.flags!.split(',').filter(Boolean),template:v.template,heroPoints:!v['no-hero-points'],rows};
if(v.json){writeFileSync(v.json,JSON.stringify(report,null,2)+'\n');console.log('Wrote '+v.json);}
if(v.trace)console.log(JSON.stringify(rows[0].trace,null,2));
