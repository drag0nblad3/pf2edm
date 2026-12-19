import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import {initialCombatantSnapshot} from './basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from './atomicSpellEffect';
import {planCastExecution} from './spellCastResources';
import {resolveSpellEntry} from '../../compendium/spellRules';
import {buildCastOptions} from '../spellcasting/castOptions';

const REACTION='reaction:reactive-strike';
/** Casting a Manipulate spell next to the reactor opens the shared Reactive
 * Strike window after payment: declined, the spell resolves; taken on a
 * critical hit, the cast is disrupted; with the reaction spent, nothing is
 * offered. Primitive spells are player casts, so the reactor faces a synthetic
 * player caster (a player reactor is placed on the opposing side). */
export function castTriggerIssues(reactorIn:Combatant,encounter:CombatEncounterData):string[]{
 try{
  const lance=resolveSpellEntry('Divine Lance',0,'divine',1) as SpellEntry;
  const caster={id:'cast-reaction-probe',name:'Probe caster',side:'pc',x:0,y:0,zFt:0,level:reactorIn.level,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1,
   saves:{fortitude:reactorIn.level+6,reflex:reactorIn.level+6,will:reactorIn.level+6},abilityMods:{str:0,dex:0,con:0,int:0,wis:3,cha:0},spellcasters:[{name:'Probe cleric',tradition:'divine',castingType:'spontaneous',ability:'wis',attackBonus:7,spellDC:17,slotsMax:{},slotsUsed:{},spells:[lance]}]} as unknown as Combatant;
  const reactor={...reactorIn,side:'enemy',x:1,y:0,zFt:0,conditions:[],heroPoints:0,currentHp:999,maxHp:999,attacksThisTurn:2,actionsRemaining:0} as Combatant;
  const option=buildCastOptions(caster).find(o=>o.usable&&(o.spell as SpellEntry).name==='Divine Lance');
  if(!option)throw Error('Probe cast unavailable');
  const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??0,actionCost:2 as const};
  const plan=planCastExecution(caster,selection);
  if(!plan.ok)throw Error('Probe cast plan unavailable');
  const g={encounter:{...encounter,ambientLight:'bright'},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true} as unknown as Parameters<typeof executeCompiledEffectSpell>[3];
  const rng={next:()=>0.999999};
  const run=(accept:boolean,available:boolean)=>{
   const request=compiledEffectSpellRequest('cast-reaction-probe',selection,reactor.id);
   let next=executeCompiledEffectSpell(initialCombatantSnapshot([caster,{...reactor,reactionAvailable:available}]),request,0,g,rng,plan.spell);
   let offered=false;
   for(let i=0;next.snapshot.pending&&i<20;i++){
    const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId===REACTION);
    if(choice)offered=true;
    next=resumeCompiledEffectSpell(next.snapshot,{id:request.id+':decision:'+i,transactionId:request.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},next.snapshot.revision,g,rng);
   }
   if(!['completed','disrupted'].includes(next.status)||next.snapshot.pending)throw Error('Native cast did not settle');
   const c=next.snapshot.state.find(a=>a.id===caster.id)!,r=next.snapshot.state.find(a=>a.id===reactor.id)!;
   return {offered,status:next.status,hurt:c.currentHp<caster.currentHp,hit:r.currentHp<reactor.currentHp,available:r.reactionAvailable};
  };
  const issues:string[]=[];
  const declined=run(false,true),accepted=run(true,true),spent=run(true,false);
  if(!declined.offered||declined.status!=='completed'||declined.hurt||!declined.hit||!declined.available)issues.push('probe:reactive-strike-cast-decline');
  if(!accepted.offered||accepted.status!=='disrupted'||!accepted.hurt||accepted.hit||accepted.available)issues.push('probe:reactive-strike-cast-critical-disruption');
  if(spent.offered||spent.status!=='completed'||spent.hurt)issues.push('probe:reactive-strike-cast-spent');
  return issues;
 }catch(e){return ['probe:reactive-strike-cast:'+(e instanceof Error?e.message:String(e))];}
}
