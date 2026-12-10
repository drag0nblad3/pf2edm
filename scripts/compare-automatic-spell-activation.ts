// Paired ordinary-play experiment, not an activation gate or a coverage census.
// The same independent expected outcomes run on both revisions. Do not read
// generated programs to derive the expected effects; that would be circular.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {areaSaveSpellRequest,directSaveSpellRequest,canRouteDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import type {Combatant,CombatEncounterData,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';

type Case={name:string;sourceId:string;rank:number;tradition:SpellEntry['tradition'];cost:1|2|3;area?:'aimed'|'emanation';focus?:true;damage?:number;condition?:[string,number?][];persistent?:string;move?:'toward'|'away';policy?:'undead'|'enemy';buff?:{target:'self'|'ally';selector:string;value:number};control?:true};
// Fixed expected base-rank ordinary outcomes from the pinned spell rules.
// Save fixtures roll natural 1 and all damage dice 1; attack fixtures roll
// natural 20 and maximum damage dice. Movement selects exactly 5 feet.
const cases:Case[]=[
 {name:'Arrow Salvo',sourceId:'spells:7PnjDM52lb4LEqHR',rank:6,tradition:'arcane',cost:2,area:'aimed',damage:16,condition:[['Prone']]},
 {name:'Timber',sourceId:'spells:9I8mp7RkjeXbkYfx',rank:0,tradition:'arcane',cost:2,area:'aimed',damage:4,condition:[['Dazzled']]},
 {name:'Shadow Strike',sourceId:'spells:AZKN2gnZSw2IHsQc',rank:4,tradition:'arcane',cost:3,damage:100,move:'toward'},
 {name:'Attacked from Within',sourceId:'spells:B4p4cD9Q71mHTpOP',rank:7,tradition:'divine',cost:2,damage:24,condition:[['Frightened',2],['Off-Guard']]},
 {name:'Eradicate Undeath',sourceId:'spells:J5MNC4xq3CHH31qT',rank:4,tradition:'focus',cost:2,area:'aimed',focus:true,damage:8,policy:'undead'},
 {name:'Tailwind',sourceId:'spells:KcLVELhCUcKXxiKE',rank:1,tradition:'arcane',cost:2,buff:{target:'self',selector:'land-speed',value:10}},
 {name:'Heroism',sourceId:'spells:KqvqNAfGIE5a9wSv',rank:3,tradition:'divine',cost:2,buff:{target:'ally',selector:'attack',value:1}},
 {name:'Entreat the Many',sourceId:'spells:Vg4K3dTDswNQf4Bx',rank:6,tradition:'focus',cost:2,area:'emanation',focus:true,damage:16,condition:[['Prone']],policy:'enemy'},
 {name:'Fleet Step',sourceId:'spells:aEM2cttJ2eYcLssW',rank:1,tradition:'arcane',cost:2,buff:{target:'self',selector:'land-speed',value:30}},
 {name:'Haunting Hymn',sourceId:'spells:b5BQbwmuBhgPXTyi',rank:0,tradition:'divine',cost:2,area:'aimed',damage:2,condition:[['Deafened']]},
 {name:'Hurtling Stone',sourceId:'spells:pRKaEXnjGJXbPHPC',rank:1,tradition:'focus',cost:1,focus:true,damage:24,move:'away'},
 {name:'Painful Vibrations',sourceId:'spells:qTzvVnAMWL05VitC',rank:4,tradition:'divine',cost:2,damage:16,condition:[['Sickened',2],['Deafened']]},
 {name:'Caustic Blast',sourceId:'spells:thAHF1zxNplLCJPO',rank:0,tradition:'arcane',cost:2,area:'aimed',damage:2,persistent:'acid'},
 {name:'Calcium Rain',sourceId:'spells:yil09OX5uMCs3Z8v',rank:5,tradition:'arcane',cost:2,area:'aimed',damage:20,persistent:'bleed'},
];
// Same synthetic actor chassis on both revisions. Owned slot/focus/cantrip
// selection and normal resolver debit are real; these are not campaign builds.
function actor(id:string,side:'pc'|'enemy',x:number,y:number,level:number):Combatant{
 return {id,name:id,side,x,y,zFt:0,level,actionsRemaining:3,currentHp:500,maxHp:500,tempHp:0,
 conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,
 ac:17,speedFt:25,vision:'normal',initiative:side==='pc'?20:10,saves:{fortitude:0,reflex:0,will:0},
 traits:[],immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
}
type Result={name:string;sourceId:string;rank:number;pass:boolean;route?:string;manualOnly?:boolean;issue?:string;observed?:unknown};
function run(c:Case):Result{
 const out:Result={name:c.name,sourceId:c.sourceId,rank:c.rank,pass:false};
 const fail=(issue:string)=>({...out,issue});
 try{
  const rank=Math.max(1,c.rank),level=2*rank-1;
  const spell=resolveSpellEntry(c.name,c.rank,c.tradition,level,!!c.focus);
  out.manualOnly=!!spell.manualOnly;
  if(spell.publishedSpellSourceId!==c.sourceId)return fail('source-identity');
  const tradition=(c.focus?'divine':c.tradition) as SpellcasterProfile['tradition'];
  const sc:SpellcasterProfile={name:'Benchmark caster',tradition,castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:30,
   slotsMax:c.focus||!c.rank?{}:{[rank]:1},slotsUsed:{},spells:c.focus?[]:[spell]};
  const caster={...actor('hero','pc',0,0,level),focusPointsCurrent:1,focusPointsMax:1,focusSpells:c.focus?[spell]:[],spellcasters:[sc]};
  const foe={...actor('foe','enemy',c.move==='toward'?3:1,0,level),...(c.policy==='undead'?{traits:['undead'],voidHealing:true}:{})};
  const ally=actor('ally','pc',c.policy==='enemy'?2:0,1,level);
  const excluded=c.policy==='undead'?actor('excluded','enemy',2,0,level):ally;
  const state=c.policy==='undead'?[caster,foe,excluded]:[caster,foe,ally];
  const snapshot=initialCombatantSnapshot(state);
  const encounter={id:'activation-benchmark',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
  const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id} as unknown as StrikeGeometry;
  const option=buildCastOptions(caster).find(o=>o.spell.name===c.name&&o.usable);
  if(!option)return fail('no-usable-acquired-cast');
  const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:c.cost};
  const target=c.buff?.target==='self'?caster:c.buff?.target==='ally'?ally:foe;
  const aim=c.area==='emanation'?undefined:{x:foe.x,y:foe.y};
  const profile=primitiveSpellRow(option.spell,caster,c.cost);
  const id='activation-benchmark:'+c.sourceId;
  const request=c.area?compiledAreaSpellRequest(id,selection,aim,snapshot.state,option.spell,geometry):
   compiledEffectSpellRequest(id,selection,target.id,c.move?{success:5,criticalSuccess:5}:undefined);
  const random={next:()=>c.move?.length?0.95:0.01};
  let result:ReturnType<typeof executeCompiledEffectSpell>|ReturnType<typeof executeDirectSaveSpell>;
  if(request&&previewCompiledEffectSpell(snapshot,request,geometry).allowed){
   out.route='compiled-effect';
   result=executeCompiledEffectSpell(snapshot,request,snapshot.revision,geometry,random);
  }else{
   if(profile?.nativeOnly)return fail('native-only-preflight-rejected');
   const fallback=c.area?areaSaveSpellRequest(id,selection,aim,snapshot.state,option.spell,geometry):directSaveSpellRequest(id,selection,target.id);
   if(!fallback||!canRouteDirectSaveSpell(snapshot,fallback,geometry,option.spell))return fail('no-admitted-native-route');
   out.route=c.area?'area-save':'direct-save';
   result=executeDirectSaveSpell(snapshot,fallback,snapshot.revision,geometry,random);
  }
  if(result.status!=='completed')return fail('transaction:'+result.status);
  const after=result.snapshot.state.find(a=>a.id===target.id),paid=result.snapshot.state.find(a=>a.id===caster.id);
  if(!after||!paid)return fail('missing-participant');
  const conditions=after.conditions.map(a=>({name:a.name,value:a.value,damageType:a.damageType}));
  const mods=c.buff?liveCompiledModifiers(after,c.buff.selector).map(a=>a.value):[];
  out.observed={hpLost:target.currentHp-after.currentHp,x:after.x,conditions,mods,actions:paid.actionsRemaining,focus:paid.focusPointsCurrent,slots:paid.spellcasters?.[0]?.slotsUsed};
  if(paid.actionsRemaining!==3-c.cost)return fail('action-debit');
  if(c.focus?paid.focusPointsCurrent!==0:c.rank>0&&paid.spellcasters?.[0]?.slotsUsed[rank]!==1)return fail('resource-debit');
  if(c.damage!==undefined&&target.currentHp-after.currentHp!==c.damage)return fail('damage-mismatch');
  if(c.condition?.some(([name,value])=>!conditions.some(a=>a.name===name&&(value===undefined||a.value===value))))return fail('condition-mismatch');
  if(c.persistent&&!conditions.some(a=>a.name==='Persistent Damage'&&a.damageType?.toLowerCase()===c.persistent))return fail('persistent-mismatch');
  if(c.move&&after.x!==target.x+(c.move==='toward'?-1:1))return fail('movement-mismatch');
  if(c.buff&&!mods.includes(c.buff.value))return fail('modifier-mismatch');
  if(c.policy&&result.snapshot.state.find(a=>a.id===excluded.id)?.currentHp!==excluded.currentHp)return fail('excluded-target-damaged');
  return {...out,pass:true};
 }catch(e){return fail('exception:'+(e instanceof Error?e.message:String(e)).slice(0,300));}
}
const [, , mode, ...args]=process.argv;
if(mode==='run'){
 const [revision,path]=args;
 if(!revision||!path)throw Error('run REVISION OUTPUT');
 const manifest=JSON.parse(readFileSync('data/pf2e-source/manifest.json','utf8'));
 const results=cases.map(run);
 writeFileSync(path,JSON.stringify({revision,archiveRevision:manifest.revision,scope:'ordinary native casts only; legacy board routes not tested',results},null,2)+'\n');
 console.log(results.map(r=>r.name+': '+(r.pass?'PASS':r.issue)).join('\n'));
}else if(mode==='compare'){
 const [baselinePath,candidatePath,outPath]=args;
 const baseline=JSON.parse(readFileSync(baselinePath,'utf8')),candidate=JSON.parse(readFileSync(candidatePath,'utf8'));
 if(baseline.archiveRevision!==candidate.archiveRevision)throw Error('Different source archives');
 const b=new Map<string,Result>(baseline.results.map((r:Result)=>[r.sourceId,r]));
 const a=new Map<string,Result>(candidate.results.map((r:Result)=>[r.sourceId,r]));
 if(b.size!==cases.length||a.size!==cases.length||cases.some(c=>!b.has(c.sourceId)||!a.has(c.sourceId)))throw Error('Different trial inventories');
 const rows=cases.map(c=>{const before=b.get(c.sourceId)!,after=a.get(c.sourceId)!;return {name:c.name,sourceId:c.sourceId,rank:c.rank,before,after,status:before.pass?(after.pass?'retained':'regression'):after.pass?'new-native-pass':'still-not-proven'};});
 const counts=Object.fromEntries(['retained','regression','new-native-pass','still-not-proven'].map(s=>[s,rows.filter(r=>r.status===s).length]));
 const report={baseline:baseline.revision,candidate:candidate.revision,archiveRevision:baseline.archiveRevision,scope:baseline.scope,counts,rows};
 writeFileSync(outPath,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(counts));
 console.log(rows.map(r=>r.name+': '+r.status+' | '+(r.before.issue??'pass')+' -> '+(r.after.issue??'pass')).join('\n'));
 // A positive native delta with no lost passing cases is necessary but not
 // sufficient: legacy parity, held-out reuse and authoring effort remain separate.
}else throw Error('Expected run or compare');
