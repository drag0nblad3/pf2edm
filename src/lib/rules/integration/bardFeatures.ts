import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type { Combatant, ImportedFeat, SkillKey } from '../../../types/pf2e';
import type { NumericModifier } from '../resolution/modifiers';
import { inheritedEffectSaveModifiers } from '../imports/inheritedCheckEffects';

type BardOwner={side?:string;skillRanks?:Partial<Record<SkillKey,number>>;level:number;className?:string;feats?:readonly (Pick<ImportedFeat,'name'|'level'|'category'|'sourceBook'>&Partial<Pick<ImportedFeat,'id'|'sourceLink'|'actions'|'publishedFeatSourceId'>>)[]};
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
   .map((f,i)=>({...f,id:f.id??'compat:'+i}));
 return inheritedEffectSaveModifiers({id:'compat:bard',level:owner.level,feats},'will',traits,
   new Set(['feats:iX5HEqRImhKzfPR2/rule:0'])).candidates.map(m=>({...m,source:'bard:well-versed'}));
}
export function canPerformanceDemoralize(owner:BardOwner):boolean{
 return ownsBardFeat(owner,'Versatile Performance')||((owner.skillRanks?.performance??0)>=4&&!!ownedArchetypeGrant({...owner,feats:owner.feats as readonly ImportedFeat[]|undefined},'fancyMoves'));
}
/** Do not substitute Performance for Feint, Lie, Request or other actions. */
export function bardSkillForAction(owner:BardOwner,action:string,ordinary:SkillKey,choosePerformance:boolean):SkillKey{
 if(choosePerformance&&action==='demoralize'&&ordinary==='intimidation'&&canPerformanceDemoralize(owner))return 'performance';
 return choosePerformance&&ownsBardFeat(owner,'Versatile Performance')&&
 ((action==='demoralize'&&ordinary==='intimidation')||(action==='make-an-impression'&&ordinary==='diplomacy')||(action==='impersonate'&&ordinary==='deception'))
 ?'performance':ordinary;
}
export function bardicLoreModifier(actor:Combatant):number|undefined{
 if(!ownsBardFeat(actor,'Bardic Lore'))return;
 const lore=actor.lores?.find(l=>l.name.trim().toLowerCase()==='bardic lore');
 if(!lore||!Number.isFinite(lore.modifier))return;
 return lore.modifier;
}
