import type {ImportedFeat,SpellEntry} from '../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from './characterSourceFacts';
import {lookupCompendiumSpell} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const graveParent='class-features:oa47wZGEpPlVwPVz';
const fascinationParent='class-features:PGUiN4995rreH3aU';
type Grant={name:string;id:string;cantrip?:true};
const mandatory:readonly Grant[]=[
 {name:'Necrotic Bomb',id:'spells:cg1l2AxBenLU6JFE'},
 {name:'Create Thrall',id:'spells:1JaRoJvlf8EPvnnD',cantrip:true},
 {name:'Thrall Charge',id:'spells:NWDTNTpfPEc821pu',cantrip:true},
];
const fascination:Readonly<Record<string,Grant>>={
 'class-features:4Y2Bt7bvuOeptAqS':{name:'Bone Spear',id:'spells:4JXxqBXigKECcpTm'},
 'class-features:gyN8OZZ3txxIAKLf':{name:'Blood Infusion',id:'spells:tFWa3ouvMC5Zz3P0'},
 'class-features:nJLKij2UY2nxVmb9':{name:'Dead Weight',id:'spells:4kQMFyRKj5Gv13zl'},
 'class-features:qle7hjEReQK0nByC':{name:'Life Tap',id:'spells:fgmxDC2PH2TEYGKG'},
};
const allIds=new Set([...mandatory,...Object.values(fascination)].map(g=>g.id));
export const isGraveSpell=(spell:Pick<SpellEntry,'publishedSpellSourceId'>)=>allIds.has(spell.publishedSpellSourceId??'');
/** Keep the actual spell identities and free cantrips separate from the dirge.
 * Thrall target/consumption and creation are not generic spell targeting.
 * These acquisitions stay manual until the owning thrall lifecycle is wired. */
function resolveGrant(g:Grant,level:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(g.name);
 if(!hit||hit.sourceId!==g.id||hit.r!==(g.cantrip?0:1)||!hit.t.includes('necromancer')||
   (g.cantrip?!hit.t.includes('cantrip'):!hit.fo))return;
 const spell=resolveSpellEntry(g.name,g.cantrip?0:Math.ceil(level/2),'focus',level,true);
 if(spell.publishedSpellSourceId&&spell.publishedSpellSourceId!==g.id)return;
 // A grave cantrip is an explicit exception to ordinary focus-spell
 // identity admission: the source has cantrip/necromancer, not focus.
 // The caller has already established the exact class grant and source ID.
 return {...spell,publishedSpellSourceId:g.id,sourceBook:hit.src,traits:hit.t,description:hit.d,rank:g.cantrip?0:Math.ceil(level/2),tradition:'focus',isCantrip:!!g.cantrip,isFocus:true,manualOnly:true,ruleStatus:'resolved'};
}
export function necromancerGraveSpells(level:number,feats:readonly ImportedFeat[]):SpellEntry[]{
 if(characterSourceRevision!==revision||!Number.isInteger(level)||level<1)return [];
 const requirements=classLevelFeatureRequirements('Necromancer',1);
 const parent=requirements?.find(g=>g.sourceId===graveParent),choice=requirements?.find(g=>g.sourceId===fascinationParent);
 if(!parent||!choice||!feats.some(f=>f.publishedFeatSourceId===graveParent&&f.level===1&&f.actions==='passive'))return [];
 const selected=Object.entries(fascination).filter(([id])=>feats.some(f=>f.id==='class-edge:'+choice.classId+':'+choice.edge+':grant:'+id&&f.publishedFeatSourceId===id&&f.level===1));
 if(selected.length!==1)return [];
 const spells=[...mandatory,selected[0][1]].map(g=>resolveGrant(g,level));
 return spells.every((s):s is SpellEntry=>!!s)?spells:[];
}
/** Only the two reviewed level-four archetype grave grants. */
export function resolveArchetypeGraveSpell(id:string,level:number):SpellEntry|undefined{
 const grant=mandatory.find(g=>g.id===id&&g.name!=='Create Thrall');
 return grant?resolveGrant(grant,level):undefined;
}
export function refreshGraveSpell(spell:SpellEntry,level:number):SpellEntry|undefined{
 const grant=[...mandatory,...Object.values(fascination)].find(g=>g.id===spell.publishedSpellSourceId&&g.name===spell.name);
 const fresh=grant&&resolveGrant(grant,level);
 return fresh?{...fresh,id:spell.id}:undefined;
}
export const necromancerFocusCapacity=(spells:readonly SpellEntry[])=>Math.min(3,new Set(spells.filter(s=>s.isFocus&&!s.isCantrip&&s.rank>0).map(s=>s.publishedSpellSourceId??s.id)).size);
