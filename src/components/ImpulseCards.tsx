import {useState} from 'react';
import {blastDamageTypes,blastElements,knownKineticElements,type BlastElement} from '../lib/playerRules';
import {EXTRACT_ELEMENT,ownsExtractElement} from '../lib/rules/integration/kineticistExtractElement';
import {availableBlastJunction,metalJunctionTypes,ownsCriticalBlastJunction,setJunctionSuppression,suppressibleJunctionChoices,AIR_JUNCTION_FIRST,AIR_JUNCTION_MOVE,WATER_JUNCTION_MOVE,airImpulsePledged,movementJunctionTargets,type MetalJunctionType} from '../lib/rules/integration/kineticistJunctions';
import {airJunctionDestinations} from '../lib/rules/integration/kineticistMovementJunctions';
import {l4ActionTargets,l4ActionIssue,l4ClassFeatRequest} from '../lib/rules/integration/l4ClassFeatActions';
import {L4_CLASS_FEAT_ACTION_SPECS} from '../lib/rules/integration/l4ClassFeatActionSpecs';
import {validCriticalBlastChoice,type BlastActionChoice,type CriticalBlastChoice} from '../lib/rules/integration/nativeElementalBlast';
import {flyingBoomerang,saveImpulseKinds} from '../lib/rules/integration/kineticistSaveImpulses';
import {BOOMERANG_RETURN} from '../lib/rules/integration/temporaryBattlefieldTerrain';
import {canMoveBeforeAirImpulse} from '../lib/rules/integration/impulseActions';
import {isFreshProduceFeat} from '../lib/rules/integration/nativeFreshProduce';
import {isOceansBalmFeat} from '../lib/rules/integration/nativeOceansBalm';
import {isTimberSentinelFeat} from '../lib/rules/integration/nativeTimberSentinel';
import {promptedReactionNote} from '../lib/rules/integration/promptedReactions';
import {infusionShapes,type WeaponInfusion} from '../lib/rules/integration/weaponInfusion';
import type {ImportedFeat} from '../types/pf2e';
import {PinButton} from './CombatActionFilter';
import {buildFeatInspect} from './InspectOverlay';
import {SupportDot} from './SupportMark';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {WeaponInfusionControls} from './WeaponInfusionControls';

/** The game resolves these; any other impulse spends its actions and leaves the ruling to the table. */
const playedByEngine=(feat:ImportedFeat)=>isTimberSentinelFeat(feat)||isFreshProduceFeat(feat)||isOceansBalmFeat(feat)||saveImpulseKinds(feat).length>0||L4_CLASS_FEAT_ACTION_SPECS.some(s=>(s.feat??s.id)===feat.publishedFeatSourceId);
const card='px-2 py-1.5 rounded-lg bg-[#11141B] border border-white/10 text-xs';
const castButton=(picked:boolean)=>'px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 cursor-pointer '+(picked?'bg-[#F5C563] text-[#11141B]':'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]');
const pickBox='min-h-[34px] max-w-full rounded bg-[#1A1F2B] border border-white/15 px-1 text-[11px] text-[#F3F4F6]';
const title=(s:string)=>s[0].toUpperCase()+s.slice(1);
type Mode='melee'|'ranged';
type AirMove='step-before'|'step-after'|'stride-before'|'stride-after';
/** What the player last set on their Elemental Blast; anything no longer legal falls back. */
interface BlastSetup {element?:BlastElement;type?:string;mode?:Mode;infusion?:WeaponInfusion;metal?:MetalJunctionType;move?:AirMove|'water';critical?:CriticalBlastChoice}

const impulsesBusy=(context:TacticalBoardViewContext)=>context.checkpointBlocked||!!context.pendingReaction||!!context.pendingHeroReroll||!!context.resolverPending||!!context.pendingSpellCast||context.activeCombatant?.id!==context.turnOwner?.id;

/** Impulses in the Spells tab: set on a card, then aimed and confirmed on the map, as a spell is.
 * Only the controls are shared. The rules never treat an impulse as a spell. */
export function ImpulseCards({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,impulses,visibleImpulses,canPay,longPressProps,pinnedSet,togglePin,startAreaAim,handleClassFeat,spendActions,setCombatants,setBoardChoice,boardStrikeGeometry,storedCombatants,encounter,round}=context;
 const [setups,setSetups]=useState<Record<string,BlastSetup>>({});
 if(!a)return null;
 const kineticist=a.className?.toLowerCase()==='kineticist';
 if(!kineticist&&!impulses.length)return null;
 const busy=impulsesBusy(context);
 const aiming=context.mapFocus==='ability'?context.areaAim?.label:undefined,strike=boardStrikeGeometry().strike,aura=!!a.kineticAuraActive;

 const blastCard=(feat:ImportedFeat)=>{
  const elements=knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]),setup=setups[a.id]??{};
  const set=(patch:Partial<BlastSetup>)=>setSetups(prev=>({...prev,[a.id]:{...prev[a.id],...patch}}));
  if(!elements.length)return <p className="text-[10px] text-[#E5B85C]">Choose your kinetic elements in the character build before using Elemental Blast.</p>;
  const element=elements.find(e=>e===setup.element)??elements[0],types=blastDamageTypes(a,element),type=types.find(t=>t===setup.type)??types[0],mode=setup.mode??'ranged';
  const infusion=setup.infusion?.shape&&!Object.hasOwn(infusionShapes[mode],setup.infusion.shape)?setup.infusion.damageType?{damageType:setup.infusion.damageType}:undefined:setup.infusion;
  const clock={encounterId:encounter.id,round};
  const metals=metalJunctionTypes.filter(m=>availableBlastJunction(a,element,type,2,clock,m)==='metal'),metal=metals.find(m=>m===setup.metal);
  const moves=element==='air'||element==='water'?availableBlastJunction(a,element,type,2,clock,undefined,element)===element:false;
  const move=moves&&(element==='water')===(setup.move==='water')?setup.move:undefined;
  // A junction that moves someone already uses the longer push, so only the shorter one can be chosen beside it.
  const criticals:readonly (readonly [CriticalBlastChoice,string])[]=!ownsCriticalBlastJunction(a,element)?[]:[['skip','No critical junction'],...(element==='air'?[['push-5','Critical: push 5 ft']] as const:element==='earth'?([5,10,15] as const).map(ft=>[`descend-${ft}`,'Critical: descend '+ft+' ft'] as const):[])];
  const critical=criticals.find(([key])=>key===setup.critical&&validCriticalBlastChoice(element,key))?.[0];
  const use=(cost:1|2)=>{
   const blast:BlastActionChoice={element,damageType:type,mode,cost,channel:!aura,...(infusion?{infusion}:{}),...(cost===2&&metal?{metalType:metal}:{}),...(critical?{criticalJunction:critical}:{})};
   if(cost===1||!move){startAreaAim({kind:'elemental-blast',blast});return;}
   if(move==='water'){startAreaAim({kind:'elemental-blast',blast,after:'water'});return;}
   const [kind,timing]=move.split('-') as ['step'|'stride','before'|'after'];
   if(timing==='after'){startAreaAim({kind:'elemental-blast',blast,after:kind});return;}
   if(!strike)return;
   // Moving first changes who is in reach, so its square comes before the target.
   const squares=airJunctionDestinations(storedCombatants,a,kind,'before',strike),group=kind==='step'?'Step':'Stride';
   setBoardChoice({title:'Air junction: before the blast',...(squares.length?{}:{text:'There is no open square to move to.'}),
    options:[...squares.map(p=>({label:'Square '+(p.x+1)+', '+(p.y+1),square:{x:p.x,y:p.y,group}})),{label:'Blast without moving'}],
    onPick:i=>startAreaAim({kind:'elemental-blast',blast:squares[i]?{...blast,movementJunction:{kind:'air',mode:kind,timing:'before',destination:squares[i]}}:blast})});
  };
  const costs:readonly (1|2)[]=aura?[1,2]:kineticist?[1]:[],pending=aiming==='Elemental Blast'||aiming==='Channel Elements and Blast';
  return <div className="flex flex-wrap items-center gap-1 mt-1">
   {elements.length>1&&<select aria-label="Blast element" className={pickBox} value={element} onChange={e=>set({element:e.target.value as BlastElement})}>{elements.map(e=><option key={e} value={e}>{title(e)}</option>)}</select>}
   {types.length>1&&<select aria-label="Blast damage type" className={pickBox} value={type} onChange={e=>set({type:e.target.value})}>{types.map(t=><option key={t} value={t}>{title(t)}</option>)}</select>}
   <select aria-label="Melee or ranged blast" className={pickBox} value={mode} onChange={e=>set({mode:e.target.value as Mode})}><option value="ranged">Ranged {blastElements[element].range} ft</option><option value="melee">Melee</option></select>
   <WeaponInfusionControls actor={a} mode={mode} pick={infusion} onPick={infusion=>set({infusion})} className={pickBox}/>
   {metals.length>0&&<select aria-label="Metal junction" className={pickBox} value={metal??''} onChange={e=>set({metal:(e.target.value||undefined) as MetalJunctionType|undefined})}><option value="">2◆: no junction</option>{metals.map(m=><option key={m} value={m}>2◆: {m} retaliation</option>)}</select>}
   {moves&&<select aria-label="Movement junction" className={pickBox} value={move??''} onChange={e=>set({move:(e.target.value||undefined) as BlastSetup['move']})}><option value="">2◆: no junction</option>{element==='water'?<option value="water">2◆: move the target</option>:<><option value="step-before">2◆: Step, then blast</option><option value="step-after">2◆: blast, then Step</option><option value="stride-before">2◆: half Stride, then blast</option><option value="stride-after">2◆: blast, then half Stride</option></>}</select>}
   {criticals.length>0&&<select aria-label="Critical junction" className={pickBox} value={critical??''} onChange={e=>set({critical:(e.target.value||undefined) as CriticalBlastChoice|undefined})}><option value="">Critical junction: full</option>{criticals.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>}
   <div className="flex items-center gap-1 ml-auto">{costs.length?costs.map(cost=><button key={cost} type="button" disabled={busy||!canPay(a,cost)} onClick={()=>use(cost)} className={castButton(pending&&context.areaAim?.actions===cost)}>{aura?cost+'◆':'Channel + Blast 1◆'}</button>):<span className="text-[10px] text-[#E5B85C]">Channel Elements first</span>}</div>
  </div>;
 };

 return <>
  <div className={card}>
   <div className="flex items-center justify-between gap-1.5">
    <div className="min-w-0"><span className="font-semibold text-[#F3F4F6]">Kinetic Aura</span> <span className="text-[10px] text-[#E5B85C]">{aura?'Active':'Inactive'}</span></div>
    {aura?<button type="button" disabled={busy} className={castButton(false)} onClick={()=>setCombatants(prev=>prev.map(c=>c.id===a.id?{...c,kineticAuraActive:false}:c))}>Dismiss</button>
     :<button type="button" disabled={busy||!canPay(a,1)} className={castButton(false)} onClick={()=>{spendActions(a.id,1);setCombatants(prev=>prev.map(c=>c.id===a.id?{...c,kineticAuraActive:true}:c));}}>Channel 1◆</button>}
   </div>
   {strike&&canMoveBeforeAirImpulse(a,strike)&&<div className="flex items-center justify-between gap-1.5 mt-1"><span className="text-[11px] text-[#D1D5DB]">Air junction before an impulse: Step, or Stride half your Speed</span><button type="button" disabled={busy} className={castButton(false)} onClick={()=>startAreaAim({kind:'class-feat-burst',actionId:AIR_JUNCTION_FIRST})}>Move first</button></div>}
   {suppressibleJunctionChoices(a).map(j=><label key={j.element+j.kind} className="flex items-center gap-2 min-h-[34px] text-[11px] text-[#D1D5DB]"><input type="checkbox" checked={!j.suppressed} disabled={busy} onChange={()=>setCombatants(prev=>prev.map(c=>c.id===a.id?setJunctionSuppression(c,j.element,j.kind,!j.suppressed):c))}/> Use {j.element} {j.kind} junction</label>)}
  </div>
  {visibleImpulses.map(feat=>{
   const blast=feat.combatActionKey==='elemental_blast',reaction=!!promptedReactionNote(feat),cost=feat.customRule?.actions??feat.actions,actions=typeof cost==='number'?cost:0;
   // An armor impulse can be dismissed after the aura has ended.
   const ends=L4_CLASS_FEAT_ACTION_SPECS.some(s=>s.feat===feat.publishedFeatSourceId&&/^(Dismiss|Sustain) /.test(s.name)&&(s.target==='creature'?l4ActionTargets(storedCombatants,a.id,s.id,strike).length>0:!l4ActionIssue(storedCombatants,a.id,s.id,undefined,undefined,strike)));
   const manual=feat.customRule?.rollType==='none'&&!playedByEngine(feat),off=!blast&&!aura&&!ends;
   return <div key={feat.id} {...longPressProps(()=>buildFeatInspect(feat))} className={card+(off?' opacity-60':'')}>
    <div className="flex items-center justify-between gap-1.5">
     <PinButton pinned={pinnedSet.has('feat:'+feat.name)} onToggle={()=>togglePin('feat:'+feat.name)}/>
     <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5"><span className="font-semibold text-[#F3F4F6] truncate"><SupportDot kind="feat" name={feat.name}/> {feat.name}</span><span className="text-[10px] font-mono text-[#E5B85C] shrink-0">Impulse</span>{off&&!reaction&&<span className="text-[10px] text-[#E5B85C]">Needs aura</span>}</div>
      {!blast&&<div className="text-[10px] text-[#9CA3AF] truncate">{feat.summary}</div>}
     </div>
     {blast?null:reaction?<span className="px-2 py-1.5 text-[10px] text-[#E5B85C] whitespace-nowrap shrink-0" title="The game asks you when its trigger happens">Reaction ↺</span>
      :<button type="button" disabled={busy||off||!ends&&!canPay(a,actions)} onClick={()=>handleClassFeat(feat)} className={castButton(aiming===feat.name)}>{aiming===feat.name?'Target…':(manual?'Manual ':'Use ')+(actions?actions+'◆':cost==='reaction'?'↺':'')}</button>}
    </div>
    {blast&&blastCard(feat)}
   </div>;
  })}
  {ownsExtractElement(a)&&<div key={EXTRACT_ELEMENT} className={card+' flex items-center justify-between gap-1.5'}>
   <div className="min-w-0"><div className="font-semibold text-[#F3F4F6]">Extract Element <span className="text-[10px] font-mono text-[#E5B85C]">Impulse</span></div><div className="text-[10px] text-[#9CA3AF] truncate">Weaken a creature of your element within 30 ft</div></div>
   <button type="button" disabled={busy||!aura||!canPay(a,1)} onClick={()=>startAreaAim({kind:'extract'})} className={castButton(aiming==='Extract Element')}>{aiming==='Extract Element'?'Target…':'Use 1◆'}</button>
  </div>}
 </>;
}
/** What the last impulse left open: its gate moves someone now or not at all, and a boomerang can come back. */
export function ImpulseFollowUps({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,canPay,startAreaAim,dispatchBoardTransaction,pilotSequence,boardStrikeGeometry,storedCombatants,encounter,round}=context;
 if(!a?.sourceScopedEffects?.length&&!a?.temporaryTerrain?.length)return null;
 const clock={encounterId:encounter.id,round},pushes=movementJunctionTargets(a,'water',clock).flatMap(id=>{const t=storedCombatants.find(c=>c.id===id&&!c.defeated);return t?[t]:[];}),step=movementJunctionTargets(a,'air',clock).length>0;
 const back=flyingBoomerang(a)?.returns===true;
 const pledged=airImpulsePledged(a);
 if(!step&&!pushes.length&&!back&&!pledged)return null;
 const busy=impulsesBusy(context),returnIssue=back?l4ActionIssue(storedCombatants,a.id,BOOMERANG_RETURN,undefined,undefined,boardStrikeGeometry().strike):undefined;
 const follow=(label:string,note:string,button:string,off:boolean,onClick:()=>void)=><div key={label+note} data-deck-choice={'impulse:'+label} className={card+' flex items-center justify-between gap-1.5 border-[#D4A24C]/60'}>
  <div className="min-w-0"><div className="font-semibold text-[#F3F4F6]">{label}</div><div className="text-[10px] text-[#9CA3AF]">{note}</div></div>
  <button type="button" disabled={busy||off} onClick={onClick} className={castButton(false)}>{button}</button>
 </div>;
 return <>
  {pledged&&<div data-deck-choice="impulse:pledged" className={card+' border-[#D4A24C]/60 text-[#F3F4F6]'}>You moved with the air junction. Next: an air impulse of two or more actions.</div>}
  {step&&follow('Air junction','Step, or Stride up to half your Speed, before your next action','Move',false,()=>startAreaAim({kind:'class-feat-burst',actionId:AIR_JUNCTION_MOVE}))}
  {pushes.map(t=>follow('Water junction: '+t.name,'Move it 5 ft (10 ft in water) before your next action. One creature only.','Move',false,()=>startAreaAim({kind:'granted-move',actionId:WATER_JUNCTION_MOVE,targetId:t.id})))}
  {back&&follow('Return the boomerang',returnIssue??'It flies back to you in a line, basic Reflex; otherwise it falls at the end of this turn','Return 1◆',!!returnIssue||!canPay(a,1),()=>dispatchBoardTransaction(l4ClassFeatRequest('board:class-feat:'+(++pilotSequence.current),a.id,BOOMERANG_RETURN,[],undefined),boardStrikeGeometry()))}
 </>;
}
