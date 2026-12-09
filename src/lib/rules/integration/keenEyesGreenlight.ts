import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import {hasReviewedKeenEyes,keenEyesSeekModifiers} from './keenEyes';
import {getTargetVisibilityState} from '../combat/visibility';
import {getEffectiveSkill,resolveCombatPerceptionCheck} from '../combat/statistics';
import {footprintWidth} from '../combat/gridGeometry';
import {unseenStateFor} from '../combat/conditionState';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from './basicCombatActions';
import {packSeekRequest} from './packAnimalSeek';
import type {GroundGeometry} from './groundMovement';

export function keenEyesGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(!hasReviewedKeenEyes(actor)||ability.type!=='passive'||ability.actions!=='free'||
    !actor.abilities?.some(v=>v.name===ability.name&&v.description===ability.description))return ['Exact Keen Eyes source unavailable'];
 const a={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant;
 const unowned={...a,abilities:a.abilities?.filter(v=>v.name!=='Keen Eyes')};
 const t={id:'keen-eyes-probe',name:'Keen Eyes probe',side:'pc',x:a.x+footprintWidth(a),y:a.y,zFt:0,size:'Small',level:a.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:25,vision:'normal',initiative:1,
  saves:{fortitude:0,reflex:0,will:0},skills:{stealth:0},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const arena={...encounter,gridWidth:14,gridHeight:10,ambientLight:'bright',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map<string,GridTile>();
 const geometry:GroundGeometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const issues=new Set<string>();
 const weapons=a.weapons.filter(w=>!w.isRanged);
 try{
  // Check the exact 30-foot bonus boundary separately from the currently
  // supported self-centered Seek search area.
  for(const state of ['hidden','undetected','concealed','observed'] as const)for(const distance of [0,15,30,35]){
   const mods=keenEyesSeekModifiers(a,distance,state),expected=distance<=30&&(state==='hidden'||state==='undetected');
   if(expected?mods.length!==1||mods[0].value!==2||mods[0].type!=='circumstance':mods.length!==0)issues.add('Keen Eyes Seek modifier boundary differs');
   if(keenEyesSeekModifiers(unowned,distance,state).length)issues.add('Keen Eyes bonus leaked to unowned actor');
  }
  if(!weapons.length)issues.add('No native melee weapon to verify targeting');
  for(const [condition,dc,normal] of [['Concealed',3,5],['Hidden',9,11]] as const){
   const target={...t,conditions:[{name:condition,...(condition==='Hidden'?{vsId:a.id}:{})}]};
   const vis=(observer:Combatant)=>getTargetVisibilityState(observer,target,arena,tileMap,[],[]);
   if(vis(a).flatCheckDC!==dc||vis(unowned).flatCheckDC!==normal)issues.add('Keen Eyes targeting DC differs: '+condition);
   for(const w of weapons)for(const [natural,passes] of [[dc-1,false],[dc,true]] as const){
    const rolls=[(natural-0.5)/20];
    const start=initialCombatantSnapshot([a,{...target,ac:Math.max(1,w.attackBonus+10)}]);
    const result=dispatchCombatAction(start,strikeRequest('keen-flat-'+condition+'-'+natural,a.id,t.id,w.id),0,geometry,{next:()=>rolls.shift()??0.999999});
    if(result.route.route!=='resolver'||result.route.result.status!=='completed'){issues.add('Targeting Strike not native: '+w.name);continue;}
    const events=result.snapshot.receipts.at(-1)?.events??[],after=result.snapshot.state.find(c=>c.id===t.id)!;
    const attack=events.find(e=>e.type==='check.after'&&e.data.kind==='attack');
    const flat=events.find(e=>e.type==='check.after'&&e.data.kind==='flat');
    if(passes? !attack||after.currentHp>=t.currentHp : !!attack||after.currentHp!==t.currentHp||flat?.data.dc!==dc||flat.data.success!==false)issues.add('Keen Eyes flat check boundary differs: '+condition);
    if(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining!==2)issues.add('Targeting Strike did not spend action');
   }
  }
  // Isolate the +2 circumstance bonus on a real secret Seek transaction:
  // natural 11 + baseline + 2 equals the target Stealth DC.
  const context={againstActorId:t.id,hearingBased:false,visionOnlyPrecise:true};
  const base=resolveCombatPerceptionCheck(a,context).total;
  for(const condition of ['Hidden','Undetected'] as const){
   const target={...t,skills:{...t.skills,stealth:base+3},conditions:[{name:condition,vsId:a.id},{name:'Hidden' as const,vsId:'other-observer'}]};
   const peer={...t,id:'other-observer',side:'enemy' as const,x:8,y:8};
   if(10+getEffectiveSkill(target,'stealth')!==base+13){issues.add('Seek fixture does not isolate +2 bonus');continue;}
   const start=initialCombatantSnapshot([a,target,peer]);
   const result=dispatchCombatAction(start,packSeekRequest('keen-seek-'+condition,a.id),0,geometry,{next:()=>0.5});
   if(result.route.route!=='resolver'||result.route.result.status!=='completed'){issues.add('Keen Eyes Seek not native');continue;}
   const after=result.snapshot.state.find(c=>c.id===t.id)!,receipt=result.snapshot.receipts.at(-1);
   const check=receipt?.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===t.id);
   if(check?.data.degree!=='success'||check.data.secret!==true||unseenStateFor(after,a)!==(condition==='Hidden'?null:'hidden')||unseenStateFor(after,peer)!=='hidden'||result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining!==2)issues.add('Keen Eyes Seek bonus or observer-specific settlement differs');
  }
 }catch(e){issues.add('Keen Eyes probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return [...issues];
}
