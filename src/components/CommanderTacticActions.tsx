import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {commanderPrepared,commanderSignalRecipients,commanderTacticIssue,commanderTacticRequest,STRIKE_HARD,SHIELDS_UP,RELOAD_TACTIC,GATHER_TO_ME,gatherStrideOptions,PINCER_ATTACK,pincerStepOptions,DEFENSIVE_RETREAT,defensiveRetreatOptions,NAVAL_TRAINING,MOUNTAINEERING_TRAINING,COORDINATING_MANEUVERS,PASSAGE_OF_LINES,projectAdjacentSwap} from '../lib/rules/integration/commanderTactics';
import {commanderBannerReady} from '../lib/rules/integration/commanderBanner';
import {plantedBannerCorner} from '../lib/rules/integration/classFeatsL4NonCoreMartial';
import {wieldedParryWeapon} from '../lib/rules/traits/weaponParry';
export function CommanderTacticActions({context}: {context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,selectedTarget,canPay,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 const [responses,setResponses]=useState<Record<string,string>>({});
 const [drilled,setDrilled]=useState('');
 const [reloads,setReloads]=useState<Record<string,string>>({});
 const [gather,setGather]=useState<Record<string,string>>({});
 const [pincer,setPincer]=useState<Record<string,string>>({});
 const [swaps,setSwaps]=useState<Record<string,string>>({});
 const [retreat,setRetreat]=useState<Record<string,string>>({});
 if(!a||a.className!=='Commander')return null;
 const geometry=boardStrikeGeometry(),g=geometry.strike;
 if(!g||g.turnOwnerId!==a.id)return null;
 const allies=commanderSignalRecipients(storedCombatants,a,g);
 const choices=allies.flatMap(b=>{
  const value=responses[b.id];
  return value?[{recipientId:b.id,...(value==='shield'?{}:{weaponId:value}),...(drilled===b.id?{drilled:true}:{})}]:[];
 });
 const reloadChoices=allies.flatMap(b=>reloads[b.id]?[{recipientId:b.id,weaponId:reloads[b.id],...(drilled===b.id?{drilled:true}:{})}]:[]);
 const gatherChoices=[...allies.filter(b=>b.id!==a.id),a].flatMap(b=>{const cell=gather[b.id];if(!cell)return [];const [x,y]=cell.split(',').map(Number);return [{recipientId:b.id,x,y,...(drilled===b.id?{drilled:true}:{})}];});
 const pincerChoices=allies.flatMap(b=>{const cell=pincer[b.id];if(!cell)return [];const [x,y]=cell.split(',').map(Number);return [{recipientId:b.id,x,y,...(drilled===b.id?{drilled:true}:{})}];});
 const retreatChoices=allies.flatMap(b=>{const cell=retreat[b.id];if(!cell)return [];const [x,y]=cell.split(',').map(Number);return [{recipientId:b.id,x,y}];});
 const swapChoices=allies.flatMap(b=>swaps[b.id]?[{recipientId:b.id,swapWithId:swaps[b.id]}]:[]);
 const run=(actionId:string,recipients:{recipientId:string;swapWithId?:string;weaponId?:string;drilled?:boolean;x?:number;y?:number}[],targetId?:string)=>{
  const selection={commanderId:a.id,actionId,recipients,targetId,bannerConfirmed:true};
  if(commanderTacticIssue(storedCombatants,selection,g))return;
  if(!window.confirm('Confirm the selected squadmates consent to the tactic.'))return;
  dispatchBoardTransaction(commanderTacticRequest('board:tactic:'+(++pilotSequence.current),selection),boardStrikeGeometry());
 };
 return <div className="rounded border border-[#D4A24C]/40 p-2 space-y-2 text-xs">
  <p className="font-semibold">Commander · prepared tactics</p>
  <label>Drilled Reactions · once per round <select className="rounded bg-[#11141B] p-1" value={drilled} onChange={e=>setDrilled(e.target.value)}><option value="">Use ordinary reactions</option>{allies.filter(b=>b.id!==a.id).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
  {commanderPrepared(a,STRIKE_HARD)&&<div className="space-y-1"><p>Strike Hard! (2◆) · select enemy, then consenting ally and weapon</p>{allies.flatMap(b=>b.weapons.map(w=>{
   const recipients=[{recipientId:b.id,weaponId:w.id,...(drilled===b.id?{drilled:true}:{})}],selection={commanderId:a.id,actionId:STRIKE_HARD,recipients,targetId:selectedTarget?.id,bannerConfirmed:true};
   return <button key={b.id+w.id} type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,2)||!!commanderTacticIssue(storedCombatants,selection,g)} onClick={()=>run(STRIKE_HARD,recipients,selectedTarget?.id)}>{b.name} · {w.name}</button>;
  }))}</div>}
  {commanderPrepared(a,SHIELDS_UP)&&<div className="space-y-1"><p>Shields Up! (1◆) · select willing defenders</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={responses[b.id]??''} onChange={e=>setResponses(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{b.shieldHeld&&b.shield&&<option value="shield">Raise Shield</option>}{b.weapons.filter(w=>wieldedParryWeapon(b,w.id)).map(w=><option key={w.id} value={w.id}>Parry: {w.name}</option>)}</select></label>)}
  <button className="border rounded p-2 disabled:opacity-40" type="button" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:SHIELDS_UP,bannerConfirmed:true,recipients:choices},g)} onClick={()=>run(SHIELDS_UP,choices)}>Signal selected squadmates</button></div>}
  {commanderPrepared(a,RELOAD_TACTIC)&&<div className="space-y-1"><p>Reload! (1◆) · choose willing squadmates and unloaded weapons</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={reloads[b.id]??''} onChange={e=>setReloads(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{b.weapons.filter(w=>w.isRanged&&w.reload===1&&w.loaded===false).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>)}
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:RELOAD_TACTIC,bannerConfirmed:true,recipients:reloadChoices},g)} onClick={()=>run(RELOAD_TACTIC,reloadChoices)}>Signal reload</button></div>}
  {commanderPrepared(a,GATHER_TO_ME)&&<div className="space-y-1"><p>Gather to Me! (1◆) · choose consenting allies and safe Stride destinations</p>{[...allies.filter(b=>b.id!==a.id),a].map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={gather[b.id]??''} onChange={e=>setGather(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{gatherStrideOptions(storedCombatants,a.id,b.id,g).map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>Square {p.x+1}, {p.y+1} ({p.cost} ft)</option>)}</select></label>)}<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:GATHER_TO_ME,bannerConfirmed:true,recipients:gatherChoices},g)} onClick={()=>run(GATHER_TO_ME,gatherChoices)}>Signal movement</button></div>}
  {commanderPrepared(a,PINCER_ATTACK)&&<div className="space-y-1"><p>Pincer Attack (1◆) · choose allied Steps</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={pincer[b.id]??''} onChange={e=>setPincer(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{pincerStepOptions(storedCombatants,b.id,g).map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>Square {p.x+1}, {p.y+1}</option>)}</select></label>)}<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:PINCER_ATTACK,bannerConfirmed:true,recipients:pincerChoices},g)} onClick={()=>run(PINCER_ATTACK,pincerChoices)}>Signal pincer</button></div>}
  {commanderPrepared(a,DEFENSIVE_RETREAT)&&<div className="space-y-1"><p>Defensive Retreat (2◆) · up to three safe free Steps per ally</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={retreat[b.id]??''} onChange={e=>setRetreat(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{defensiveRetreatOptions(storedCombatants,b.id,g).map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>Square {p.x+1}, {p.y+1} ({p.steps.length} Steps)</option>)}</select></label>)}<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,2)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:DEFENSIVE_RETREAT,bannerConfirmed:true,recipients:retreatChoices},g)} onClick={()=>run(DEFENSIVE_RETREAT,retreatChoices)}>Signal retreat</button></div>}
  {commanderPrepared(a,PASSAGE_OF_LINES)&&<div className="space-y-1"><p>Passage of Lines (1◆) · swap consenting adjacent allies</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={swaps[b.id]??''} onChange={e=>setSwaps(old=>({...old,[b.id]:e.target.value}))}><option value="">Decline</option>{storedCombatants.filter(t=>projectAdjacentSwap(storedCombatants,b.id,t.id,g)).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>)}<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:PASSAGE_OF_LINES,bannerConfirmed:true,recipients:swapChoices},g)} onClick={()=>run(PASSAGE_OF_LINES,swapChoices)}>Confirm swaps</button></div>}
  {commanderPrepared(a,COORDINATING_MANEUVERS)&&<div className="space-y-1"><p>Coordinating Maneuvers (1◆) · signal one free Step</p>{allies.map(b=><label key={b.id} className="block">{b.name}<select className="ml-2 rounded bg-[#11141B] p-1" value={pincer[b.id]??''} onChange={e=>setPincer(old=>({...old,[b.id]:e.target.value}))}><option value="">Choose square</option>{pincerStepOptions(storedCombatants,b.id,g).map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>{p.x+1}, {p.y+1}</option>)}</select><button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,{commanderId:a.id,actionId:COORDINATING_MANEUVERS,bannerConfirmed:true,recipients:pincerChoices.filter(p=>p.recipientId===b.id).map(({recipientId,x,y})=>({recipientId,x,y}))},g)} onClick={()=>run(COORDINATING_MANEUVERS,pincerChoices.filter(p=>p.recipientId===b.id).map(({recipientId,x,y})=>({recipientId,x,y})))}>Signal Step</button></label>)}<p>Optional Reposition reaction is manual.</p></div>}
  {[NAVAL_TRAINING,MOUNTAINEERING_TRAINING].filter(id=>commanderPrepared(a,id)).map(id=>{
   const recipients=allies.map(b=>({recipientId:b.id}));
   const selection={commanderId:a.id,actionId:id,recipients,bannerConfirmed:true};
   return <button key={id} type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!commanderTacticIssue(storedCombatants,selection,g)} onClick={()=>run(id,recipients)}>{id===NAVAL_TRAINING?'Naval Training · Swim':'Mountaineering Training · Climb'} 20 ft (1◆)</button>;
  })}
  <p className="text-[#9CA3AF]">{plantedBannerCorner(a)?'Banner planted: auditory signals only; Brandish unavailable.':commanderBannerReady(a,false,storedCombatants)?'Banner present. Brandish requires it held.':'No visible owned banner; draw or wear your banner before using tactics.'} Shield cantrip responses remain manual.</p>
 </div>;
}
