import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry} from '../../types/pf2e';

/** Published recovery spells with straightforward existing vitality outcomes.
 * Do not guess effects from arbitrary prose or cached summaries. */
export function basicRecoverySpell(hit:CompendiumSpell|null,id:string,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean):SpellEntry|undefined{
  if(hit?.sourceId==='spells:SnjhtQYexDtNDdEg'&&rank===0&&!isFocus&&hit.r===0&&hit.a==='2'&&hit.tg==='1 dying creature'&&hit.rng==='30 feet'&&(isInnate||tradition==='divine'||tradition==='primal')){
    return {id,name:hit.n,rank:0,tradition:isInnate?'innate':tradition,isCantrip:true,isFocus:false,isInnate,actions:2,targetType:'singleAlly',rangeFt:30,traits:hit.t,description:hit.d,sourceBook:hit.src,publishedSpellSourceId:hit.sourceId,manualOnly:false,ruleStatus:'resolved'};
  }

}
