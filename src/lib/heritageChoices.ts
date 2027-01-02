import {ancestryIdentity,heritageSourceFacts} from './characterSourceFacts';
import {listCompendiumFeats,normalizeRulesName} from './pf2eRulesCompendium';
import {isDniFeat} from './compendium/contentDni';
import sourceFacts from '../data/compendium/character-source-facts.json';
import {TERRAIN_SPECIALTIES} from '../data/characterBuilder/craftSpecialties';
import type {SkillKey} from '../types/pf2e';

export interface HeritageOption {value:string;label:string}
/** The answers of a heritage's published ChoiceSet, with the printed name of
 * each. Listed only when every answer changes something in play. */
const answers:Readonly<Record<string,{prompt:string;options:readonly HeritageOption[]}>>={
 'heritages:8Uw1E3L2Mgo6PxwB':{prompt:'Kijimuna Gnome — benefit',options:[{value:'climb',label:'Climb any banyan (Combat Climber, better Climbs)'},{value:'swim',label:'Catch any fish (swim Speed 15 feet)'}]},
 'heritages:dbj1cbkYeAAdkDSM':{prompt:'Elementheart Kobold — elemental benefactor',options:[{value:'cold',label:'Air (cold resistance)'},{value:'electricity',label:'Earth (electricity resistance)'},{value:'fire',label:'Fire (fire resistance)'},{value:'sonic',label:'Metal (sonic resistance)'},{value:'acid',label:'Water (acid resistance)'},{value:'poison',label:'Wood (poison resistance)'}]},
 'heritages:k4AU5tjtngDOIqrB':{prompt:'Deep Fetchling — resistance',options:[{value:'cold',label:'Cold'},{value:'void',label:'Void'}]},
 'heritages:cKgxEWnRVazFPi3M':{prompt:'Tsukumogami Poppet — body',options:[{value:'fire',label:'Wood or cloth (weakness to fire)'},{value:'electricity',label:'Metal (weakness to electricity)'},{value:'cold',label:'Ceramic (weakness to cold)'}]},
 'heritages:nlhVoQDfLKYM3j1l':{prompt:'Swimming Animal — way of life',options:[{value:'aquatic',label:'Aquatic (breathes water, swim Speed 30 feet)'},{value:'water-dwelling',label:'Water-dwelling (swim and land Speed 20 feet)'}]},
 'heritages:wB8xiQB4RDbzOOvR':{prompt:'Monstrous Skeleton — unarmed attack',options:[{value:'claw',label:'Claw (1d6 slashing)'},{value:'horn',label:'Horn (1d6 piercing)'},{value:'tail',label:'Tail (1d6 bludgeoning)'},{value:'wing',label:'Wing (1d6 bludgeoning)'}]},
 'heritages:3aKeX3q9hRdxgP1J':{prompt:'Mottle-Coat Centaur — home terrain',options:[{value:'arctic',label:'Arctic'},{value:'desert',label:'Desert'},{value:'forest',label:'Forest'},{value:'mountain',label:'Mountain'},{value:'plain',label:'Plains'},{value:'swamp',label:'Swamp'}]},
 'heritages:HAo0S8ysFipf6S2B':{prompt:'Roaming Minotaur — Terrain Expertise',options:TERRAIN_SPECIALTIES.map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}))},
 'heritages:0Iv6LfT3UEt8taj5':{prompt:'Warden Human — benefit',options:[{value:'hp',label:'4 more maximum Hit Points'},{value:'fortitude',label:'Expert in Fortitude saves'},{value:'armor',label:'Trained in medium armor'}]},
};
/** Heritages that give one feat of the player's choice. */
const oldBlood='heritages:PbXqlzRdQbKLQx1R',steadfast='heritages:5gqcEsJ4gkE6W5jj',nascent='heritages:pJ395g22dKNoufIK';
const feats:Readonly<Record<string,readonly string[]>>={[oldBlood]:['Courtly Graces','Streetwise'],[steadfast]:['Everyday Form','Teakettle Form']};
const kijimuna='heritages:8Uw1E3L2Mgo6PxwB';

/** Without an ancestry, the one heritage of that name. */
const heritageId=(ancestry:string|undefined,heritage:string)=>{
 if(ancestry!==undefined)return heritageSourceFacts(ancestry,heritage)?.id??'';
 const named=sourceFacts.heritages.filter(h=>ancestryIdentity(h.name)===ancestryIdentity(heritage));
 return named.length===1?named[0].id:'';
};
const featOptions=(id:string):readonly string[]=>id===nascent
 // The two with a prerequisite need another kashrishi heritage.
 ?listCompendiumFeats(f=>f.l===1&&f.t.includes('kashrishi')&&!f.pre&&!isDniFeat(f.n,f.sourceId)).map(f=>f.n).sort()
 :feats[id]??[];
/** What the builder asks for this heritage; undefined when it has no choice. */
export function heritageChoice(ancestry:string|undefined,heritage:string,owned:readonly string[]=[]):{prompt:string;options:readonly HeritageOption[]}|undefined{
 const id=heritageId(ancestry,heritage);
 if(answers[id])return answers[id];
 const taken=new Set(owned.map(normalizeRulesName)),names=featOptions(id);
 return names.length?{prompt:heritage+' — bonus feat',options:names.filter(n=>!taken.has(normalizeRulesName(n))).map(n=>({value:n,label:n}))}:undefined;
}
/** The saved answer, while the heritage still offers it. */
export function heritageAnswer(ancestry:string|undefined,heritage:string,saved:string|undefined):string|undefined{
 return heritageChoice(ancestry,heritage)?.options.find(o=>o.value===saved)?.value;
}
/** The feat that answer gives, and the category it is owned under. */
export function chosenHeritageFeat(ancestry:string,heritage:string,saved:string|undefined):{name:string;category:'Ancestry'|'Feature'|'Skill'}|undefined{
 const id=heritageId(ancestry,heritage),answer=heritageAnswer(ancestry,heritage,saved);
 if(id==='heritages:HAo0S8ysFipf6S2B')return answer?{name:'Terrain Expertise ('+answer+')',category:'Skill'}:undefined;
 if(id===kijimuna)return answer==='climb'?{name:'Combat Climber',category:'Feature'}:undefined;
 return answer&&featOptions(id).includes(answer)?{name:answer,category:id===oldBlood?'Feature':'Ancestry'}:undefined;
}
/** Traits and land Speed that the answer gives. */
export function chosenHeritageTraits(ancestry:string,heritage:string,saved:string|undefined):string[]{
 return ancestryIdentity(ancestry)==='awakened animal'&&heritageAnswer(ancestry,heritage,saved)==='aquatic'?['aquatic']:[];
}
export function chosenHeritageLandSpeed(ancestry:string,heritage:string,saved:string|undefined,base:number):number{
 return heritageAnswer(ancestry,heritage,saved)==='water-dwelling'?20:base;
}

/** Heritages that train one skill of the player's choice, and whether it
 * becomes expert at level 5. */
const skillHeritages:Readonly<Record<string,{options?:readonly SkillKey[];expertAt5:boolean}>>={
 'heritages:zVf0Hlp5xG0Q7kmc':{expertAt5:true}, // Skilled Human
 'heritages:CMf0qluB0LXWReew':{expertAt5:true}, // Ancient Ash
 'heritages:MNeg7vI854rB6fmz':{options:['acrobatics','crafting','performance'],expertAt5:false}, // Waning Moon Sarangay
};
export const heritageSkillChoice=(ancestry:string,heritage:string)=>skillHeritages[heritageId(ancestry,heritage)] as typeof skillHeritages[string]|undefined;

/** Warden Human (heritages:0Iv6LfT3UEt8taj5): the benefit picked for it. */
export function wardenBenefit(ancestry:string,heritage:string,saved:string|undefined):'hp'|'fortitude'|'armor'|undefined{
 return saved&&heritageId(ancestry,heritage)==='heritages:0Iv6LfT3UEt8taj5'?heritageAnswer(ancestry,heritage,saved) as 'hp'|'fortitude'|'armor'|undefined:undefined;
}
/** Feats that a heritage gives at 1st level and keep their own category: Fleet and one more for an
 * Ambitious Human of the four printed classes, and a skill feat whose terrain is printed. */
const TERRAIN_GIFTS:Readonly<Record<string,string>>={
 'heritages:wn4EbYk1QN3tyFhh':'Terrain Expertise (underground)', // Deep Orc
 'heritages:tYrb9KOv1etjE5wK':'Terrain Stalker (rubble)', // Stalker Minotaur
};
const AMBITIONS:Readonly<Record<string,{name:string;category:'Class'|'General'}>>={
 Barbarian:{name:'Raging Intimidation',category:'Class'},Bard:{name:'Well-Versed',category:'Class'},Monk:{name:'Toughness',category:'General'},Sorcerer:{name:'Cantrip Expansion',category:'Class'},
};
export function heritageStartingFeats(ancestry:string,heritage:string,className:string):{name:string;category:'Class'|'General'|'Skill'}[]{
 const id=heritageId(ancestry,heritage);
 if(TERRAIN_GIFTS[id])return [{name:TERRAIN_GIFTS[id],category:'Skill'}];
 return id==='heritages:qiYOFL32pzWFJcDG'?[{name:'Fleet',category:'General'},...(AMBITIONS[className]?[AMBITIONS[className]]:[])]:[];
}
