import {useMemo} from 'react';
import type {Combatant} from '../types/pf2e';
import {CombatAvatarThumb} from './CombatBoardTokens';
import {tokenConditions} from './conditionGlyphs';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

const hpColor=(c:Combatant)=>{const pct=c.currentHp/Math.max(1,c.maxHp);return pct<=0?'#F0716C':pct<=.35?'#F5B84B':'#5FD394';};

function PartyRow({unit,next}:{unit:Combatant;next:boolean}){
  const conditions=useMemo(()=>tokenConditions(unit,false,true),[unit]);
  const pct=Math.max(0,Math.min(100,unit.currentHp/Math.max(1,unit.maxHp)*100));
  return <li className={'rounded-md px-1.5 py-1.5 '+(unit.masterCombatantId?'ml-4 ':'')+(next?'bg-[#D4A24C]/12':'')}>
    <div className="flex items-center gap-2">
      <CombatAvatarThumb src={unit.portraitUrl} name={unit.name} color={unit.tokenColor} className={'w-7 h-7 '+(unit.defeated||unit.currentHp<=0?'grayscale':'')}/>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="truncate font-semibold text-[#F3F4F6]">{unit.name}{next&&<span className="ml-1.5 font-medium text-[#F5C563]">next up</span>}</span>
          <span className="shrink-0 tabular-nums text-[#D1D5DB]">{unit.defeated?'Defeated':unit.currentHp+'/'+unit.maxHp}{!unit.defeated&&!!unit.tempHp&&<span className="text-[#93C5FD]"> +{unit.tempHp}</span>}</span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-[#0B0E14] overflow-hidden"><div className="h-full rounded-full token-hp" style={{width:pct+'%',backgroundColor:hpColor(unit)}}/></div>
      </div>
      <span title={unit.reactionAvailable?'Reaction available':'Reaction spent'} aria-label={unit.reactionAvailable?'Reaction available':'Reaction spent'} className={'w-4 text-center text-sm '+(unit.reactionAvailable?'text-[#93C5FD]':'text-white/20')}>↺</span>
    </div>
    {conditions.length>0&&!unit.defeated&&<div className="mt-1 pl-9 flex flex-wrap gap-1">{conditions.map(({key,name,value,helpful,Icon})=><span key={key} className={'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium leading-tight '+(helpful?'bg-[#62C38E]/20 text-[#BBF7D0]':key==='Dying'?'bg-[#E26A66]/30 text-[#FFD0CD]':'bg-[#C084FC]/20 text-[#EBD5FF]')}><Icon className="w-3 h-3" strokeWidth={2.4}/>{name}{value?' '+value:''}</span>)}</div>}
  </li>;
}

/** How the party is doing while enemies act; the map's feed covers what they do. */
export function CombatPartyStatus({context}:{context:TacticalBoardViewContext}){
  const {combatants,turnIndex}=context;
  const party=combatants.filter(c=>c.side!=='enemy'&&!c.mergedFamiliar);
  const leaders=party.filter(c=>!c.masterCombatantId||!party.some(p=>p.id===c.masterCombatantId));
  const ordered=leaders.flatMap(c=>[c,...party.filter(p=>p.masterCombatantId===c.id&&!p.defeated)]);
  const upcoming=[...combatants.slice(turnIndex+1),...combatants.slice(0,turnIndex)].find(c=>c.side==='pc'&&!c.masterCombatantId&&!c.defeated);
  return <ul aria-label="Party status" className="space-y-0.5">{ordered.map(c=><PartyRow key={c.id} unit={c} next={c.id===upcoming?.id}/>)}</ul>;
}
