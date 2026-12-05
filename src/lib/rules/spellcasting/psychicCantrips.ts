import type {SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {psychicMind} from '../../../data/characterBuilder/classes';
type Owner={className?:string;subclass?:string;playerSubclass?:string};
const norm=(s:string)=>s.trim().toLowerCase();
export function isPsychicMainCaster(owner:Owner,sc:SpellcasterProfile):boolean{
 return norm(owner.className??'')==='psychic'&&sc.tradition==='occult'&&sc.castingType==='spontaneous'&&/^psychic(?:\s*\(occult\)|\s+spellcasting)?$/i.test(sc.name.trim());
}
export function ownsPsiCantrip(owner:Owner,sc:SpellcasterProfile,spell:SpellEntry):boolean{
 return isPsychicMainCaster(owner,sc)&&spell.isCantrip===true&&!!psychicMind(owner.playerSubclass??owner.subclass??'')?.psi.some(n=>norm(n)===norm(spell.name));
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
export function psiBaseSpell(spell:SpellEntry):SpellEntry{
 const range=ranges[norm(spell.name)];
 // Only reuse a known, executable base spell whose sole psi modification is range.
 if(range&&spell.ruleStatus==='automated'&&!spell.castVariants&&!spell.rankProfiles)return {...spell,rangeFt:range,manualOnly:false};
 return {...spell,manualOnly:true};
}
export function psiAmpSpell(spell:SpellEntry):SpellEntry{
 const name=norm(spell.name);
 return {...spell,id:spell.id+'-amp',name:spell.name+' (Amp)',actions:name==='guidance'?'reaction':name==='warp step'?1:spell.actions,castVariants:undefined,rankProfiles:undefined,manualOnly:true,
 description:'Spend 1 Focus Point. '+(amps[name]??'Apply the published amp.')+' Base spell: '+spell.description};
}
