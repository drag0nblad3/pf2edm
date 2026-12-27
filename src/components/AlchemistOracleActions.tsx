import {ownsCoreRestFeat} from '../lib/rules/integration/classFeatsL4CoreRest';
import {creationMutagenSkillChoices} from '../lib/rules/integration/temporaryMutagenSkills';
import {supportMark} from '../lib/optionSupport';
import {energyProfile,ENERGY_TYPES} from '../lib/rules/integration/energyMutagenProfiles';
import React, { useState } from 'react';
import type { Combatant } from '../types/pf2e';
import { ALCHEMIST_RESEARCH_FIELDS, bestItemForFormula,bestTinctureForFormula,hasAlchemicalSciences } from '../lib/alchemistClass';
import { additiveKind, availableAdditives, canAssistAlchemy, combatResearchField, hasQuickAlchemy, ownsQuickBomber, type QuickAlchemyChoice } from '../lib/rules/integration/alchemistActions';
import {quickBombDraw} from '../lib/rules/integration/nativeBomb';
import { curseboundValue, maxCursebound, oracleCurseMystery } from '../lib/oracleClass';

const norm = (s: string) => s.trim().toLowerCase();
const owns = (a: Combatant, name: string) => (a.feats ?? []).some(f => norm(f.name) === norm(name));
const btn = 'px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold bg-[#62C38E]/20 text-[#62C38E] hover:bg-[#62C38E] hover:text-[#11141B] disabled:opacity-35 cursor-pointer';
const sel = 'min-h-[30px] rounded bg-[#0B0D12] border border-white/10 text-[11px] text-[#F3F4F6] px-1';

export interface AlchemistOracleHandlers {
  onQuickAlchemy: (choice: QuickAlchemyChoice, assistantId?:string) => void;
  onQuickBomber: (choice: QuickAlchemyChoice) => void;
  onLongshanks?: (choice:QuickAlchemyChoice,combine:boolean)=>void;
  onDrawBomb: (itemId:string)=>void;
  onVialHeal: (itemId: string) => void;
  onImproviseAdmixture: () => void;
  onNudgeTheScales: () => void;
  /** Meddling Futures (free): roll the spirit guiding your next action. */
  onMeddlingFutures?: () => void;
  onWhispersOfWeakness: () => void;
  onForetellHarm?: () => void;
  onTranceOfCelerity?: () => void;
}

/** Combat controls for alchemist Quick Alchemy and oracle cursebound feats. Every
 * button dispatches a rules-engine plan; nothing here resolves effects itself. */
export const AlchemistOracleActions: React.FC<{ actor: Combatant; assistant?:Combatant; actionsRemaining: number; hasTarget: boolean } & AlchemistOracleHandlers> = ({
  actor, assistant, actionsRemaining, hasTarget, onQuickAlchemy, onQuickBomber, onLongshanks,onDrawBomb, onVialHeal, onImproviseAdmixture, onNudgeTheScales, onWhispersOfWeakness, onMeddlingFutures, onForetellHarm, onTranceOfCelerity,
}) => {
  const field = combatResearchField(actor);
  const types = field ? ALCHEMIST_RESEARCH_FIELDS[field].vialDamageTypes : ['acid'];
  const [damageType, setDamageType] = useState(types[0]);
  const formulas = (actor.formulaBook ?? []).filter(f => bestItemForFormula(f, actor.level));
  const [formula, setFormula] = useState('');
  const chosen = formula && formulas.includes(formula) ? formula : formulas[0];
  const vials = actor.daily?.vials;
  const quick = hasQuickAlchemy(actor);
  const slam=ownsCoreRestFeat(actor,'longshanksSlam')&&onLongshanks,combine=ownsQuickBomber(actor),slamCost=combine?1:2;
  const tincture=hasAlchemicalSciences(actor);
  const tinctures=(actor.formulaBook??[]).filter(f=>bestTinctureForFormula(f,actor.level));
  const [tinctureChoices,setTinctureChoices]=useState<Record<string,string>>({});
  const healVials = field === 'Chirurgeon' ? (actor.consumables ?? []).filter(i => i.versatileVial && i.quantity > i.usedThisSession) : [];
  const mystery = oracleCurseMystery(actor);
  const cb = curseboundValue(actor);
  const cbMax = maxCursebound(actor.level);
  const helper=assistant&&canAssistAlchemy(actor,assistant)&&assistant.actionsRemaining>0?assistant:undefined;
  const none = actionsRemaining < 1;
  const [additiveChoice,setAdditive]=useState('');
  const formulaItem=chosen?bestItemForFormula(chosen,actor.level):undefined;
  const formulaMixes=availableAdditives(actor,additiveKind(formulaItem),formulaItem?.name);
  const formulaAdditive=formulaMixes.some(x=>x.sourceId===additiveChoice)?{additive:additiveChoice}:{};
  if (!quick && !mystery && !tincture) return null;
  return (
    <div className="space-y-1.5">
      {quick && (
        <div className="px-2.5 py-2 rounded-lg bg-[#11141B] border border-[#62C38E]/30 text-xs space-y-1.5" data-testid="quick-alchemy-panel">
          <div className="font-semibold text-[#F3F4F6]">
            Quick Alchemy (1◆){vials && <> · vials <span className="font-mono text-[#62C38E]">{vials.current}/{vials.max}</span></>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {types.length > 1 && (
              <select aria-label="Vial damage type" className={sel} value={damageType} onChange={e => setDamageType(e.target.value)}>
                {types.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
            <button type="button" className={btn} disabled={none} onClick={() => onQuickAlchemy({ mode: 'quick-vial', damageType })}>Quick Vial</button>
            {helper&&<button type="button" className={btn} onClick={()=>onQuickAlchemy({mode:'quick-vial',damageType},helper.id)}>Lab Assistant · Quick Vial (1◆)</button>}
            {slam&&<button type="button" className={btn} disabled={actionsRemaining<slamCost||!hasTarget} onClick={()=>slam({mode:'quick-vial',damageType},combine)}>Longshanks Slam ({slamCost}◆)</button>}
            {ownsQuickBomber(actor) && (
              <button type="button" className={btn} disabled={none || !hasTarget} onClick={() => onQuickBomber({ mode: 'quick-vial', damageType })}>Quick Bomber</button>
            )}
          </div>
          {formulas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <select aria-label="Formula" className={sel + ' flex-1 min-w-0'} value={chosen} onChange={e => setFormula(e.target.value)}>
                {formulas.map(f => <option key={f} value={f}>{supportMark('item',f)}{f}</option>)}
              </select>
            {formulaMixes.length>0&&(
              <select aria-label="Additive" className={sel} value={additiveChoice} onChange={e=>setAdditive(e.target.value)}>
                <option value="">No additive</option>
                {formulaMixes.map(x=><option key={x.sourceId} value={x.sourceId}>{supportMark('item',x.name)}{x.name}</option>)}
              </select>
            )}
              <button type="button" className={btn} disabled={none || !vials || vials.current < 1} onClick={() => chosen && onQuickAlchemy({ mode: 'consumable', formula: chosen, ...formulaAdditive })}>Create (1 vial)</button>
              {ownsQuickBomber(actor)&&formulaItem?.category==='bomb'&&<button type="button" className={btn} disabled={none||!hasTarget||!vials?.current} onClick={()=>chosen&&onQuickBomber({mode:'consumable',formula:chosen,...formulaAdditive})}>Create &amp; throw (1◆, 1 vial)</button>}
              {slam&&formulaItem?.category==='bomb'&&<button type="button" className={btn} disabled={actionsRemaining<slamCost||!hasTarget||!vials?.current} onClick={()=>chosen&&slam({mode:'consumable',formula:chosen,...formulaAdditive},combine)}>Longshanks Slam · formula ({slamCost}◆, 1 vial)</button>}
              {helper&&<button type="button" className={btn} disabled={!vials?.current} onClick={()=>chosen&&onQuickAlchemy({mode:'consumable',formula:chosen,...formulaAdditive},helper.id)}>Lab Assistant · Create (1◆, 1 vial)</button>}
            </div>
          )}
          {(actor.consumables??[]).filter(i=>quickBombDraw(actor,i)).map(i=><button key={i.id} type="button" className={btn} disabled={none||!hasTarget} onClick={()=>onDrawBomb(i.id)}>Draw &amp; throw {i.name} (1◆)</button>)}
          {owns(actor, 'Improvise Admixture') && vials && (
            <button type="button" className={btn} disabled={none || vials.current >= vials.max || Boolean(actor.daily?.improviseAdmixtureUsed)} onClick={onImproviseAdmixture}>
              Improvise Admixture{actor.daily?.improviseAdmixtureUsed ? ' (used today)' : ''}
            </button>
          )}
          {healVials.map(v => (
            <button key={v.id} type="button" className={btn} disabled={none} onClick={() => onVialHeal(v.id)}>Heal with {v.name}</button>
          ))}
          <div className="text-[10px] text-[#9CA3AF]">Throw bombs and vials from Tactics (Supplies &amp; Consumables). A Quick Vial is potent until the end of this turn.</div>
        </div>
      )}
      {tincture&&<div className="px-2.5 py-2 rounded-lg bg-[#11141B] border border-[#62C38E]/30 text-xs space-y-1.5">
        <div>Quick Tincture (1◆) · vials {vials?.current??0}/{vials?.max??0}</div>
        {tinctures.map(f=>{
          const item=bestTinctureForFormula(f,actor.level);
          const skills=creationMutagenSkillChoices(item?.equipmentSourceId);
          const energy=!!energyProfile(item?.equipmentSourceId);
          const choiceKey=actor.id+':'+item?.equipmentSourceId;
          const selected=tinctureChoices[choiceKey]??'';
          return <div key={f} className="flex flex-wrap gap-1">
            {skills&&<select aria-label={f+' skill'} className={sel} value={selected} onChange={e=>setTinctureChoices(p=>({...p,[choiceKey]:e.target.value}))}><option value="">Select skill</option>{skills.map(s=><option key={s.key} value={s.key}>{s.key}</option>)}</select>}
            {energy&&<select aria-label={f+' energy'} className={sel} value={selected} onChange={e=>setTinctureChoices(p=>({...p,[choiceKey]:e.target.value}))}><option value="">Select energy</option>{ENERGY_TYPES.map(t=><option key={t} value={t}>{t}</option>)}</select>}
            <button type="button" className={btn} disabled={none||!vials?.current||!!(skills||energy)&&!selected} onClick={()=>onQuickAlchemy({mode:'tincture',formula:f,...(skills?{mutagenSkill:selected}:{}),...(energy?{energy:selected}:{})})}>{f} (1 vial)</button>
          </div>;
        })}
        {!tinctures.length&&<div>Choose an implemented elixir formula in the formula book.</div>}
        <div className="text-[10px] text-[#9CA3AF]">Tinctures expire at the end of this turn.</div>
      </div>}
      {mystery && (
        <div className="px-2.5 py-2 rounded-lg bg-[#11141B] border border-[#9DB4FF]/30 text-xs space-y-1.5" data-testid="oracle-curse-panel">
          <div className="font-semibold text-[#F3F4F6]">
            {mystery} curse · cursebound <span className="font-mono text-[#9DB4FF]">{cb}/{cbMax}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {onMeddlingFutures && owns(actor, 'Meddling Futures') && <button type="button" className={btn} disabled={cb >= cbMax || actor.conditions.some(c => c.name === 'Meddling Futures')} onClick={onMeddlingFutures}>Meddling Futures{(() => { const s = actor.conditions.find(c => c.name === 'Meddling Futures')?.value; return s ? ` (${['Warrior', 'Adept', 'Sage', 'Wanderer'][s - 1]} guides you)` : ''; })()}</button>}
            {onForetellHarm && owns(actor, 'Foretell Harm') && <button type="button" className={btn} disabled={cb >= cbMax || !hasTarget || actor.mostRecentAction?.kind !== 'spell-cast' || actor.mostRecentAction.cantrip || !(actor.mostRecentAction.damageTypes ?? []).some(t => t !== 'healing' && t !== 'vitality-heal')} onClick={onForetellHarm}>Foretell Harm (free)</button>}
            {owns(actor, 'Nudge the Scales') && <button type="button" className={btn} disabled={none || cb >= cbMax} onClick={onNudgeTheScales}>Nudge the Scales</button>}
            {onTranceOfCelerity && owns(actor, 'Trance of Celerity') && <button type="button" className={btn} disabled={none || cb >= cbMax} onClick={onTranceOfCelerity}>Trance of Celerity (1◆)</button>}
            {owns(actor, 'Whispers of Weakness') && <button type="button" className={btn} disabled={none || cb >= cbMax || !hasTarget} onClick={onWhispersOfWeakness}>Whispers of Weakness</button>}
          </div>
          <div className="text-[10px] text-[#9CA3AF]">Cursebound abilities raise your curse; Refocus lowers it by 1.</div>
        </div>
      )}
    </div>
  );
};
