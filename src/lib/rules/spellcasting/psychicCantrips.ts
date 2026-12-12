import {ownsArchetypePsiCantrip} from './archetypePsychic';
import type {ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {psychicPsiNames} from './psychicAcquisition';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {projectOwnedPsiAttack,projectOwnedPsiDefense} from '../../compendium/primitiveSpellDisplay';
type Owner={className?:string;subclass?:string;playerSubclass?:string;level?:number;feats?:readonly ImportedFeat[]};
const norm=(s:string)=>s.trim().toLowerCase();
export function isPsychicMainCaster(owner:Owner,sc:SpellcasterProfile):boolean{
 return norm(owner.className??'')==='psychic'&&sc.tradition==='occult'&&sc.castingType==='spontaneous'&&/^psychic(?:\s*\(occult\)|\s+spellcasting)?$/i.test(sc.name.trim());
}
export function ownsPsiCantrip(owner:Owner,sc:SpellcasterProfile,spell:SpellEntry):boolean{
 return ownsArchetypePsiCantrip(owner,sc,spell)||isPsychicMainCaster(owner,sc)&&spell.isCantrip===true&&psychicPsiNames(owner.playerSubclass??owner.subclass??'',owner.level??1).some(n=>norm(n)===norm(spell.name));
}
const ranges:Record<string,number>={'telekinetic projectile':60,daze:120,guidance:120};
const amps:Record<string,string>={
 'telekinetic hand':'Attempt a telekinetic Shove using spell attack against Fortitude DC; apply the speed penalty and sustained movement as specified.',
 'telekinetic projectile':'Increase damage by the amp heightening; push the target 5 feet on a hit or 10 feet on a critical hit.',
 'telekinetic rend':'Resolve the two damage areas and their amped damage and critical-failure effects.',
 'detect magic':'Apply the defensive bonus against detected magical sources.',
 guidance:'Reaction: when an eligible ally narrowly fails a check, apply the bonus and immunity.',
 'glimpse weakness':'Increase the next eligible allied Strike’s precision damage to the amped amount.',
 frostbite:'Apply the amped damage and temporary HP; respect the energy-alternation rule.',
 ignition:'Apply increased range, damage, splash and persistent damage; respect energy alternation.',
 'thermal stasis':'Extend the fire and cold resistance to one minute.',
 daze:'Apply the amped mental damage, Will penalty and weakness on the appropriate save outcomes.',
 message:'The recipient can use their reaction for the amped movement.',
 'forbidden thought':'Apply stunned on a failed save in addition to the chosen forbidden action effect.',
 figment:'Apply the illusion’s amped flanking effect.',
 shield:'Use the three-layer shield and its block/sustain rules.',
 'imaginary weapon':'Make the two eligible attacks at the same MAP, using the amp damage.',
 'phase bolt':'Apply off-guard and the specified resistance and Hardness reduction.',
 'warp step':'Resolve the enhanced movement as a single action.',
 'distortion lens':'Resolve the stationary lens and allied/enemy movement effects.'
};
function thermalStasis(spell:SpellEntry,level:number,amp:boolean):SpellEntry{
 const rank=Math.max(1,Math.ceil(level/2));
 return {...spell,actions:1,targetType:'singleAlly',rangeFt:60,traits:['cantrip','concentrate','psychic'],manualOnly:false,ruleStatus:'automated',compiledEffect:undefined,rankProfiles:undefined,castVariants:undefined,damageFormula:undefined,damageComponents:undefined,damageType:undefined,saveType:undefined,saveOutcomes:undefined,isSpellAttack:undefined,conditionApplied:{name:'Thermal Stasis',value:2*rank,durationRounds:amp?10:1,expiresAt:'start'},description:'Resistance '+(2*rank)+' to fire and cold for '+(amp?'1 minute':'until your next turn')+'.'};
}
export function psiBaseSpell(spell:SpellEntry,level=1):SpellEntry{
 const hit=lookupCompendiumSpell(spell.name);
 const rank=Math.max(1,Math.ceil(level/2));
 const native=hit&&(projectOwnedPsiAttack(spell,hit,rank)??projectOwnedPsiDefense(spell,hit,rank));
 if(native)return native;
 // Retain the old base route only when an imported printing cannot bind.
 if(norm(spell.name)==='thermal stasis'&&level<=3)return thermalStasis(spell,level,false);
 const range=ranges[norm(spell.name)];
 // Only reuse a known, executable base spell whose sole psi modification is range.
 if(range&&spell.ruleStatus==='automated'&&!spell.castVariants&&!spell.rankProfiles)return {...spell,rangeFt:range,manualOnly:false};
 return {...spell,manualOnly:true};
}
export function psiAmpSpell(spell:SpellEntry,level=1):SpellEntry{
 const name=norm(spell.name);
 if(name==='thermal stasis'&&level<=3)return {...thermalStasis(spell,level,true),id:spell.id+'-amp',name:spell.name+' (Amp)'};
 if(name==='daze'&&level<=3){
  const weakness=(value:number)=>({name:'Daze Weakness' as const,value,durationRounds:1,expiresOn:'target' as const,expiresAt:'end' as const});
  return {...spell,id:spell.id+'-amp',name:'Daze (Amp)',actions:2,targetType:'singleEnemy',rangeFt:120,saveType:'will',traits:['cantrip','concentrate','manipulate','mental','nonlethal'],damageFormula:'1d10',damageComponents:undefined,damageType:'mental',isSpellAttack:undefined,conditionApplied:undefined,compiledEffect:undefined,castVariants:undefined,rankProfiles:undefined,saveImmunity:undefined,manualOnly:false,ruleStatus:'automated',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[weakness(1)]},criticalFailure:{damageMultiplier:2,conditions:[weakness(3),{name:'Stunned',value:1}]}},description:'Basic Will against 1d10 mental. Failure: weakness 1 to mental and −1 status to Will until end of next turn; critical failure: weakness 3 and Stunned 1. Weakness applies before damage.'};
 }
 return {...spell,id:spell.id+'-amp',name:spell.name+' (Amp)',actions:name==='guidance'?'reaction':name==='warp step'?1:spell.actions,castVariants:undefined,rankProfiles:undefined,manualOnly:true,
 description:'Spend 1 Focus Point. '+(amps[name]??'Apply the published amp.')+' Base spell: '+spell.description};
}
