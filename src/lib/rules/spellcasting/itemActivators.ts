import type {CharacterSheet,Combatant,SpellcasterProfile} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {impulseAttackModifier} from '../integration/dedicationCombatEffects';
import {knownKineticElements} from '../../playerRules';

/** Feats that let a character without the spell's tradition cast from scrolls and
 * wands with class statistics: Scroll Thaumaturgy and Kinetic Activation. Each is a
 * casting profile without spells or slots, there only for the length of a fight. */
type Owner=Pick<Combatant,'feats'|'level'|'className'|'classDC'|'conMod'|'playerSubclass'|'playerSpecials'|'side'>&Partial<Combatant>;
const scrollThaumaturgy={source:'feats:sf73K6f8xlfhHS1n',name:'Scroll Thaumaturgy',className:'thaumaturge',level:1};
const kineticActivation={source:'feats:NV9H39kbkbjhAK6X',name:'Kinetic Activation',className:'kineticist',level:2};
export const ownsScrollThaumaturgy=(a:Partial<Combatant>)=>ownsReviewedClassFeat(a as Combatant,scrollThaumaturgy,true);
const profile=(name:string,ability:'cha'|'con',spellDC:number,attackBonus:number,activates:NonNullable<SpellcasterProfile['activates']>):SpellcasterProfile=>
 ({name,castingSource:'items',tradition:'innate',castingType:'innate',ability,attackBonus,spellDC,slotsMax:{},slotsUsed:{},spells:[],activates});
export function itemActivators(a:Owner):SpellcasterProfile[]{
 if(a.side!=='pc'||!Number.isSafeInteger(a.classDC))return [];
 const out:SpellcasterProfile[]=[];
 if(ownsScrollThaumaturgy(a))out.push(profile('Scroll Thaumaturgy','cha',a.classDC!,a.classDC!-10,{items:['scroll']}));
 if(ownsReviewedClassFeat(a as Combatant,kineticActivation,true)){
  const attack=impulseAttackModifier(a as Combatant),elements=knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]);
  if(attack!==undefined&&elements.length)out.push(profile('Kinetic Activation','con',a.classDC!,attack,{items:['scroll','wand'],traits:elements}));
 }
 return out;
}
/** The same profiles read from a character sheet. */
export const sheetItemActivators=(pc:CharacterSheet)=>itemActivators({side:'pc',level:pc.level,className:pc.className,classDC:pc.classDC,feats:pc.feats,conMod:pc.attributes?.con??0,playerSubclass:pc.subclass,playerSpecials:pc.specials});
/** What a fight hands back to the character sheet: its own casting only. */
export const ownCasting=(casters:readonly SpellcasterProfile[])=>casters.filter(c=>c.castingSource!=='items');
