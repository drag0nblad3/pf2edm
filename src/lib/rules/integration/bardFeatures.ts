import type { Combatant, ImportedFeat, ProficiencyRank, SkillKey } from '../../../types/pf2e';
import type { NumericModifier } from '../resolution/modifiers';
import { inheritedEffectSaveModifiers } from '../imports/inheritedCheckEffects';

type BardOwner={level:number;className?:string;feats?:readonly (Pick<ImportedFeat,'name'|'level'|'category'|'sourceBook'>&Partial<Pick<ImportedFeat,'id'|'sourceLink'|'actions'>>)[]};
export function ownsBardFeat(owner:BardOwner,name:string):boolean{
 return owner.className?.trim().toLowerCase()==='bard'&&
  !!owner.feats?.some(f=>f.name.trim().toLowerCase()===name.toLowerCase()&&
    (f.category==='Class'||f.category==='Feature')&&f.level>=1&&f.level<=owner.level&&
    (!f.sourceBook||/^(player core|pathfinder player core|core rulebook|pathfinder core rulebook)$/i.test(f.sourceBook)));
}
/** Player Core: Well-Versed is a single typed bonus on actual saves only. */
export function wellVersedModifiers(owner:BardOwner,traits?:readonly string[]):NumericModifier[]{
 if(owner.className?.trim().toLowerCase()!=='bard')return [];
 const feats=owner.feats?.filter(f=>(f.category==='Class'||f.category==='Feature')&&f.level>=1&&f.level<=owner.level)
   .map((f,i)=>({...f,id:f.id??'compat:'+i,
     // The pre-remaster compatibility helper accepted these book aliases.
     sourceBook:/^(pathfinder )?core rulebook$/i.test(f.sourceBook??'')?'Pathfinder Player Core':f.sourceBook}));
 return inheritedEffectSaveModifiers({id:'compat:bard',level:owner.level,feats},'will',traits,
   new Set(['feats:iX5HEqRImhKzfPR2/rule:0'])).candidates;
}
/** Do not substitute Performance for Feint, Lie, Request or other actions. */
export function bardSkillForAction(owner:BardOwner,action:string,ordinary:SkillKey,choosePerformance:boolean):SkillKey{
 return choosePerformance&&ownsBardFeat(owner,'Versatile Performance')&&
 ((action==='demoralize'&&ordinary==='intimidation')||(action==='make-an-impression'&&ordinary==='diplomacy')||(action==='impersonate'&&ordinary==='deception'))
 ?'performance':ordinary;
}
export function versatilePrerequisiteRank(skill:SkillKey,rank:ProficiencyRank,performance:ProficiencyRank,enabled:boolean):ProficiencyRank{
 return enabled&&['deception','diplomacy','intimidation'].includes(skill)?Math.max(rank,performance) as ProficiencyRank:rank;
}
export function bardicLoreModifier(actor:Combatant):number|undefined{
 if(!ownsBardFeat(actor,'Bardic Lore'))return;
 const lore=actor.lores?.find(l=>l.name.trim().toLowerCase()==='bardic lore');
 if(!lore||!Number.isFinite(lore.modifier))return;
 return lore.modifier;
}
