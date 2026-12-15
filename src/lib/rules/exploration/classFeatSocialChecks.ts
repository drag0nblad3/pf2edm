import type {CharacterSheet,ExplorationHotspot,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';

const rows={
 deathSpeaker:{source:'feats:Olqa9St9mtKsRKN6',name:'Death Speaker',classes:['necromancer'],level:1},
 lieDetector:{source:'feats:I10dkdvL6kAnqZWA',name:'Lie Detector',classes:['investigator'],level:4},
 sacralLord:{source:'feats:wbS8f7R7KqHkwOzM',name:'Sacral Lord',classes:['champion','oracle'],level:4},
} as const;
type Owner=Pick<CharacterSheet,'id'|'className'|'level'|'feats'>;
type Binding={source:string;name:string;classes:readonly string[];level:number};
function owns(a:Owner,g:Binding){
 return a.level>=g.level&&g.classes.includes((a.className??'').trim().toLowerCase())&&!isDniFeat(g.name,g.source)&&
  a.feats.some(f=>f.category==='Class'&&f.level>=g.level&&f.level<=a.level&&
   (f.sourceLink?f.sourceLink.documentId===g.source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.source):
    f.publishedFeatSourceId===g.source||f.id===g.source));
}
const bonus=(source:string):NumericModifier=>({source,type:'circumstance',value:1});
export function senseMotiveClassFeatModifiers(a:Owner,action:string|undefined):NumericModifier[]{
 return action==='sense-motive'&&owns(a,rows.lieDetector)?[bonus(rows.lieDetector.source)]:[];
}
/** Only an authored creature target and action establish these predicates.
 * Claimed territory is an explicit actor-specific scene fact, never a
 * global feat benefit or a guess from the location name. */
export function socialClassFeatModifiers(a:Owner,h:Pick<ExplorationHotspot,'checkAction'|'targetTraits'|'claimedTerritoryOwnerIds'>,skill:SkillKey):NumericModifier[]{
 if(skill!=='diplomacy')return [];
 const tags=new Set(h.targetTraits?.map(t=>t.trim().toLowerCase())??[]);
 const impression=['make-impression','make-impression-noble','make-impression-negotiation'].includes(h.checkAction??'');
 const request=['request','request-negotiation'].includes(h.checkAction??'');
 const out:NumericModifier[]=[];
 if((impression||request)&&tags.has('undead')&&owns(a,rows.deathSpeaker))out.push(bonus(rows.deathSpeaker.source));
 if(impression&&h.claimedTerritoryOwnerIds?.includes(a.id)&&['celestial','fiend','fey','monitor','spirit'].some(t=>tags.has(t))&&owns(a,rows.sacralLord))out.push(bonus(rows.sacralLord.source));
 return out;
}
export const classFeatSocialBindings=rows;
