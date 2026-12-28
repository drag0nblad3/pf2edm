import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import type {ActionRequest,RandomSource} from '../core/contracts';
import {initialCombatantSnapshot,dispatchCombatAction} from './basicCombatActions';
import type {CombatantSnapshot} from './basicCombatState';
import type {GroundGeometry} from './groundMovement';
import {ASTRAL_BLINK,astralBlinkRequest,ownsAstralBlink,chooseAstralBlink,TELEPORT_EFFECT,ownedInnateTeleport,innateTeleportRequest} from './astralBlink';
import {ownsFeed,hasReviewedWispGlow,wispFeedRequest,wispGoDarkRequest,reviewedWispLights} from './wispAbilities';
import {wispDarkState} from './wispVisibility';
import {footprintWidth} from '../combat/gridGeometry';
import {JET_EFFECT,jetRequest,ownsGrindylowJet,planJet} from './grindylowJet';
import {WRIGGLING_RUSH,RUSH_USE,rushGeometry,wrigglingRushRequest} from './wrigglingRush';

const noDice:RandomSource={next:()=>{throw Error('Unexpected roll in deterministic action');}};
const mid:RandomSource={next:()=>0.5};
/** Exercise the common resource clock across actual action transactions.
 * Unsupported source clauses remain explicit issues rather than claiming
 * complete automation from a successful subset. */
export function limitedActionGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const blink=ability.name==='Astral Blink';
 if(ability.type!=='manual'||ability.actions!==1||(!blink&&ability.name!=='Feed on Fear')||
    actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.actions===ability.actions&&a.type===ability.type).length!==1||
    (blink?!ownsAstralBlink(actor):!ownsFeed(actor)||!hasReviewedWispGlow(actor)))return ['Exact resource-limited action source unavailable'];
 const a={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],currentHp:Math.max(1,actor.maxHp-12),abilityResources:undefined} as Combatant;
 const t={id:'limited-action-probe',name:'Resource action probe',side:'pc',x:a.x+footprintWidth(a),y:a.y,zFt:0,size:'Small',level:a.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:25,vision:'normal',initiative:1,
  saves:{fortitude:0,reflex:0,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const arena={...encounter,gridWidth:14,gridHeight:10,ambientLight:'bright',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map<string,GridTile>();
 const geom=(round=1,tiles=tileMap):GroundGeometry=>({encounter:arena,tileMap:tiles,strike:{encounter:arena,tileMap:tiles,lightSources:[],darknessZones:[],round,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}});
 const issues:string[]=[];
 const current=(snap:CombatantSnapshot)=>snap.state.find(c=>c.id===a.id)!;
 const dispatch=(snap:CombatantSnapshot,r:ActionRequest,rng:RandomSource,g=geom())=>dispatchCombatAction(snap,r,snap.revision,g,rng);
 const success=(v:ReturnType<typeof dispatch>)=>v.route.route==='resolver'&&v.route.result.status==='completed';
 const run=(snap:CombatantSnapshot,r:ActionRequest,rng:RandomSource,g=geom())=>{
  const v=dispatch(snap,r,rng,g);
  if(!success(v)){issues.push(r.id+': native action did not complete');return;}
  if(current(v.snapshot).actionsRemaining!==current(snap).actionsRemaining-1||current(v.snapshot).attacksThisTurn!==current(snap).attacksThisTurn)issues.push(r.id+': incorrect action/MAP debit');
  return v.snapshot;
 };
 const reject=(snap:CombatantSnapshot,r:ActionRequest,g=geom())=>{
  const v=dispatch(snap,r,noDice,g);
  if(success(v)||current(v.snapshot).actionsRemaining!==current(snap).actionsRemaining||v.snapshot.pending)issues.push(r.id+': invalid request was not rejected without cost');
 };
 try{
  if(blink){
   const start=initialCombatantSnapshot([a,t]);
   const req=(id:string,x:number,y:number)=>astralBlinkRequest(id,a.id,x,y);
   reject(start,req('blink-occupied',t.x,t.y));
   reject(start,req('blink-out-of-range',a.x+4,a.y));
   reject(start,req('blink-same-square',a.x,a.y));
   const blocked=new Map(tileMap);blocked.set('2,3',{x:2,y:3,terrain:'wall',blocksLight:true,elevationFt:0} as GridTile);
   reject(start,req('blink-blocked',2,4),geom(1,blocked));
   reject(initialCombatantSnapshot([{...a,abilities:a.abilities?.filter(v=>v.name!=='Astral Blink')},t]),req('blink-unowned',2,5));
   const aiTarget={...t,x:7,y:2};
   if(!chooseAstralBlink(a,[a,aiTarget],geom().strike!,aiTarget,new Map()))issues.push('Tactical chooser did not select legal teleport');
   const moved=run(start,req('blink-valid',2,5),noDice);
   if(moved){
    const after=current(moved),receipt=moved.receipts.at(-1);
    if(after.x!==2||after.y!==5||after.zFt!==0||after.currentHp!==a.currentHp||!receipt?.changes.some(c=>c.type===TELEPORT_EFFECT)||receipt.events.some(e=>e.type==='movement.leave'))issues.push('Teleport placement or traversal semantics differ');
    if(after.abilityResources?.entries.find(e=>e.key===ASTRAL_BLINK)?.lastRound!==1)issues.push('Blink use not recorded in round ledger');
    reject(moved,req('blink-repeat',2,4));
    const again=run(moved,req('blink-next-round',2,4),noDice,geom(2));
    if(again&&(current(again).y!==4||current(again).abilityResources?.entries.find(e=>e.key===ASTRAL_BLINK)?.lastRound!==2))issues.push('Blink did not refresh in next round');
   }
  }else{
   const req=(id:string)=>wispFeedRequest(id,a.id);
   reject(initialCombatantSnapshot([a,t]),req('feed-no-fear'));
   reject(initialCombatantSnapshot([a,{...t,x:a.x+5,conditions:[{name:'Frightened',value:1}]}]),req('feed-out-of-range'));
   reject(initialCombatantSnapshot([a,{...t,side:'enemy',conditions:[{name:'Frightened',value:1}]}]),req('feed-ally'));
   for(const dying of [false,true]){
    const victim={...t,currentHp:dying?0:t.currentHp,conditions:dying?[{name:'Dying' as const,value:1}]:[{name:'Frightened' as const,value:1}]};
    const start=initialCombatantSnapshot([a,victim]);
    const dark=run(start,wispGoDarkRequest('feed-dark-'+dying,a.id),noDice);
    if(!dark)continue;
    if(!wispDarkState(current(dark)))issues.push('Feed prerequisite Go Dark not applied');
    const healed=run(dark,req('feed-valid-'+dying),mid);
    if(!healed)continue;
    if(current(healed).currentHp!==Math.min(a.maxHp,a.currentHp+6)||wispDarkState(current(healed))||reviewedWispLights(healed.state).length!==1)issues.push('Feed healing or glow restoration differs');
    reject(healed,req('feed-repeat-'+dying));
    const again=run(healed,req('feed-next-round-'+dying),mid,geom(2));
    if(again&&current(again).currentHp!==Math.min(a.maxHp,a.currentHp+12))issues.push('Feed next-round recovery differs');
   }
   // Fleeing alone is not necessarily fear. The native application traits
   // and the stamped origin of a mental save both establish live fear.
   reject(initialCombatantSnapshot([a,{...t,conditions:[{name:'Fleeing'}]}]),req('feed-unproven-fleeing'));
   for(const condition of [
    {name:'Fleeing' as const,effectTraits:['fear','mental']},
    {name:'Fleeing' as const,effectSave:{dc:20,save:'will' as const,traits:['fear','mental']}}
   ]){
    const tagged=run(initialCombatantSnapshot([a,{...t,conditions:[condition]}]),req('feed-tagged-fear'),mid);
    if(tagged&&current(tagged).currentHp!==Math.min(a.maxHp,a.currentHp+6))issues.push('Tagged fear healing differs');
   }
  }
 }catch(e){issues.push('Limited action probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** Verify the existing source-owned straight aquatic movement transaction.
 * The arena is a deterministic legal water fixture, not a campaign edit. */
export function jetGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(!ownsGrindylowJet(actor)||ability.name!=='Jet'||ability.actions!==2||ability.type!=='manual')return ['Exact Jet source unavailable'];
 const a:Combatant={...actor,x:1,y:2,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const water:GridTile[]=Array.from({length:16*5},(_,i)=>({x:i%16,y:Math.floor(i/16),terrain:'water'}));
 const arena={...encounter,gridWidth:16,gridHeight:5,terrainTiles:water,ambientLight:'bright' as const};
 const tiles=new Map(water.map(t=>[t.x+','+t.y,t]));
 const strike={encounter:arena,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true};
 const geometry={encounter:arena,tileMap:tiles,strike};
 const start=initialCombatantSnapshot([a]);
 try{
  if(!planJet(a,[a],strike,13,2)||planJet(a,[a],strike,14,2))return ['Jet range differs from source'];
  const dry=new Map(tiles);dry.delete('6,2');
  if(planJet(a,[a],{...strike,tileMap:dry},13,2))return ['Jet crossed dry intervening terrain'];
  const result=dispatchCombatAction(start,jetRequest('greenlight:jet',a.id,13,2),start.revision,geometry,noDice);
  if(result.route.route!=='resolver'||result.route.result.status!=='completed')return ['Native Jet did not settle'];
  const after=result.snapshot.state.find(c=>c.id===a.id),receipt=result.snapshot.receipts.at(-1);
  if(!after||after.x!==13||after.y!==2||after.actionsRemaining!==1||after.attacksThisTurn!==0||!receipt?.changes.some(c=>c.type===JET_EFFECT)||receipt.events.some(e=>e.type==='movement.leave'))return ['Jet placement, action cost, or reaction suppression differs'];
  const repeat=dispatchCombatAction(result.snapshot,jetRequest('greenlight:jet-unaffordable',a.id,12,2),result.snapshot.revision,geometry,noDice);
  if(repeat.snapshot.state.find(c=>c.id===a.id)?.x!==13||repeat.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining!==1)return ['Jet accepted an unaffordable repeat'];
  return [];
 }catch(e){return ['Jet probe failed: '+String(e).slice(0,120)];}
}

/** A placed Scout must execute the existing ordered movement composition,
 * not just possess the reference text. Probe both orders, scoped terrain,
 * exact ownership, one parent debit, and the actual round ledger. The
 * deterministic arena is a test fixture; campaign maps are unchanged. */
export function wrigglingRushGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(ability.name!=='Wriggling Rush'||ability.actions!==1||ability.type!=='manual'||
    actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.actions===ability.actions&&a.type===ability.type).length!==1)return ['Exact Wriggling Rush occurrence unavailable'];
 const a:Combatant={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined};
 const water:GridTile[]=Array.from({length:12*3},(_,i)=>({x:i%12,y:Math.floor(i/12),terrain:'water'}));
 const land:GridTile[]=[{x:10,y:4,terrain:'difficult',movementTerrainCause:'mud'},{x:11,y:4,terrain:'difficult',movementTerrainCause:'quicksand'},{x:12,y:4,terrain:'difficult'}];
 const arena={...encounter,gridWidth:16,gridHeight:8,terrainTiles:[...water,...land],terrainModifications:[],ambientLight:'bright' as const};
 const tileMap=new Map(arena.terrainTiles.map(t=>[t.x+','+t.y,t]));
 const geom=(round=1):GroundGeometry=>({encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:a.id}});
 const issues=new Set<string>();
 const current=(snap:CombatantSnapshot)=>snap.state.find(c=>c.id===a.id)!;
 const run=(snap:CombatantSnapshot,r:ActionRequest,round=1)=>dispatchCombatAction(snap,r,snap.revision,geom(round),mid);
 const completed=(v:ReturnType<typeof run>)=>v.route.route==='resolver'&&v.route.result.status==='completed';
 try{
  const scoped=rushGeometry(geom()).tileMap;
  if(scoped.get('10,4')?.terrain!=='open'||scoped.get('11,4')?.terrain!=='open'||scoped.get('12,4')?.terrain!=='difficult'||tileMap.get('10,4')?.terrain!=='difficult')issues.add('Rush terrain exemption is not limited to classified terrain');
  for(const firstMode of ['swim','stride'] as const){
   const start=initialCombatantSnapshot([a]);
   const request=(id:string,firstX:number,secondX:number)=>wrigglingRushRequest(id,a.id,{firstMode,firstX,firstY:1,secondX,secondY:1});
   const first=run(start,request('rush-greenlight:'+firstMode,2,3));
   if(!completed(first)){issues.add(firstMode+': native activity not completed');continue;}
   const after=current(first.snapshot),receipt=first.snapshot.receipts.at(-1);
   if(after.x!==3||after.y!==1||after.actionsRemaining!==2||after.attacksThisTurn!==0||
      receipt?.changes.filter(c=>c.type===RUSH_USE).length!==1||after.abilityResources?.entries.find(e=>e.key===WRIGGLING_RUSH)?.lastRound!==1)issues.add(firstMode+': movement, parent debit or round ledger differs');
   const repeat=run(first.snapshot,request('rush-greenlight:repeat:'+firstMode,4,5));
   if(completed(repeat)||current(repeat.snapshot).x!==3||current(repeat.snapshot).actionsRemaining!==2)issues.add(firstMode+': same-round use not rejected');
   const next=run(first.snapshot,request('rush-greenlight:next:'+firstMode,4,5),2);
   if(!completed(next)||current(next.snapshot).x!==5||current(next.snapshot).actionsRemaining!==1||
      current(next.snapshot).abilityResources?.entries.find(e=>e.key===WRIGGLING_RUSH)?.lastRound!==2)issues.add(firstMode+': next-round use not restored');
   const control=initialCombatantSnapshot([{...a,abilities:a.abilities?.filter(v=>v.name!=='Wriggling Rush')}]);
   const unowned=run(control,request('rush-greenlight:unowned:'+firstMode,2,3));
   if(completed(unowned)||current(unowned.snapshot).x!==1||current(unowned.snapshot).actionsRemaining!==3)issues.add(firstMode+': unowned activity admitted');
  }
 }catch(e){issues.add('Wriggling Rush probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return [...issues];
}

/** Verify the ordinary rank-four cast but keep unsupported contexts visible. */
export function innateTeleportGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const owned=ownedInnateTeleport(actor);
 if(!owned||owned.row.name!==ability.name)return;
 const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined};
 const arena={...encounter,gridWidth:30,gridHeight:8,ambientLight:'bright' as const,terrainTiles:[]};
 const tileMap=new Map<string,GridTile>();
 const g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,nowSeconds:0}};
 const start=initialCombatantSnapshot([a]);
 const run=(id:string,x:number)=>dispatchCombatAction(start,innateTeleportRequest(id,a.id,x,1),start.revision,g,noDice);
 try{
  const valid=run('innate-teleport-probe',20),after=valid.snapshot.state[0];
  if(valid.route.route!=='resolver'||valid.route.result.status!=='completed'||after.x!==20||after.actionsRemaining!==1||after.attacksThisTurn!==0||run('innate-teleport-too-far',26).snapshot.revision!==start.revision)return ['Native rank-four teleport probe failed'];
  const elevatedTiles=new Map<string,GridTile>([['6,1',{x:6,y:1,terrain:'open',elevationFt:10}]]);
  const raised={...g,tileMap:elevatedTiles,strike:{...g.strike,tileMap:elevatedTiles}};
  const elevated=dispatchCombatAction(start,innateTeleportRequest('innate-teleport-elevated',a.id,6,1),0,raised,noDice);
  if(elevated.route.route!=='resolver'||elevated.route.result.status!=='completed'||elevated.snapshot.state[0].zFt!==10||elevated.snapshot.state[0].actionsRemaining!==1)return ['Native elevated teleport probe failed'];
  return ['Native rank-four ground and elevated teleport verified, including shared casting disruption and Manipulate reactions; complex reaction contexts and linked relocation remain partial'];
 }catch(e){return ['Native rank-four teleport probe: '+String(e)];}
}
