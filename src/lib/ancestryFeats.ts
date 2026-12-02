import type { ImportedFeat, SkillKey, ProficiencyRank, AttributeKey, WeaponAttack, DegreeOfSuccess, ConditionInstance } from '../types/pf2e';
import {normalizeRulesName,lookupCompendiumFeat,listCompendiumFeats,listCompendiumSpells} from './pf2eRulesCompendium';
import type {InnateTradition} from './ancestryEffects';
import {resolveSpellEntry} from './pf2eCompendium';
type Named=Pick<ImportedFeat,'name'>;
export const hasAncestryFeat=(feats:readonly Named[]|undefined,name:string)=>!!feats?.some(f=>normalizeRulesName(f.name)===normalizeRulesName(name));
const LORE:Record<string,{name:string;skills:SkillKey[]}>={
 'Dwarven Lore':{name:'Dwarf Lore',skills:['crafting','religion']},'Elven Lore':{name:'Elf Lore',skills:['arcana','nature']},
 'Goblin Lore':{name:'Goblin Lore',skills:['nature','stealth']},'Halfling Lore':{name:'Halfling Lore',skills:['acrobatics','stealth']},
 'Orc Lore':{name:'Orc Lore',skills:['athletics','survival']},'Catfolk Lore':{name:'Catfolk Lore',skills:['acrobatics','survival']},
 'Kobold Lore':{name:'Kobold Lore',skills:['stealth','thievery']},'Leshy Lore':{name:'Leshy Lore',skills:['nature','stealth']}
};
export function validObsessionLore(raw?:string){const clean=(raw??'').trim().replace(/\s+/g,' ').replace(/\s+lore$/i,'').trim();return clean&&clean.length<=60&&/^[\p{L}\p{N}][\p{L}\p{N} '\-]*$/u.test(clean)?clean+' Lore':undefined;}
export function ancestryLoreGrants(feats:readonly (Named&{extra?:string})[],level:number,int:number,obsessionChoice?:string){
 const profRank:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
 const grants=Object.entries(LORE).flatMap(([source,info])=>hasAncestryFeat(feats,source)?[{...info,source,profRank,modifier:int+level+profRank}]:[]);
 if(hasAncestryFeat(feats,'Gnome Obsession')){const name=validObsessionLore(obsessionChoice??feats.find(f=>normalizeRulesName(f.name)==='gnome obsession')?.extra);if(name&&!grants.some(g=>normalizeRulesName(g.name)===normalizeRulesName(name)))grants.push({name,skills:[],source:'Gnome Obsession',profRank,modifier:int+level+profRank});}
 return grants;
}
export function ancestryTrainingPlan(base:Iterable<SkillKey>,heritage:Iterable<SkillKey>,lore:Iterable<SkillKey>){
 const locked=new Set(base);let replacements=0;
 for(const skill of [...heritage,...lore]){if(locked.has(skill))replacements++;else locked.add(skill);}
 return {locked,replacements};
}
export function naturalSkillGrants(feats:readonly Named[],choices:readonly SkillKey[]=[],alreadyTrained:Iterable<SkillKey>=[]){
 if(!hasAncestryFeat(feats,'Natural Skill'))return {active:false,skills:[] as SkillKey[],complete:true};
 const blocked=new Set(alreadyTrained);
 const legal=new Set<SkillKey>(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
 const skills=[...new Set(choices)].filter(s=>legal.has(s)&&!blocked.has(s)).slice(0,2);
 return {active:true,skills,complete:skills.length===2};
}
export function adaptedCantripOptions(tradition:InnateTradition){
 return listCompendiumSpells(s=>(s.r===0||s.t.includes('cantrip'))&&!s.fo&&!s.tr.includes(tradition)&&s.tr.length>0&&(!s.ra||s.ra==='common')).sort((a,b)=>a.n.localeCompare(b.n));
}
export function adaptedCantripPlan(feats:readonly Named[],tradition:InnateTradition|undefined,castingType:string|undefined,selected:readonly string[],choice?:string,replacement?:string){
 const active=hasAncestryFeat(feats,'Adapted Cantrip');
 const names=[...new Set(selected)];
 if(!active)return {active,complete:true,spells:names};
 const cantrip=tradition&&castingType&&adaptedCantripOptions(tradition).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choice??''));
 if(!cantrip)return {active,complete:false,spells:names};
 if(castingType==='spontaneous'){
  const index=names.findIndex(n=>normalizeRulesName(n)===normalizeRulesName(replacement??''));
  if(index<0)return {active,complete:false,spells:names};
  names[index]=cantrip.n;
 }else if(!names.some(n=>normalizeRulesName(n)===normalizeRulesName(cantrip.n)))names.push(cantrip.n);
 return {active,complete:true,spells:[...new Set(names)],name:cantrip.n};
}
export const CHOICE_KINDS=['Natural Ambition','General Training','Otherworldly Magic','First World Magic','Otherworldly Acumen'] as const;
export type AncestryChoiceKind=typeof CHOICE_KINDS[number];
export type AncestryChoices=Partial<Record<AncestryChoiceKind,string>>;
export const ancestryChoiceKinds=(feats:readonly Named[])=>CHOICE_KINDS.filter(k=>hasAncestryFeat(feats,k)&&(k!=='Otherworldly Acumen'||hasAncestryFeat(feats,'Otherworldly Magic')));
export function ancestryChoiceTradition(kind:AncestryChoiceKind,wellspring?:InnateTradition):InnateTradition|undefined{
 return kind==='Otherworldly Magic'||kind==='Otherworldly Acumen'?'arcane':kind==='First World Magic'?wellspring??'primal':undefined;
}
export function bonusFeatOptions(kind:AncestryChoiceKind,cls:string){
 return listCompendiumFeats(f=>f.l===1&&!f.t.includes('archetype')&&(kind==='Natural Ambition'?f.c==='class'&&f.t.includes(cls.toLowerCase()):kind==='General Training'?f.t.includes('general'):false));
}
export function resolveBonusFeat(kind:AncestryChoiceKind,choice:string|undefined,cls:string){
 const f=choice?lookupCompendiumFeat(choice):null;
 return f&&bonusFeatOptions(kind,cls).some(o=>o.n===f.n)?f:null;
}
export function ancestryMagicOptions(kind:AncestryChoiceKind,tradition:InnateTradition){return listCompendiumSpells(s=>!s.fo&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')&&(kind==='Otherworldly Acumen'?s.r===2&&!s.t.includes('cantrip'):s.r===0||s.t.includes('cantrip'))).sort((a,b)=>a.n.localeCompare(b.n));}
export function buildAncestryCaster(kind:AncestryChoiceKind,choice:string,tradition:InnateTradition,level:number,cha:number,rank:ProficiencyRank){
 const attackBonus=level+Math.max(2,rank)+cha;
 const spellRank=kind==='Otherworldly Acumen'?2:0;const spell=resolveSpellEntry(choice,spellRank,tradition,level,false,true);
 return {name:kind+' (Innate)',tradition,castingType:'innate' as const,ability:'cha' as const,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},...(spellRank?{innateUsesMax:{[normalizeRulesName(spell.name)+'@'+spellRank]:1},innateUsesUsed:{}}:{}),spells:[spell]};
}
export const ancestrySpeedBonus=(f:readonly Named[])=>hasAncestryFeat(f,'Nimble Elf')?5:0;
export const ancestryEncumberedPenalty=(f?:readonly Named[])=>hasAncestryFeat(f,'Unburdened Iron')?5:10;
export const ancestryFrightenedDecay=(v:number,f?:readonly Named[])=>Math.max(0,v-(hasAncestryFeat(f,'Dwarven Doughtiness')?2:1));
export const ancestryEmotionSaveBonus=(f:readonly Named[]|undefined,emotion:boolean)=>emotion&&(hasAncestryFeat(f,'Forlorn')||hasAncestryFeat(f,'Undaunted'))?1:0;
export const cooperativeNatureBonus=(f:readonly Named[]|undefined)=>hasAncestryFeat(f,'Cooperative Nature')?4:0;
export const illusionSenseBonus=(f:readonly Named[]|undefined,explicitIllusion:boolean,check:'will'|'perception'|'other')=>explicitIllusion&&check!=='other'&&hasAncestryFeat(f,'Illusion Sense')?1:0;
const degrees:DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
export function ancestryFeatSaveDegree(f:readonly Named[]|undefined,degree:DegreeOfSuccess,context:{emotion?:boolean;fear?:boolean;sleep?:boolean;controlled?:boolean;restraining?:boolean}):DegreeOfSuccess{
 if(degree==='success'&&context.restraining&&hasAncestryFeat(f,'Unfettered Halfling'))return 'criticalSuccess';
 if(degree==='success'&&ancestralSuspicionBonus(f,!!context.controlled))return 'criticalSuccess';
 if(context.sleep&&hasAncestryFeat(f,'Unwavering Mien'))return degrees[Math.min(3,degrees.indexOf(degree)+1)];
 if(degree==='success'&&(context.emotion||context.fear)&&ancestryEmotionSaveBonus(f,true))return 'criticalSuccess';
 return degree;
}
export function ancestryMentalDuration<T extends Pick<ConditionInstance,'durationRounds'>>(f:readonly Named[]|undefined,condition:T,mental:boolean):T{
 return mental&&hasAncestryFeat(f,'Unwavering Mien')&&(condition.durationRounds??0)>=2?{...condition,durationRounds:condition.durationRounds!-1}:condition;
}
export function titanSlingerDie(f:readonly Named[]|undefined,group:string,size:string|undefined,die:number){
 if(group!=='sling'||!['Large','Huge','Gargantuan'].includes(size??'')||!hasAncestryFeat(f,'Titan Slinger'))return die;
 const steps=[4,6,8,10,12];const i=steps.indexOf(die);return i<0?die:steps[Math.min(i+1,steps.length-1)];
}
export function buildAncestryFeatWeapons(feats:readonly Named[],level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,spec:number,thief=false):WeaponAttack[]{
 const out:WeaponAttack[]=[];
 const add=(id:string,name:string,die:number,damageType:string,traits:string[],range?:number)=>{
  const finesse=traits.includes('finesse');
  out.push({id:'ancestry-feat-'+id,name,group:range?'other':'brawling',attackBonus:(range?mods.dex:finesse?Math.max(mods.str,mods.dex):mods.str)+(rank?level+rank:0),damageDice:1,damageDie:die,damageBonus:(range?0:thief&&finesse?mods.dex:mods.str)+spec,damageType,traits:['unarmed',...traits],propertyRunes:[],isRanged:!!range,rangeIncrementFt:range,reachFt:5,reload:0,loaded:true});
 };
 if(hasAncestryFeat(feats,'Tusks (Orc)')||hasAncestryFeat(feats,'Tusks'))add('tusks','Tusks',6,'piercing',['finesse']);
 if(hasAncestryFeat(feats,'Saber Teeth'))add('saber-teeth','Jaws',6,'piercing',[]);
 if(hasAncestryFeat(feats,'Seedpod'))add('seedpod','Seedpod',4,'bludgeoning',['manipulate'],30);
 return out;
}
export function hasAncestryWeaponFamiliarity(feats:readonly Named[]|undefined,weapon:Pick<WeaponAttack,'name'|'traits'>){
 const name=normalizeRulesName(weapon.name).replace(/^\+\d+\s+/,'').replace(/^(greater |major )?striking /,'');
 const traits=weapon.traits.map(normalizeRulesName);
 return ([['Elven Weapon Familiarity','elf',['longbow','composite longbow','rapier','shortbow','composite shortbow']],['Catfolk Weapon Familiarity','catfolk',['kama','kukri','scimitar','sickle']],['Dwarven Weapon Familiarity','dwarf',['battle axe','battleaxe','pick','warhammer']],['Orc Weapon Familiarity','orc',['falchion','greataxe']],['Goblin Weapon Familiarity','goblin',[]],['Halfling Weapon Familiarity','halfling',['sling','shortsword']],['Gnome Weapon Familiarity','gnome',['glaive','kukri']],['Kobold Weapon Familiarity','kobold',['greatpick','light pick','pick']]] as [string,string,string[]][]).some(([feat,trait,names])=>hasAncestryFeat(feats,feat)&&(traits.includes(trait)||names.includes(name)));
}

export function ancestryWeaponCriticalSpecialization(feats:readonly Named[]|undefined,level:number,weapon:Pick<WeaponAttack,'name'|'traits'>){return level>=5&&hasAncestryWeaponFamiliarity(feats,weapon);}

/** Burn It! adds a status bonus, never a second stacking status modifier. */
export function burnItBonus(feats:readonly Named[]|undefined,damageType:string,kind:'spell'|'alchemical'|'persistent',rankOrLevel=0){
 if(!hasAncestryFeat(feats,'Burn It!')||damageType.toLowerCase()!=='fire')return 0;
 return kind==='persistent'?1:Math.max(1,Math.floor(Math.max(0,rankOrLevel)/(kind==='spell'?2:4)));
}
export function addAncestryDamageBonus(formula:string,bonus:number){
 if(!bonus)return formula;
 const m=/^(\d+d\d+)([+-]\d+)?$/i.exec(formula.replace(/\s+/g,''));
 if(m){const b=Number(m[2]??0)+bonus;return m[1]+(b>0?'+'+b:b<0?String(b):'');}
 if(/^\d+$/.test(formula.trim()))return String(Number(formula)+bonus);
 return formula;
}
export function isSeedpod(feats:readonly Named[]|undefined,weapon:Pick<WeaponAttack,'name'|'id'|'traits'>){
 return weapon.id==='ancestry-feat-seedpod'||(hasAncestryFeat(feats,'Seedpod')&&normalizeRulesName(weapon.name)==='seedpod'&&weapon.traits.some(t=>t.toLowerCase()==='unarmed'));
}

/** Bloody Blows only applies to lethal unarmed critical Strikes. */
export function bloodyBlowsFormula(feats:readonly Named[]|undefined,weapon:Pick<WeaponAttack,'traits'|'category'>,critical:boolean,explicitLethal=false):string|undefined{
 const traits=weapon.traits.map(normalizeRulesName);
 if(!critical||!hasAncestryFeat(feats,'Bloody Blows')||!(weapon.category==='unarmed'||traits.includes('unarmed')))return undefined;
 if(traits.includes('nonlethal')&&!explicitLethal)return undefined;
 return '1d4';
}
/** No benefit for unrelated Athletics checks. */
export function ancestryMobilityDegree(feats:readonly Named[]|undefined,degree:DegreeOfSuccess,action:'climb'|'swim'|'balance'):DegreeOfSuccess{
 if(degree!=='success')return degree;
 if(hasAncestryFeat(feats,'Athletic Might')&&action!=='balance')return 'criticalSuccess';
 if(hasAncestryFeat(feats,'Sure Feet')&&action!=='swim')return 'criticalSuccess';
 return degree;
}

/** Explicit control effects only; mental or emotion traits alone are insufficient. */
export function ancestralSuspicionBonus(feats:readonly Named[]|undefined,controlled:boolean){return controlled&&hasAncestryFeat(feats,'Ancestral Suspicion')?2:0;}

export function unfetteredEscapeDegree(feats:readonly Named[]|undefined,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='success'&&hasAncestryFeat(feats,'Unfettered Halfling')?'criticalSuccess':degree;
}
export function unfetteredGrappleDegree(targetFeats:readonly Named[]|undefined,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='failure'&&hasAncestryFeat(targetFeats,'Unfettered Halfling')?'criticalFailure':degree;
}
