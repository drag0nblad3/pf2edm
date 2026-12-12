import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {CREATE_THRALL,thrallProfile,ownsLifeDeathMastery,selectedFascination,liveThrallSnapshot,type ThrallPlacement} from '../lib/rules/integration/thrallLifecycle';
import {COMMAND_THRALL,THRALL_CHARGE,CONSUME_THRALL,DEAD_WEIGHT,NECROTIC_BOMB,BONE_SPEAR,LIFE_TAP,BLOOD_INFUSION,nativeThrallAvailable,thrallActionRequest,thrallStrideOptions,createThrallStrideOptions} from '../lib/rules/integration/thrallCommands';
import {creatureDistanceFt,footprintsOverlap,footprintFits,getTileElevationFt} from '../lib/rules/combat/gridGeometry';
import {checkCreatureLine} from '../lib/rules/combat/visibility';
import {planThrallSave} from '../lib/rules/integration/thrallSaveActivities';

export function NecromancerThrallActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 const [createMode,setCreateMode]=useState<'two'|'stride'|'strike'>('two'),[createDestination,setCreateDestination]=useState(''),[createTarget,setCreateTarget]=useState('');
 const [chargeTarget,setChargeTarget]=useState(''),[sacrifice,setSacrifice]=useState(false),[saveTarget,setSaveTarget]=useState(''),[lineDirection,setLineDirection]=useState(''),[tapVictim,setTapVictim]=useState(''),[tapPatient,setTapPatient]=useState('');
 const [first,setFirst]=useState(''),[second,setSecond]=useState(''),[third,setThird]=useState(''),[size,setSize]=useState<'Small'|'Medium'>('Medium'),[thrallId,setThrallId]=useState(''),[destination,setDestination]=useState('');
 const [vitalityTargets,setVitalityTargets]=useState<string[]>([]),[leaveTerrain,setLeaveTerrain]=useState(false);
 const [strikeTarget,setStrikeTarget]=useState(''),[damageType,setDamageType]=useState('bludgeoning');
 if(!a||!thrallProfile(a))return null;
 const g=boardStrikeGeometry(),snapshot=liveThrallSnapshot(storedCombatants);
 const squares:{key:string;x:number;y:number}[]=[];
 for(let y=Math.max(0,a.y-7);y<Math.min(g.encounter.gridHeight,a.y+8);y++)for(let x=Math.max(0,a.x-7);x<Math.min(g.encounter.gridWidth,a.x+8);x++){
  const p={x,y,size,zFt:getTileElevationFt(x,y,g.tileMap)};
  if(footprintFits(p,g.encounter,g.tileMap)&&creatureDistanceFt(a,p)<=30&&!checkCreatureLine(a,p,g.tileMap,30).blocked&&![...storedCombatants.filter(c=>!c.defeated),...snapshot.thralls].some(t=>footprintsOverlap(t,p)))squares.push({key:x+','+y,x,y});
 }
 const placements=(createMode==='two'?[first,second,third]:[first,third]).flatMap(key=>{const p=squares.find(s=>s.key===key);return p?[{x:p.x,y:p.y,size}]:[];}) as ThrallPlacement[];
 const createRoutes=createMode==='stride'&&first?createThrallStrideOptions(storedCombatants,a.id,placements,g):[];
 const createRoute=createRoutes.find(p=>p.x+','+p.y===createDestination);
 const damageTypes=thrallProfile(a)!.damageTypes;
 const selectedDamage=damageTypes.includes(damageType)?damageType:damageTypes[0];
 const immediateTargets=createMode==='strike'&&first?storedCombatants.filter(c=>nativeThrallAvailable(storedCombatants,a.id,CREATE_THRALL,{placements,immediateStrike:{strikeTargetId:c.id,damageType:selectedDamage}},g)):[];
 const immediateTarget=immediateTargets.find(c=>c.id===createTarget);
 const createChoice={placements,...(createMode==='stride'&&createRoute?{destination:createRoute}:{}),...(createMode==='strike'&&immediateTarget?{immediateStrike:{strikeTargetId:immediateTarget.id,damageType:selectedDamage}}:{})};
 const chosen=a.thralls?.find(t=>t.id===thrallId)??a.thralls?.[0];
 const routes=chosen?thrallStrideOptions(storedCombatants,a.id,chosen.id,g):[];
 const route=routes.find(p=>p.x+','+p.y===destination);
 const posture=chosen?{thrallId:chosen.id,posture:chosen.prone?'stand' as const:'drop-prone' as const}:undefined;
 const strikeTargets=chosen?storedCombatants.filter(c=>nativeThrallAvailable(storedCombatants,a.id,COMMAND_THRALL,{thrallId:chosen.id,strikeTargetId:c.id,damageType:selectedDamage},g)):[];
 const selectedTarget=strikeTargets.find(c=>c.id===strikeTarget);
 const strikeChoice=chosen&&selectedTarget?{thrallId:chosen.id,strikeTargetId:selectedTarget.id,damageType:selectedDamage}:undefined;
 const chargeTargets=chosen&&route?storedCombatants.filter(c=>nativeThrallAvailable(storedCombatants,a.id,THRALL_CHARGE,{thrallId:chosen.id,strikeTargetId:c.id,damageType:selectedDamage,destination:route,sacrifice},g)):[];
 const chargeVictim=chargeTargets.find(c=>c.id===chargeTarget);
 const chargeChoice=chosen&&route&&chargeVictim?{thrallId:chosen.id,strikeTargetId:chargeVictim.id,damageType:selectedDamage,destination:route,sacrifice}:undefined;
 const singleGrave=a.focusSpells?.some(s=>s.publishedSpellSourceId===BLOOD_INFUSION)?BLOOD_INFUSION:DEAD_WEIGHT;
 const saveTargets=chosen?storedCombatants.filter(c=>nativeThrallAvailable(storedCombatants,a.id,singleGrave,{sacrificeThrallId:chosen.id,saveTargetId:c.id},g)):[];
 const selectedSaveTarget=saveTargets.find(c=>c.id===saveTarget);
 const bombBase=chosen?{sacrificeThrallId:chosen.id}:undefined;
 const bombPreview=bombBase?planThrallSave(storedCombatants,a.id,NECROTIC_BOMB,bombBase,g):undefined;
 const mastery=ownsLifeDeathMastery(a);
 const switched=mastery?vitalityTargets.filter(id=>bombPreview?.targets.some(t=>t.id===id)):[];
 const bombChoice=bombBase?{...bombBase,...(switched.length?{vitalityTargetIds:switched}:{})}:undefined;
 const bombPlan=bombChoice?planThrallSave(storedCombatants,a.id,NECROTIC_BOMB,bombChoice,g):undefined;
 const directions=chosen?[[1,0,'East'],[1,1,'Southeast'],[0,1,'South'],[-1,1,'Southwest'],[-1,0,'West'],[-1,-1,'Northwest'],[0,-1,'North'],[1,-1,'Northeast']].flatMap(([dx,dy,label])=>{
  const aim={x:chosen.x+Number(dx),y:chosen.y+Number(dy)};
  return aim.x>=0&&aim.y>=0&&aim.x<g.encounter.gridWidth&&aim.y<g.encounter.gridHeight?[{label:String(label),aim}]:[];
 }):[];
 const aim=directions.find(d=>d.label===lineDirection)?.aim;
 const spearChoice=chosen&&aim?{sacrificeThrallId:chosen.id,aim}:undefined;
 const spearPlan=spearChoice?planThrallSave(storedCombatants,a.id,BONE_SPEAR,spearChoice,g):undefined;
 const names=(p:typeof bombPlan)=>p?p.targets.map(t=>storedCombatants.find(c=>c.id===t.id)?.name??t.id).join(', ')||'No creatures':'Unsupported or unavailable';
 const tapChoice=chosen&&tapVictim&&tapPatient?{sacrificeThrallId:chosen.id,saveTargetId:tapVictim,healTargetId:tapPatient}:undefined;
 const tapAvailable=!!tapChoice&&nativeThrallAvailable(storedCombatants,a.id,LIFE_TAP,tapChoice,g);
 const flesh=selectedFascination(a)==='flesh';
 const run=(id:string,choice:Parameters<typeof thrallActionRequest>[3])=>dispatchBoardTransaction(thrallActionRequest('board:thrall:'+(++pilotSequence.current),a.id,id,{...choice,...(flesh&&leaveTerrain&&('sacrificeThrallId' in choice||'consumeThrallId' in choice||'sacrifice' in choice&&choice.sacrifice)?{leaveTerrain:true as const}:{})}),boardStrikeGeometry());
 const select=(label:string,value:string,change:(v:string)=>void)=><label className="block">{label}<select className="block w-full bg-[#11141B] border rounded p-1" value={value} onChange={e=>change(e.target.value)}><option value="">Choose square</option>{squares.map(p=><option key={p.key} value={p.key}>{p.x+1}, {p.y+1}</option>)}</select></label>;
 return <div className="rounded border border-violet-400/50 p-2 space-y-2 text-xs">
  <p className="font-semibold">Create Thrall (1◆)</p>
  <label>Size <select value={size} onChange={e=>setSize(e.target.value as 'Small'|'Medium')} className="bg-[#11141B] border rounded"><option>Small</option><option>Medium</option></select></label>
  <label>Activity <select className="bg-[#11141B] rounded border" value={createMode} onChange={e=>{setCreateMode(e.target.value as 'two'|'stride'|'strike');setCreateDestination('');setCreateTarget('');}}><option value="two">Create two</option><option value="stride">Create one + Stride</option><option value="strike">Create one + Strike</option></select></label>
  {select('Thrall 1',first,setFirst)}{createMode==='two'&&select('Thrall 2',second,setSecond)}{select('Optional Puppeteer extra',third,setThird)}
  {createMode==='stride'&&<label>Immediate Stride<select className="block w-full bg-[#11141B] rounded border" value={createRoute?createDestination:''} onChange={e=>setCreateDestination(e.target.value)}><option value="">Choose destination</option>{createRoutes.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>{p.x+1}, {p.y+1}</option>)}</select></label>}
  {createMode==='strike'&&<><label>Immediate Strike damage<select value={selectedDamage} onChange={e=>setDamageType(e.target.value)} className="bg-[#11141B] rounded border">{damageTypes.map(t=><option key={t}>{t}</option>)}</select></label><label className="block">Immediate Strike target<select value={immediateTarget?.id??''} onChange={e=>setCreateTarget(e.target.value)} className="block w-full bg-[#11141B] rounded border"><option value="">Choose adjacent enemy</option>{immediateTargets.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!first||(createMode==='two'?!second:createMode==='stride'?!createRoute:!immediateTarget)||!canPay(a,1)||!nativeThrallAvailable(storedCombatants,a.id,CREATE_THRALL,createChoice,g)} onClick={()=>run(CREATE_THRALL,createChoice)}>Create thralls</button>
  <p className="font-semibold">Command a Thrall (1◆)</p>
  {flesh&&<label className="block"><input type="checkbox" checked={leaveTerrain} onChange={e=>setLeaveTerrain(e.target.checked)}/> Leave difficult terrain when sacrificing a thrall (100 rounds)</label>}
  {chosen?<><select aria-label="Thrall" className="block w-full bg-[#11141B] border rounded p-1" value={chosen.id} onChange={e=>{setThrallId(e.target.value);setDestination('');}}>{a.thralls!.map((t,i)=><option key={t.id} value={t.id}>T{i+1}: {t.x+1}, {t.y+1} · {t.duration.remaining} rounds{t.prone?' · Prone':''}</option>)}</select>
  <select aria-label="Movement destination" className="block w-full bg-[#11141B] border rounded p-1" value={route?destination:''} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{routes.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>{p.x+1}, {p.y+1}</option>)}</select>
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!route||!canPay(a,1)} onClick={()=>route&&run(COMMAND_THRALL,{thrallId:chosen.id,destination:route,...(chosen.prone?{mode:'crawl' as const}:{})})}>Command {chosen.prone?'Crawl':'Stride'}</button>
  {posture&&<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!canPay(a,1)||!nativeThrallAvailable(storedCombatants,a.id,COMMAND_THRALL,posture,g)} onClick={()=>{run(COMMAND_THRALL,posture);setDestination('');}} >Command {chosen.prone?'Stand':'Drop Prone'}</button>}
  <label className="block">Strike damage type<select className="block w-full bg-[#11141B] rounded border" value={selectedDamage} onChange={e=>setDamageType(e.target.value)}>{damageTypes.map(t=><option key={t}>{t}</option>)}</select></label>
  <label className="block">Strike target<select className="block w-full bg-[#11141B] rounded border" value={selectedTarget?.id??''} onChange={e=>setStrikeTarget(e.target.value)}><option value="">Choose adjacent enemy</option>{strikeTargets.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!strikeChoice||!canPay(a,1)} onClick={()=>strikeChoice&&run(COMMAND_THRALL,strikeChoice)}>Command Strike</button>
  {nativeThrallAvailable(storedCombatants,a.id,CONSUME_THRALL,{consumeThrallId:chosen.id},g)&&<button type="button" className="border rounded p-2" onClick={()=>run(CONSUME_THRALL,{consumeThrallId:chosen.id})}>Consume Thrall (free, 1/day; grave spell Focus Point)</button>}
  <p className="font-semibold">Thrall Charge (2◆) — uses selected movement destination</p>
  <label className="block">Charge target<select className="block w-full bg-[#11141B] rounded border" value={chargeVictim?.id??''} onChange={e=>setChargeTarget(e.target.value)}><option value="">Choose enemy adjacent to destination</option>{chargeTargets.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <label className="block"><input type="checkbox" checked={sacrifice} onChange={e=>setSacrifice(e.target.checked)}/> Destroy thrall for damage bonus</label>
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!chargeChoice||!canPay(a,2)} onClick={()=>chargeChoice&&run(THRALL_CHARGE,chargeChoice)}>Cast Thrall Charge</button>
  {a.focusSpells?.some(s=>s.publishedSpellSourceId===singleGrave)&&<><p className="font-semibold">{singleGrave===BLOOD_INFUSION?'Blood Infusion':'Dead Weight'} (2◆, 1 Focus)</p><label className="block">Target within 15 ft of thrall<select className="block w-full bg-[#11141B] rounded border" value={selectedSaveTarget?.id??''} onChange={e=>setSaveTarget(e.target.value)}><option value="">Choose creature</option>{saveTargets.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!selectedSaveTarget||!canPay(a,2)} onClick={()=>selectedSaveTarget&&run(singleGrave,{sacrificeThrallId:chosen.id,saveTargetId:selectedSaveTarget.id})}>Cast {singleGrave===BLOOD_INFUSION?'Blood Infusion':'Dead Weight'} (destroy thrall)</button></>}
  <p className="font-semibold">Necrotic Bomb (2◆, 1 Focus)</p><p>10-ft emanation: {names(bombPlan)}</p>{mastery&&bombPreview?.targets.map(t=><label className="block" key={t.id}><input type="checkbox" checked={switched.includes(t.id)} onChange={e=>setVitalityTargets(ids=>e.target.checked?[...ids.filter(id=>id!==t.id),t.id]:ids.filter(id=>id!==t.id))}/> Vitality instead of void: {storedCombatants.find(c=>c.id===t.id)?.name??t.id}</label>)}<button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!bombChoice||!bombPlan||!canPay(a,2)} onClick={()=>bombChoice&&run(NECROTIC_BOMB,bombChoice)}>Cast Necrotic Bomb</button>
  {a.focusSpells?.some(s=>s.publishedSpellSourceId===BONE_SPEAR)&&<><p className="font-semibold">Bone Spear (2◆, 1 Focus)</p><label>15-ft line direction<select className="block w-full bg-[#11141B] rounded border" value={lineDirection} onChange={e=>setLineDirection(e.target.value)}><option value="">Choose direction</option>{directions.map(d=><option key={d.label}>{d.label}</option>)}</select></label><p>Affected creatures: {names(spearPlan)}</p><button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!spearChoice||!spearPlan||!canPay(a,2)} onClick={()=>spearChoice&&run(BONE_SPEAR,spearChoice)}>Cast Bone Spear</button></>}
  {a.focusSpells?.some(s=>s.publishedSpellSourceId===LIFE_TAP)&&<><p className="font-semibold">Life Tap (2◆, 1 Focus)</p><label>Creature to drain<select className="block w-full bg-[#11141B] rounded border" value={tapVictim} onChange={e=>setTapVictim(e.target.value)}><option value="">Choose creature</option>{storedCombatants.filter(c=>!c.defeated).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Ally to heal<select className="block w-full bg-[#11141B] rounded border" value={tapPatient} onChange={e=>setTapPatient(e.target.value)}><option value="">Choose ally</option>{storedCombatants.filter(c=>c.side!=='enemy'&&!c.defeated).map(c=><option key={c.id} value={c.id}>{c.name}{c.conditions.some(k=>k.name==='Life Tap Immunity'&&(k.expiresAtSeconds??Infinity)>(g.strike?.nowSeconds??0))?' (healing on cooldown)':''}</option>)}</select></label><button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!tapAvailable||!canPay(a,2)} onClick={()=>tapChoice&&run(LIFE_TAP,tapChoice)}>Cast Life Tap</button></>}
  </>:<p>No active thralls.</p>}
  {a.daily?.graveFocusRestricted&&<p>1 Focus Point is reserved for a grave spell.</p>}
  <p>Other commands, enemy targeting and destruction effects requiring a choice remain manual.</p>
 </div>;
}
