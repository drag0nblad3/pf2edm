// Headless execution of the hand-written skill action programs. What each feat
// changes is read again here from the published text, never from the program.
// Everything else has to come out exactly as the ordinary action does.
import {demoralizeRequest,feintRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {checkProgramRequest,ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {checkProgram} from '../src/lib/rules/imports/checkPrograms';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

export function publishedCheckProgram(doc:SourceDoc){
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\]/g,'$1').replace(/\[\[\/act (\w+)[^\]]*\]\]/g,(_,w:string)=>w[0].toUpperCase()+w.slice(1)).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 return {action:/[Aa]ttempt to (Disarm|Feint|Demoralize)/.exec(text)?.[1].toLowerCase(),cost:doc.system.actions.value as number,traits:doc.system.traits.value as string[],ancestry:doc.system.category==='ancestry',
  reach:Number(/within (\d+) feet/.exec(text)?.[1]??0),handless:/ignoring the requirement that you must have at least one hand free/.test(text),will:/against its Will DC instead of its Perception DC/.test(text),
  religion:/using your Religion modifier instead of your Intimidation modifier if it's higher/.test(text),loses:/loses the emotion and mental traits/.test(text),undead:/an undead target/.test(text)};
}
export function checkSkillProgram(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const id=entry.sourceId,want=publishedCheckProgram(doc),failures:string[]=[],none={disrupted:0,gaps:[] as string[]};
 if(!checkProgram(id)||!want.action)return {trials:0,accepted:0,...none,gaps:['no live action plays these mechanics'],failures:[]};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:24,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 const cap=(x:string)=>x[0].toUpperCase()+x.slice(1),ancestry=want.ancestry?want.traits.find(t=>!['auditory','concentrate','emotion','mental'].includes(t))!:undefined;
 const feat={id,publishedFeatSourceId:id,name:doc.name,level:doc.system.level.value,actions:want.cost,category:ancestry?'Ancestry':'Archetype',slot:'x',summary:'',ruleStatus:'automated'};
 const blade=weapon({id:'arm',name:'Longsword',group:'sword',weaponCategory:'martial',damageType:'slashing',damageDie:8});
 const skills={athletics:14,deception:14,intimidation:12,religion:17},ranks={athletics:4,deception:4,intimidation:4,religion:4};
 const hero=(over:Partial<Combatant>={})=>person({id:'hero',side:'pc',size:'Medium',level:8,x:4,y:4,heroPoints:0,languages:['Common'],skills,skillRanks:ranks,weapons:[blade],heldWeaponHands:{arm:1},freeHands:1,feats:[feat] as unknown as Combatant['feats'],
  ...(ancestry?{playerAncestry:cap(ancestry),playerHeritage:'Any '+cap(ancestry),sourceCharacterId:'hero'}:{}),...over} as Partial<Combatant>);
 // Will and Perception differ, so the defense the check met is plain.
 const foe=(over:Partial<Combatant>={})=>person({id:'foe',side:'enemy',size:'Medium',x:5,y:4,languages:['Common'],traits:[want.undead?'undead':'humanoid'],perception:20,saves:{fortitude:14,reflex:15,will:16},weapons:[blade],heldWeaponHands:{arm:1},...over} as Partial<Combatant>);
 let ran=0,accepted=0;
 const play=(a:Combatant,t:Combatant,natural=10,plain=false,owner='hero')=>{
  const rid='check-'+ran++,g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner,nowSeconds:100,defensiveWindows:false,outcomeWindows:false}} as GroundGeometry;
  const request=want.action==='disarm'?plain?ordinaryAthleticsRequest(rid,'hero','foe','disarm'):checkProgramRequest(rid,'hero','foe',id):(want.action==='feint'?feintRequest:demoralizeRequest)(rid,'hero','foe',plain?undefined:{style:id});
  const run=dispatchCombatAction(initialCombatantSnapshot([a,t]),request,0,g,{next:()=>(natural-.5)/20}),after=run.snapshot.state;
  return {done:run.route.route==='resolver'&&run.route.result.status==='completed',hero:after.find(c=>c.id==='hero')!,foe:after.find(c=>c.id==='foe')!,check:run.snapshot.receipts.at(-1)?.events.find(e=>e.data.total!==undefined&&e.data.degree!==undefined)?.data};
 };
 const usual=want.action==='demoralize'?30:5,far=want.reach||usual,empty={heldWeaponHands:{arm:2},freeHands:0};
 const cases:[string,boolean,()=>{done:boolean}][]=[
  ['with the feat',true,()=>play(hero(),foe())],['without the feat',false,()=>play(hero({feats:[]}),foe())],
  ['on another turn',false,()=>play(hero(),foe(),10,false,'foe')],['without the actions',false,()=>play(hero({actionsRemaining:want.cost-1}),foe())],
  ['at '+far+' feet',true,()=>play(hero(),foe({x:4+far/5}))],['past '+far+' feet',false,()=>play(hero(),foe({x:5+far/5}))],
  ...(want.action==='disarm'?[['with no hand free',want.handless,()=>play(hero(empty),foe())]] as [string,boolean,()=>{done:boolean}][]:[]),
  ...(want.traits.includes('auditory')?[['on a deafened creature',false,()=>play(hero(),foe({conditions:[{name:'Deafened'}]}))]] as [string,boolean,()=>{done:boolean}][]:[]),
  ...(want.action==='demoralize'?[['on a mindless creature',want.loses,()=>play(hero(),foe({immunities:['mental']}))],['on a living creature',!want.undead,()=>play(hero(),foe({traits:['humanoid']}))]] as [string,boolean,()=>{done:boolean}][]:[]),
 ];
 for(const [when,must,run] of cases)if(run().done!==must)failures.push(id+': was '+(must?'refused ':'allowed ')+when);
 const {athletics,deception,intimidation,religion}=skills,modifier=want.action==='disarm'?athletics:want.action==='feint'?deception:want.religion?religion:intimidation,dc=10+(want.action==='disarm'?15:want.action==='demoralize'||want.will?16:20);
 const seen=new Set<string>(),left=(c:Combatant)=>JSON.stringify(c.conditions.map(({name,value,durationRounds,expiresAt})=>[name,value,durationRounds,expiresAt]));
 for(let natural=1;natural<=20;natural++){
  const own=play(hero(),foe(),natural);
  if(!own.done||!own.check){failures.push(id+' #'+natural+': did not finish');continue;}
  const {total,degree}=own.check,steps=['criticalFailure','failure','success','criticalSuccess'],by=natural+modifier-dc;
  const fair=steps[Math.min(3,Math.max(0,(by>=10?3:by>=0?2:by>-10?1:0)+(natural===20?1:natural===1?-1:0)))];
  if(total!==natural+modifier||own.check.dc!==dc||degree!==fair){failures.push(id+' #'+natural+': '+total+' against '+own.check.dc+' was a '+degree+', by the text '+(natural+modifier)+' against '+dc+', a '+fair);continue;}
  // The ordinary action, brought to the same degree, leaves the same things behind.
  const twin=Array.from({length:20},(_,i)=>play(hero(),foe({traits:['humanoid']}),i+1,true)).find(r=>r.done&&r.check?.degree===degree);
  if(!twin){failures.push(id+': the ordinary action never came to a '+degree);continue;}
  if(left(own.foe)!==left(twin.foe)||left(own.hero)!==left(twin.hero)||own.hero.attacksThisTurn!==twin.hero.attacksThisTurn||own.hero.actionsRemaining!==3-want.cost)failures.push(id+' #'+natural+': left something else than the ordinary action on a '+degree);
  seen.add(String(degree));accepted++;
 }
 return {trials:ran,accepted,...none,gaps:failures.length||seen.size===4?[]:['not every degree was exercised'],failures};
}
