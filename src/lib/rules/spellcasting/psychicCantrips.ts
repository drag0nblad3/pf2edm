import {archetypeAmps,ownsArchetypePsiCantrip} from './archetypePsychic';
import type {ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {psychicPsiNames} from './psychicAcquisition';
import {lookupCompendiumSpell,spellFromCompendium} from '../../pf2eRulesCompendium';
import {projectOwnedPsiCantrip} from '../../compendium/primitiveSpellDisplay';
type Owner={className?:string;subclass?:string;playerSubclass?:string;level?:number;feats?:readonly ImportedFeat[]};
const norm=(s:string)=>s.trim().toLowerCase();
export function isPsychicMainCaster(owner:Owner,sc:SpellcasterProfile):boolean{
 return norm(owner.className??'')==='psychic'&&sc.tradition==='occult'&&sc.castingType==='spontaneous'&&/^psychic(?:\s*\(occult\)|\s+spellcasting)?$/i.test(sc.name.trim());
}
/** Who can spend a Focus Point to amp this casting's psi cantrips. */
export const ampsPsiCantrips=(owner:Owner,sc:SpellcasterProfile):boolean=>isPsychicMainCaster(owner,sc)||archetypeAmps(owner,sc);
export function ownsPsiCantrip(owner:Owner,sc:SpellcasterProfile,spell:SpellEntry):boolean{
 return ownsArchetypePsiCantrip(owner,sc,spell)||isPsychicMainCaster(owner,sc)&&spell.isCantrip===true&&psychicPsiNames(owner.playerSubclass??owner.subclass??'',owner.level??1).some(n=>norm(n)===norm(spell.name));
}
const amps:Record<string,string>={
 'telekinetic hand':'Attempt a telekinetic Shove using spell attack against Fortitude DC; apply the speed penalty and sustained movement as specified.',
 'telekinetic projectile':'Increase damage by the amp heightening; push the target 5 feet on a hit or 10 feet on a critical hit.',
 'telekinetic rend':'Resolve the two damage areas and their amped damage and critical-failure effects.',
 'detect magic':'Apply the defensive bonus against detected magical sources.',
 guidance:'You are asked when an ally in range fails a check that the bonus would turn. It also covers spell attacks, skill checks and Perception checks.',
 'glimpse weakness':'Increase the next eligible allied Strike’s precision damage to the amped amount.',
 frostbite:'Apply the amped damage and temporary HP; respect the energy-alternation rule.',
 ignition:'Apply increased range, damage, splash and persistent damage; respect energy alternation.',
 'thermal stasis':'Extend the fire and cold resistance to one minute.',
 daze:'Apply the amped mental damage, Will penalty and weakness on the appropriate save outcomes.',
 message:'The recipient can use their reaction for the amped movement.',
 'forbidden thought':'Apply stunned on a failed save in addition to the chosen forbidden action effect.',
 figment:'Apply the illusion’s amped flanking effect.',
 'imaginary weapon':'Make the two eligible attacks at the same MAP, using the amp damage.',
 'phase bolt':'Apply off-guard and the specified resistance and Hardness reduction.',
 'distortion lens':'Resolve the stationary lens and allied/enemy movement effects.'
};
/** One form of an owned cantrip, when its program runs. */
function psiFormSpell(spell:SpellEntry,form:'Psi'|'Amp'|'Homing Beacon',rank:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(`${spell.name} (${form})`);
 if(!hit?.sourceId||hit.n!==`${spell.name} (${form})`)return;
 const {id,tradition}=spell,base=spellFromCompendium(hit,{id:form==='Psi'?id:id+(form==='Amp'?'-amp':'-beacon'),name:hit.n,rank:0,tradition,isFocus:false,isCantrip:true,isInnate:false},rank);
 return projectOwnedPsiCantrip({...base,publishedSpellSourceId:hit.sourceId},hit,rank);
}
const psiRank=(level:number)=>Math.max(1,Math.ceil(level/2));
/** The Unbound Step warps space more tightly: +10 feet instead of +5. */
const compactWarp=(spell:SpellEntry):SpellEntry=>({...spell,manualOnly:false,conditionApplied:{name:'Warp Step',value:10,durationRounds:1,expiresAt:'end'}});
const lentShield=(spell:SpellEntry):SpellEntry=>({...spell,targetType:'singleAlly',rangeFt:30,manualOnly:false});
export function psiBaseSpell(spell:SpellEntry,level=1):SpellEntry{
 const hit=lookupCompendiumSpell(spell.name),rank=psiRank(level);
 const native=psiFormSpell(spell,'Psi',rank)??(hit&&projectOwnedPsiCantrip({...spell,publishedSpellSourceId:spell.publishedSpellSourceId??hit.sourceId},hit,rank));
 if(native)return native;
 // The self-condition owner raises the shield, on the psychic or an ally within 30 feet.
 if(norm(spell.name)==='shield')return lentShield(spell);
 if(norm(spell.name)==='warp step')return compactWarp(spell);
 return {...spell,manualOnly:true};
}
export interface PsiAmpFeat {key:string;label:string;spell:SpellEntry;balm?:true}
/** The amps a feat offers in place of the cantrip's own. */
export function psiAmpFeats(owner:Owner,spell:SpellEntry,level:number):PsiAmpFeat[]{
 const owns=(name:string,from=4)=>!!owner.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name&&f.level<=level)&&level>=from;
 const beacon=owns('homing beacon')?psiFormSpell(spell,'Homing Beacon',psiRank(level)):undefined,warps=owns('warp space',2),base=owns('mental balm')||warps?psiBaseSpell(spell,level):undefined;
 return [...(beacon?[{key:'beacon',label:'Homing Beacon',spell:beacon}]:[]),
  ...(base&&owns('mental balm')&&!base.manualOnly&&(base.targetType==='self'||base.targetType==='singleAlly')?[{key:'balm',label:'Mental Balm',spell:base,balm:true as const}]:[]),
  ...(base&&warps&&!base.manualOnly&&base.rangeFt>0&&!['self','emanation','aoeCone','aoeLine'].includes(base.targetType)?[{key:'warp',label:'Warp Space',spell:{...base,warpSpace:true as const}}]:[])];
}
export function psiAmpSpell(spell:SpellEntry,level=1):SpellEntry{
 const name=norm(spell.name),rank=psiRank(level);
 const native=psiFormSpell(spell,'Amp',rank);
 if(native)return native;
 if(name==='shield')return {...lentShield(spell),id:spell.id+'-amp',name:'Shield (Amp)'};
 if(name==='warp step')return {...compactWarp(spell),id:spell.id+'-amp',name:'Warp Step (Amp)',actions:1};
 if(name==='daze'){
  const steps=Math.floor((rank-1)/2),weakness=(value:number)=>({name:'Daze Weakness' as const,value,durationRounds:1,expiresOn:'target' as const,expiresAt:'end' as const});
  return {...spell,id:spell.id+'-amp',name:'Daze (Amp)',actions:2,targetType:'singleEnemy',rangeFt:120,saveType:'will',traits:['cantrip','concentrate','manipulate','mental','nonlethal'],damageFormula:1+2*steps+'d10',damageComponents:undefined,damageType:'mental',isSpellAttack:undefined,conditionApplied:undefined,compiledEffect:undefined,castVariants:undefined,rankProfiles:undefined,saveImmunity:undefined,manualOnly:false,ruleStatus:'automated',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[weakness(1+steps)]},criticalFailure:{damageMultiplier:2,conditions:[weakness(3+steps),{name:'Stunned',value:1}]}},description:`Basic Will against ${1+2*steps}d10 mental. Failure: weakness ${1+steps} to mental and −1 status to Will until end of next turn; critical failure: weakness ${3+steps} and Stunned 1. Weakness applies before damage.`};
 }
 return {...spell,id:spell.id+'-amp',name:spell.name+' (Amp)',actions:name==='guidance'?'reaction':spell.actions,castVariants:undefined,rankProfiles:undefined,manualOnly:true,
 description:'Spend 1 Focus Point. '+(amps[name]??'Apply the published amp.')+' Base spell: '+spell.description};
}
/** Ancestral Mind (psychic 1): innate spells from an ancestry feat or heritage are cast as occult,
 * with the psychic's own attribute when that is better than Charisma. */
export function withAncestralMind(owner:Owner&{heritage?:string},casters:SpellcasterProfile[]):SpellcasterProfile[]{
 const own=casters.find(sc=>isPsychicMainCaster(owner,sc));
 if(!own||!owner.feats?.some(f=>f.category==='Class'&&f.publishedFeatSourceId==='feats:PGi1EtcZMolnNA1M'))return casters;
 const sources=new Set([owner.heritage,...owner.feats.filter(f=>f.category==='Ancestry').map(f=>f.name)].map(n=>norm(n??'')+' (innate)'));
 return casters.map(sc=>sc.castingType!=='innate'||!sources.has(norm(sc.name))?sc:
  {...sc,tradition:'occult' as const,...(own.attackBonus>sc.attackBonus?{ability:own.ability,attackBonus:own.attackBonus,spellDC:own.spellDC}:{})});
}
