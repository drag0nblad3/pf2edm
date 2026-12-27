import {Activity,ArrowDownToLine,BicepsFlexed,Biohazard,BrickWall,ChevronsDown,CloudFog,CloudRain,Droplet,EyeOff,Flame,Ghost,Hand,HeartCrack,Link2,Music,Rabbit,Shield,ShieldOff,Skull,Snail,Sparkles,Star,Sword,Wind,Zap,type LucideIcon} from 'lucide-react';
import type {Combatant} from '../types/pf2e';
import {PART_OF_DYING,VALUED,activeEffects,conditionIsHelpful,conditionIsShown} from '../lib/rules/combat/combatFeedback';

const GLYPHS:Record<string,LucideIcon>={
  'Dying':Skull,'Wounded':HeartCrack,'Doomed':Skull,'Unconscious':Skull,'Frightened':Ghost,'Fleeing':Ghost,'Baned':Ghost,
  'Prone':ArrowDownToLine,'Grabbed':Hand,'Restrained':Link2,'Immobilized':Link2,'Paralyzed':Link2,'Petrified':BrickWall,
  'Sickened':Biohazard,'Slowed':Snail,'Encumbered':Snail,'Frost Vial':Snail,'Speed Penalty':Snail,'Item Effect':Snail,'Coated in Mud':Snail,'Grounded':ChevronsDown,'Clinging Powder':Biohazard,'Ill Omen':CloudRain,'No Reactions':ShieldOff,'No Divine Spells':ShieldOff,'Recovery Penalty':Biohazard,'Stunned':Zap,'Confused':Zap,'Stupefied':Zap,
  'Clumsy':Wind,'Enfeebled':ChevronsDown,'Drained':ChevronsDown,'Fatigued':ChevronsDown,'Off-Guard':ShieldOff,
  'Dazzled':Sparkles,'Blinded':EyeOff,'Hidden':EyeOff,'Invisible':EyeOff,'Undetected':EyeOff,'Unnoticed':EyeOff,'Concealed':CloudFog,
  'Disarmed':Sword,'Quickened':Rabbit,'Raging':BicepsFlexed,'Boosted':BicepsFlexed,'Shield Raised':Shield,'Magic Shield':Shield,'Layered Shield':Shield,'Warp Step':Rabbit,'Warped Strides':Rabbit,
  'Spirit Shield':Shield,'Sanctuary':Shield,'Raise Symbol':Shield,'Dueling Parry':Shield,'Twin Parry':Shield,'Taking Cover':BrickWall,
  'Courageous':Music,'Song of Strength':Music,'Uplifting Overture':Music,'Hymn of Healing':Music,
};
/** Most urgent first; tokens have room for only a few. */
const PRIORITY=['Dying','Unconscious','Paralyzed','Stunned','Restrained','Grabbed','Persistent Damage','Prone','Blinded','Slowed','Frightened','Sickened','Off-Guard','Shield Raised','Raging'];

export interface TokenCondition{key:string;name:string;value?:number;helpful:boolean;Icon:LucideIcon}
/** Conditions to mark on a token, most urgent first. `words` keeps those that only differ in name. */
export function tokenConditions(c:Combatant,flanked:boolean,words=false):TokenCondition[]{
  const found=new Map<string,TokenCondition>();
  for(const condition of c.conditions){
    if(!conditionIsShown(condition.name))continue;
    const key=condition.name==='Persistent Damage'?condition.name+(condition.damageType??''):condition.name;
    const prior=found.get(key);
    if(prior&&(prior.value??0)>=(condition.value??0))continue;
    const helpful=conditionIsHelpful(condition.name);
    const Icon=condition.name==='Persistent Damage'?(/bleed|poison|acid/.test(condition.damageType??'')?Droplet:Flame):GLYPHS[condition.name]??(helpful?Star:Activity);
    found.set(key,{key,name:condition.name==='Persistent Damage'?'Ongoing '+(condition.damageType??'damage'):condition.name,helpful,Icon,...(condition.value&&VALUED.has(condition.name)?{value:condition.value}:{})});
  }
  for(const {name,helpful,detail} of activeEffects(c))if(!found.has(name))found.set(name,{key:name,name:name+(detail?' ('+detail+')':''),helpful,Icon:helpful?Star:ChevronsDown});
  if(flanked&&!found.has('Dying')&&!found.has('Off-Guard'))found.set('Off-Guard',{key:'Off-Guard',name:'Off-Guard (flanked)',helpful:false,Icon:ShieldOff});
  if(found.has('Dying'))for(const name of PART_OF_DYING)found.delete(name);
  const rank=(t:TokenCondition)=>{const i=PRIORITY.findIndex(p=>t.key.startsWith(p));return i<0?PRIORITY.length+(t.helpful?1:0):i;};
  // Related conditions share a picture; show each picture once.
  return [...found.values()].sort((a,b)=>rank(a)-rank(b)).filter((t,i,all)=>words||all.findIndex(o=>o.Icon===t.Icon&&o.helpful===t.helpful)===i);
}
