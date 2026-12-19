import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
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
const bamboozling={source:'feats:3z786H8IQzEqtSpq',name:'Bamboozling Performance',className:'bard',level:1};
type BamboozlingOwner=Parameters<typeof ownsReviewedClassFeat>[0]&Partial<Pick<Combatant,'playerSubclass'|'playerSpecials'|'skills'|'skillRanks'>>;
export function ownsBamboozlingPerformance(owner:BamboozlingOwner):boolean{
 return ownsBardMuseFeat(owner,bamboozling)&&[owner.playerSubclass,...(owner.playerSpecials??[])].some(s=>/\btrickster\b/i.test(s??''));
}
/** Existing automatic combat actions prefer the higher recorded statistic;
 * do not substitute on Assurance or on unrelated Deception checks. */
export function bestBamboozlingSkill(owner:BamboozlingOwner,action:string,ordinary:SkillKey):SkillKey{
 if(ordinary!=='deception'||!['feint','basic:feint','create-a-diversion','basic:create-a-diversion'].includes(action)||!ownsBamboozlingPerformance(owner))return ordinary;
 const p=owner.skills?.performance,d=owner.skills?.deception;
 if(typeof p!=='number'||!Number.isFinite(p)||action.endsWith('feint')&&(owner.skillRanks?.performance??0)<2)return ordinary;
 return typeof d!=='number'||p>d||action.endsWith('feint')&&(owner.skillRanks?.deception??0)<2?'performance':ordinary;
}
/** Only explicitly authorized substitutions. */
export function bardSkillForAction(owner:BardOwner,action:string,ordinary:SkillKey,choosePerformance:boolean):SkillKey{
 if(choosePerformance&&ordinary==='deception'&&['feint','create-a-diversion','impersonate','lie'].includes(action)&&ownsBamboozlingPerformance(owner as BamboozlingOwner))return 'performance';
 if(choosePerformance&&action==='demoralize'&&ordinary==='intimidation'&&canPerformanceDemoralize(owner))return 'performance';
 return choosePerformance&&ownsBardFeat(owner,'Versatile Performance')&&
 ((action==='make-an-impression'&&ordinary==='diplomacy')||(action==='impersonate'&&ordinary==='deception'))
 ?'performance':ordinary;
}
/** Authored campaign checks establish the actual social action before
 * offering Performance. Use source-aware ownership for this route, including
 * unambiguous old acquisitions, but never a conflicting published identity. */
// Native muse grants are persisted as Feature acquisitions, while selected
// Bard feats use Class. Both retain their published feat identity.
function ownsBardMuseFeat(owner:BamboozlingOwner,binding:Parameters<typeof ownsReviewedClassFeat>[1]):boolean{
 const feats=owner.feats?.map(f=>f.category==='Feature'&&f.name.trim().toLowerCase()===binding.name.toLowerCase()?{...f,category:'Class' as const}:f);
 return ownsReviewedClassFeat({...owner,feats},binding,true);
}
export function ownsBardicLore(owner:BamboozlingOwner):boolean{
 return ownsBardMuseFeat(owner,{source:'feats:uVXEZblPRuCyPRua',name:'Bardic Lore',className:'bard',level:1});
}
export function bardAuthoredPerformance(owner:BamboozlingOwner,action:string,ordinary:SkillKey):boolean{
 const versatile={source:'feats:jBp91q4uzwd4FeSX',name:'Versatile Performance',className:'bard',level:1};
 if(ordinary==='deception'&&['impersonate','lie'].includes(action)&&ownsBamboozlingPerformance(owner))return true;
 return ((action==='make-an-impression'&&ordinary==='diplomacy')||(action==='impersonate'&&ordinary==='deception'))&&ownsBardMuseFeat(owner,versatile);
}
export function bardicLoreModifier(actor:Combatant):number|undefined{
 if(!ownsBardicLore(actor))return;
 const lore=actor.lores?.find(l=>l.name.trim().toLowerCase()==='bardic lore');
 if(!lore||!Number.isFinite(lore.modifier))return;
 return lore.modifier+(actor.skillRanks?.occultism===8&&lore.profRank===2?2:0);
}
