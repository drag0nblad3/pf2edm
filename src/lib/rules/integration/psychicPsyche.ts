import type {Combatant,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {effectiveSpellRank} from './spellChecks';

/** Dark Archive Remastered, Psychic class edge 4aeg4. Encounter-local
 * source-owned clocks: a spell action on the preceding own turn opens
 * a single start-of-turn free-action opportunity. */
export interface PsychicPsycheState {
 castThisTurn:boolean;
 window:boolean;
 activeTurns:number;
 recoveryTurns:number;
 /** Actions left when the psyche was unleashed: Violent Unleash must come next. */
 unleashedAtActions?:number;
 /** Conservation of Energy: what the last bound spell did. */
 energy?:'fire'|'cold';
}
const initial=():PsychicPsycheState=>({castThisTurn:false,window:false,activeTurns:0,recoveryTurns:0});
const psychic=(a:Combatant)=>a.side==='pc'&&a.className?.trim().toLowerCase()==='psychic';
const psyche=(a:Combatant)=>a.psychicPsyche??initial();
export function recordPsychicCast(a:Combatant,energy?:'fire'|'cold'):Combatant{
 return psychic(a)?{...a,psychicPsyche:{...psyche(a),castThisTurn:true,window:false,...(energy?{energy}:{})}}:a;
}
/** Psychic Rapport (psychic 1): casting a mental spell leaves the psychic attuned to others' minds until their next turn. */
export function withPsychicRapport<T extends Combatant>(a:T,traits:readonly string[]|undefined):T{
 return !acquiredClassFeat(a,'psychic','psychic rapport',1)||!traits?.some(t=>t.trim().toLowerCase()==='mental')?a:
  {...a,conditions:[...a.conditions.filter(c=>c.name!=='Psychic Rapport'),{name:'Psychic Rapport',sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]};
}
export function closePsychicWindow(a:Combatant):Combatant{
 return psychic(a)&&a.psychicPsyche?.window?{...a,psychicPsyche:{...a.psychicPsyche,window:false}}:a;
}
/** Its benefit lasts as long as the psyche stays unleashed. */
export const PSI_STRIKES='feats:uisI6b7Ua5zSHDwj';
const backlashSource='psychic:unleash-psyche';
function backlash(a:Combatant):Combatant{
 const p=psyche(a);
 return {...a,psychicPsyche:{...p,activeTurns:0,window:false,recoveryTurns:2},
  conditions:[...a.conditions.filter(c=>c.sourceId!==backlashSource&&c.applicationId!==PSI_STRIKES),{name:'Stupefied',value:1,sourceId:backlashSource,durationRounds:2,expiresOnId:a.id,expiresAt:'start'}]};
}
export function reconcilePsychicUnconscious(a:Combatant):Combatant{
 return psychic(a)&&psyche(a).activeTurns>0&&(hasCondition(a,'Unconscious')||a.defeated)?backlash(a):a;
}
export function startPsychicTurn(a:Combatant):Combatant{
 if(!psychic(a))return a;
 const p=psyche(a);
 if(p.activeTurns===1||p.activeTurns>0&&(hasCondition(a,'Unconscious')||a.defeated))
   return backlash({...a,psychicPsyche:{...p,castThisTurn:false}});
 const next={...p,activeTurns:Math.max(0,p.activeTurns-1),recoveryTurns:Math.max(0,p.recoveryTurns-1),castThisTurn:false,window:false};
 next.window=p.castThisTurn&&!next.activeTurns&&!next.recoveryTurns&&!cannotAct(a)&&!hasCondition(a,'Stupefied');
 return {...a,psychicPsyche:next};
}
export function canUnleashPsyche(a:Combatant):boolean{
 const p=psyche(a);
 return psychic(a)&&p.window&&!p.activeTurns&&!p.recoveryTurns&&!cannotAct(a)&&!hasCondition(a,'Stupefied')&&!hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing');
}
/** Whether unleashing the psyche was the last thing they did. */
export const justUnleashed=(a:Pick<Combatant,'psychicPsyche'|'actionsRemaining'>):boolean=>a.psychicPsyche?.activeTurns===2&&a.psychicPsyche.unleashedAtActions===a.actionsRemaining;
export function unleashPsyche(a:Combatant):Combatant{
 return canUnleashPsyche(a)?{...a,psychicPsyche:{...psyche(a),activeTurns:2,window:false,unleashedAtActions:a.actionsRemaining}}:a;
}
export function psycheDamageBonus(a:Combatant,spell:SpellEntry,kind:string|undefined,caster:SpellcasterProfile|undefined):number{
 if(!psychic(a)||!psyche(a).activeTurns||hasCondition(a,'Unconscious')||a.defeated||spell.manualOnly||
    !caster||caster.tradition!=='occult'||caster.castingType!=='spontaneous'||
    !/^psychic(?:\s*\(occult\)|\s+spellcasting)?$/i.test(caster.name.trim())||
    !['cantrip','spontaneous'].includes(kind??'')||spell.isInnate||spell.isFocus||
    (!spell.damageFormula&&!spell.damageComponents?.length))return 0;
 const rank=effectiveSpellRank(spell,a.level);
 return Number.isSafeInteger(rank)&&rank>=1&&rank<=10?2*rank:0;
}
