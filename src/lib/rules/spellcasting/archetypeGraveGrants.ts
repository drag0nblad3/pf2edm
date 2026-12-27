import type {CharacterSheet,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {archetypeThrallCaster,exactNecromancerArchetypeFeat,NECROMANCER_DEDICATION} from '../integration/archetypeThrallAuthority';
import {lookupCompendiumSpell,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {resolveArchetypeGraveSpell} from '../../necromancerGraveSpells';

const grants=[
 {name:'Necrotic Bomber',id:'feats:61O9rBu1K0sfBfLT',spell:'Necrotic Bomb',spellId:'spells:cg1l2AxBenLU6JFE',cantrip:false},
 {name:'Thrall Charger',id:'feats:PT6imYPpKkpB2PKB',spell:'Thrall Charge',spellId:'spells:NWDTNTpfPEc821pu',cantrip:true},
] as const;
type Owner={level:number;className?:string;feats?:readonly ImportedFeat[];spellcasters?:readonly SpellcasterProfile[]};
export function isArchetypeGraveGrant(feat:CompendiumFeat){
 return grants.some(g=>g.id===feat.sourceId||g.name===feat.n&&feat.t.includes('archetype'));
}
function authorized(owner:Owner,id:string|undefined){
 const grant=grants.find(g=>g.spellId===id),caster=archetypeThrallCaster(owner);
 if(!grant||!caster)return;
 const root=exactNecromancerArchetypeFeat(owner,'Necromancer Dedication',NECROMANCER_DEDICATION,2);
 const acquired=exactNecromancerArchetypeFeat(owner,grant.name,grant.id,4);
 if(!root||!acquired||root.slot===acquired.slot||root.level>=acquired.level)return;
 const source=lookupCompendiumSpell(grant.spell);
 if(!source||source.sourceId!==grant.spellId||isDniCompendiumSpell(source))return;
 return {grant,caster};
}
export function archetypeGraveCasterIndex(owner:Owner,spell:SpellEntry){
 const a=authorized(owner,spell.publishedSpellSourceId);
 return a&&spell.name===a.grant.spell&&spell.isFocus&&Boolean(spell.isCantrip)===a.grant.cantrip?owner.spellcasters?.indexOf(a.caster):undefined;
}
export function refreshOwnedArchetypeGraveSpell(owner:Owner,spell:SpellEntry){
 if(archetypeGraveCasterIndex(owner,spell)===undefined)return;
 const fresh=resolveArchetypeGraveSpell(spell.publishedSpellSourceId!,owner.level);
 return fresh?{...fresh,id:spell.id}:undefined;
}
/** Grant the source spell, not the native class or its method/fascination.
 * Execution stays manual until the normal board owns thrall-targeted settlement. */
export function applyArchetypeGraveGrant(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!isArchetypeGraveGrant(feat))return after;
 const g=grants.find(g=>g.name===feat.n&&g.id===feat.sourceId&&feat.l===4);
 if(!g||isDniCompendiumFeat(feat)||before.source!=='builder'||after.source!=='builder'||before.level!==after.level||
 before.feats.some(f=>f.publishedFeatSourceId===g.id)||before.focusSpells.some(s=>s.publishedSpellSourceId===g.spellId||s.name===g.spell))return;
 const owned=authorized(after,g.spellId);
 if(!owned||archetypeThrallCaster(before)!==owned.caster)return;
 const spell=resolveArchetypeGraveSpell(g.spellId,after.level);
 if(!spell)return;
 const max=before.focusPointsMax,current=before.focusPointsCurrent;
 if(!Number.isSafeInteger(max)||max<0||max>3||!Number.isSafeInteger(current)||current<0||current>max)return;
 // Necrotic Bomber explicitly creates a pool of one only if none exists.
 const nextMax=g.cantrip?max:Math.min(3,max+1);
 return {...after,focusSpells:[...after.focusSpells,spell],focusPointsMax:nextMax,focusPointsCurrent:current+nextMax-max};
}
