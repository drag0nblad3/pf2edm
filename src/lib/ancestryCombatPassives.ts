import type {Combatant,CharacterSheet,WeaponAttack,DamageComponent,DegreeOfSuccess} from '../types/pf2e';
import type {NumericModifier} from './rules/resolution/modifiers';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Root={feat:string;sourceId:string;trait:string;minimumLevel:number};
const roots={
 powerfulGuts:{feat:'Powerful Guts',sourceId:'feats:F4W5a2vkhUP7Lr4j',trait:'fleshwarp',minimumLevel:5},
 brightsoul:{feat:'Brightsoul',sourceId:'feats:ICLUKJc9P0LgwVyt',trait:'naari',minimumLevel:1},
 fearsense:{feat:'Fearsense',sourceId:'feats:m4m5udXiXFS2pCPG',trait:'bugbear',minimumLevel:1},
 fearFriend:{feat:'Friend of Fear',sourceId:'feats:FK9BiN067ornWyLR',trait:'bugbear',minimumLevel:5},
 breakThings:{feat:'Break Things!',sourceId:'feats:XB15h2pxopjfjkmq',trait:'gremlin',minimumLevel:5},
 vandal:{feat:'Vandal',sourceId:'feats:7ZwXUlnqjj9zEYbO',trait:'goblin',minimumLevel:5},
 bloodsoaked:{feat:'Bloodsoaked Dash',sourceId:'feats:EW6uZKpD0axk3VTg',trait:'hungerseed',minimumLevel:5},
 undeadSlayer:{feat:'Undead Slayer',sourceId:'feats:ZOJsLNziWQ7Ri3x9',trait:'dhampir',minimumLevel:5},
 amorphous:{feat:'Amorphous Aspect',sourceId:'feats:aZIdjtIYlLtJJP3g',trait:'nephilim',minimumLevel:5},
 village:{feat:'It Takes a Village',sourceId:'feats:Hf57bgbPJMkPqsfq',trait:'nagaji',minimumLevel:1},
 packHunter:{feat:'Pack Hunter',sourceId:'feats:aGpH394T1xr2ey88',trait:'kholo',minimumLevel:1},
 straveika:{feat:'Straveika',sourceId:'feats:PVkAEBlRSJHe3JCz',trait:'dhampir',minimumLevel:1},
 community:{feat:'Community-Minded',sourceId:'feats:a4iFLiSDBO4fzCvu',trait:'athamaru',minimumLevel:1},
 earthbond:{feat:'Earthbond',sourceId:'feats:ED4CiawXGklyubnk',trait:'dragonblood',minimumLevel:5},
 strix:{feat:'Strix Defender',sourceId:'feats:L7fhh2RTCq4FlVSN',trait:'strix',minimumLevel:1},
 retribution:{feat:'Striking Retribution',sourceId:'feats:TGlb3gmSKkJBZt5q',trait:'azarketi',minimumLevel:1},
 scales:{feat:'Tip the Scales',sourceId:'feats:Dc5hLCC2qxCDWjX5',trait:'kobold',minimumLevel:5},
 scorched:{feat:'Scorched on the Crackling Mountain',sourceId:'feats:Xdtwvy3RrrorHEzX',trait:'tanuki',minimumLevel:1},
 athletic:{feat:'Athletic Might',sourceId:'feats:Wwr8VilSybQgVtin',trait:'orc',minimumLevel:5},
 spelunker:{feat:'Spelunker',sourceId:'feats:6ZNSMR0lRSLwBJBe',trait:'shisk',minimumLevel:1},
 muse:{feat:'Musetouched',sourceId:'feats:eSP2938INGUG9b3w',trait:'nephilim',minimumLevel:1},
 unfettered:{feat:'Unfettered Halfling',sourceId:'feats:uuD8Z9jUG61GmenX',trait:'halfling',minimumLevel:1},
 lightless:{feat:'Lightless Litheness',sourceId:'feats:oqoftwLB6tvoLjnL',trait:'fetchling',minimumLevel:5},
 fire:{feat:'Fire Savvy',sourceId:'feats:W5hgaJvaCrTKfYbC',trait:'dwarf',minimumLevel:1},
 blast:{feat:'Blast Resistance',sourceId:'feats:3fLfHrJbMy2ayLMQ',trait:'dwarf',minimumLevel:5},
 brawn:{feat:'Practiced Brawn',sourceId:'feats:jABl7ROkV1tsX87g',trait:'centaur',minimumLevel:1},
 mountain:{feat:'Mountain Strategy',sourceId:'feats:UFn85K7uDsZj5Hep',trait:'dwarf',minimumLevel:1},
 demon:{feat:'Demonbane Warrior',sourceId:'feats:ng9H9flz4H6agiiV',trait:'elf',minimumLevel:1},
 button:{feat:'Shiny Button Eyes',sourceId:'feats:eZsMl6rx8Bv6Ccnp',trait:'poppet',minimumLevel:1},
 eyeTreasure:{feat:'Eye for Treasure',sourceId:'feats:nB8BD9rIg9hfFGns',trait:'dwarf',minimumLevel:1},
 fang:{feat:'Fang Sharpener',sourceId:'feats:FnGOkNyLF4w3FyqZ',trait:'goblin',minimumLevel:1},
 bloody:{feat:'Bloody Blows',sourceId:'feats:JvTSfyCkG70bmY7f',trait:'orc',minimumLevel:5},
} as const satisfies Record<string,Root>;
type Owner=Partial<Pick<Combatant,'side'|'sourceCharacterId'|'masterCombatantId'|'playerAncestry'|'playerHeritage'|'feats'|'level'>>;
function owns(actor:Owner,root:Root){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 matchesAncestryFeat([root.trait],actor.playerAncestry,actor.playerHeritage)&&(ownedFixedAncestrySource(actor.feats??[],actor.level??0,root,revision)?.level??0)>=root.minimumLevel;
}
const modifier=(root:Root,value:number):NumericModifier=>({source:root.sourceId,type:'circumstance',value});
/** Scent is imprecise, and the increased range depends on the live target. */
export function ancestryScentRange(actor:Owner,target:Pick<Combatant,'conditions'>):number|undefined{
 return owns(actor,roots.fearsense)?(target.conditions.some(c=>c.name==='Frightened'&&(c.value??1)>0)?60:30):undefined;
}
/** Apply only to a newly granted Frightened value, never turn-end decay. */
export function ancestryFrightenedGrantReduction(actor:Owner):number{return owns(actor,roots.fearFriend)?1:0;}
/** This adapter is for melee Strikes against published restraint traps. The object resolver owns target and weapon admission. */
export function ancestryObjectHardnessReduction(actor:Owner):number{
 return Math.max(owns(actor,roots.breakThings)?actor.level!>=17?12:actor.level!>=13?8:actor.level!>=9?6:4:0,owns(actor,roots.vandal)?5:0);
}
export function earthbondSaveModifiers(actor:Owner,forcedMovement?:boolean):NumericModifier[]{
 return forcedMovement===true&&owns(actor,roots.earthbond)?[modifier(roots.earthbond,2)]:[];
}
/** Explicit target traits, never generic humanoid or the effect's traits. */
export function strixDefenderCheckModifiers(actor:Owner,skill:string,targetTraits?:readonly string[]):NumericModifier[]{
 if(!targetTraits?.some(t=>t.trim().toLowerCase()==='human')||!owns(actor,roots.strix))return [];
 return skill==='diplomacy'?[modifier(roots.strix,-2)]:['intimidation','perception','survival'].includes(skill)?[modifier(roots.strix,1)]:[];
}
export function fireSavvyRecovery(actor:Owner,type:string):boolean{return type==='fire'&&(owns(actor,roots.fire)||owns(actor,roots.scorched));}
export function practicedBrawn(actor:Owner,action:string|undefined):NumericModifier[]{
 return (action==='shove'||action==='force-open'||action==='force-open-pry')&&owns(actor,roots.brawn)?[modifier(roots.brawn,1)]:[];
}
export function ancestryClimbSwimUpgrade(actor:Owner,action:string):boolean{
 return (action==='climb'||action==='swim')&&owns(actor,roots.athletic)||action==='climb'&&owns(actor,roots.spelunker);
}
export function practicedBrawnShove(actor:Owner):boolean{return owns(actor,roots.brawn);}
export function shinyButtonEyes(actor:Owner,effectTraits?:readonly string[]):NumericModifier[]{
 const tags=effectTraits?.map(t=>t.trim().toLowerCase())??[];
 return tags.includes('illusion')&&tags.includes('visual')&&owns(actor,roots.button)?[modifier(roots.button,1)]:[];
}
/** Level-five permanent energy choices. The allocated feat record owns the
 * selection; do not infer it from a bloodline or substitute a default. */
const hardenedChassis={feat:'Hardened Chassis',sourceId:'feats:MKVwxBdeUicZ7daZ',trait:'automaton',options:['bludgeoning','piercing','slashing']} as const;
const energyResistanceChoices=[
 {feat:'Nephilim Resistance',sourceId:'feats:8CSewrCVEmL8sjnk',trait:'nephilim',options:['acid','cold','electricity','fire','sonic']},
 {feat:'Magical Resistance',sourceId:'feats:xoB4RDYkdAALt0U4',trait:'automaton',options:['cold','electricity','sonic']},
] as const;
type ResistanceOwner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>;
export function chosenAncestryResistanceSource(feat:{n:string;sourceId?:string;rm?:number}){
 return feat.rm?[...energyResistanceChoices,hardenedChassis].find(r=>r.sourceId===feat.sourceId&&r.feat===feat.n):undefined;
}
export function ancestryResistanceOptions(pc:ResistanceOwner,feat:{n:string;sourceId?:string;rm?:number}):string[]{
 const row=chosenAncestryResistanceSource(feat);
 if(!row||pc.level<5||!matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage)||pc.feats.some(f=>f.publishedFeatSourceId===row.sourceId||f.sourceLink?.documentId===row.sourceId))return [];
 return [...row.options];
}
export function chosenAncestryResistances(pc:ResistanceOwner):NonNullable<Combatant['resistances']>{
 return energyResistanceChoices.flatMap(row=>{
  if(pc.level<5||!matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage))return [];
  const matching=pc.feats.filter(f=>f.publishedFeatSourceId===row.sourceId||f.sourceLink?.documentId===row.sourceId);
  if(matching.length!==1)return [];
  const root=ownedFixedAncestrySource(matching,pc.level,row,revision);
  const type=row.options.find(o=>o===root?.extra);
  return root&&root.level>=5&&type?[{type,value:5}]:[];
 });
}
/** Material-sensitive defense must stay out of the unconditional roster list. */
export function hardenedChassisResistance(actor:Owner){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||
  !matchesAncestryFeat(['automaton'],actor.playerAncestry,actor.playerHeritage)||!Number.isSafeInteger(actor.level)||actor.level!<5)return;
 const matching=(actor.feats??[]).filter(f=>f.publishedFeatSourceId===hardenedChassis.sourceId||f.sourceLink?.documentId===hardenedChassis.sourceId);
 if(matching.length!==1)return;
 const root=ownedFixedAncestrySource(matching,actor.level!,hardenedChassis,revision);
 const type=hardenedChassis.options.find(o=>o===root?.extra);
 return root&&root.level>=5&&type?{type,value:3}:undefined;
}
const passiveResistances=[
 {feat:'Fumesoul',sourceId:'feats:vWf6uykXkQp1Li0r',trait:'sylph',minimumLevel:1,type:'poison'},
 {feat:'Inured to the Heat',sourceId:'feats:qKNo7Sr1dtVqhhAa',trait:'shisk',minimumLevel:5,type:'fire',fixed:4},
 {feat:'Stormsoul',sourceId:'feats:qm1lIMLVdsQtVFT0',trait:'sylph',minimumLevel:1,type:'electricity'},
 {feat:'Rimesoul',sourceId:'feats:rswkPvZvEBXISH96',trait:'undine',minimumLevel:1,type:'cold'},
 {feat:'Nothing but Fluff',sourceId:'feats:a5H6dJSQgWfviUHU',trait:'poppet',minimumLevel:5,type:'precision'},
] as const;
export function blastResistance(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>):NonNullable<Combatant['resistances']>{
 const blast=matchesAncestryFeat(['dwarf'],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,roots.blast,revision)?.level??0)>=5?
 [{type:'fire',value:3},{type:'sonic',value:3}]:[];
 return [...blast,...chosenAncestryResistances(pc),...passiveResistances.filter(r=>matchesAncestryFeat([r.trait],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,r,revision)?.level??0)>=r.minimumLevel).map(r=>({type:r.type,value:'fixed' in r?r.fixed:Math.max(1,Math.floor(pc.level/2))}))];
}
/** Only the explicit target trait establishes the published base damage clause.
 * Bonuses are passed to the normal typed stack, not added after doubling. */
export function ancestryTargetDamage(actor:Owner,target:Pick<Combatant,'traits'>,weaponDice:number):NumericModifier[]{
 if(!Number.isSafeInteger(weaponDice)||weaponDice<1)return [];
 const tags=target.traits?.map(t=>t.trim().toLowerCase())??[];
 return [
 ...(owns(actor,roots.strix)&&tags.includes('human')?[modifier(roots.strix,1)]:[]),
 ...(owns(actor,roots.mountain)&&['giant','goblin','hryngar','orc'].some(t=>tags.includes(t))?[modifier(roots.mountain,weaponDice)]:[]),
 ...(owns(actor,roots.demon)&&tags.includes('demon')?[modifier(roots.demon,weaponDice)]:[]),
 ...(owns(actor,roots.retribution)&&tags.includes('alghollthu')?[modifier(roots.retribution,2)]:[]),
 ...(owns(actor,roots.undeadSlayer)&&tags.includes('undead')?[modifier(roots.undeadSlayer,weaponDice*(tags.includes('vampire')?2:1))]:[]),
 ];
}
export function ancestryMeleeCriticalPersistent(actor:Owner,weapon:WeaponAttack,weaponDice:number,lethal:boolean):DamageComponent[]{
 if(!weapon.traits.some(t=>t.toLowerCase()==='unarmed'))return [];
 const results:DamageComponent[]=[];
 if(owns(actor,roots.bloody)&&lethal)results.push({type:'bleed',formula:'1d4',category:'persistent'});
 const heritage=actor.playerHeritage?.trim().toLowerCase();
 if(owns(actor,roots.fang)&&((heritage==='razortooth goblin'&&weapon.id==='ancestry-heritage-razortooth-jaws')||(heritage==='irongut goblin'&&weapon.id==='ancestry-feat-fang-sharpener-jaws'))&&Number.isSafeInteger(weaponDice)&&weaponDice>0)
 results.push({type:'bleed',formula:String(weaponDice),category:'persistent'});
 return results;
}

/** Only rolled Hide and Sneak; neither Stealth initiative nor a fixed check. */
export function brightsoulRank(actor:Owner):number|undefined{
 return owns(actor,roots.brightsoul)&&Number.isSafeInteger(actor.level)&&actor.level!>=1&&actor.level!<=20?Math.ceil(actor.level!/2):undefined;
}
export function ancestryStealthActionModifiers(actor:Owner,action:string):NumericModifier[]{
 return (action==='hide'||action==='sneak')&&owns(actor,roots.brightsoul)?[modifier(roots.brightsoul,-2)]:[];
}
export function ancestryEscapeModifiers(actor:Owner,action?:string):NumericModifier[]{
 return action==='escape'?[...(owns(actor,roots.muse)?[modifier(roots.muse,1)]:[]),...(owns(actor,roots.scales)?[modifier(roots.scales,1)]:[]),...(owns(actor,roots.amorphous)?[modifier(roots.amorphous,1)]:[])]:[];
}
/** One degree change on the original rolled Escape result, not a cascade. */
export function ancestryEscapeDegree(actor:Owner,degree:DegreeOfSuccess):DegreeOfSuccess{
 if(degree==='criticalFailure'&&owns(actor,roots.muse))return 'failure';
 if(degree==='success'&&(owns(actor,roots.muse)||owns(actor,roots.unfettered)||owns(actor,roots.lightless)))return 'criticalSuccess';
 return degree;
}

/** Aid check candidates belong to the acting aider or the actual recipient, not the aided roll. */
export function ancestryAidCheckModifiers(aider:Owner,recipient:Owner):NumericModifier[]{
 return [...(owns(aider,roots.village)?[modifier(roots.village,4)]:[]),...(owns(aider,roots.packHunter)?[modifier(roots.packHunter,2)]:[]),...(owns(recipient,roots.packHunter)?[modifier(roots.packHunter,2)]:[])];
}
/** Explicit rolled Sense Motive only; no blanket Perception or initiative bonus. */
export function ancestrySenseMotiveModifiers(actor:Owner,action?:string):NumericModifier[]{
 return action==='sense-motive'?[roots.straveika,roots.community].filter(row=>owns(actor,row)).map(row=>modifier(row,1)):[];
}

/** A published haunt's own trait, not its damage/effect traits, establishes
 * Spirit Soother's permission. The ordinary detection rank still applies. */
const spiritSoother={feat:'Spirit Soother',sourceId:'feats:2RmsQrLySNYQ4uIn',trait:'duskwalker',minimumLevel:5} as const;
export function ancestryHauntBenefit(pc:Partial<Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>>,traits?:readonly string[]){
 const active=!!pc.ancestry&&!!pc.heritage&&matchesAncestryFeat([spiritSoother.trait],pc.ancestry,pc.heritage)&&
  traits?.some(t=>t.trim().toLowerCase()==='haunt')===true&&
  (ownedFixedAncestrySource(pc.feats??[],pc.level??0,spiritSoother,revision)?.level??0)>=spiritSoother.minimumLevel;
 return {automatic:active,disableModifiers:active?[modifier(spiritSoother,1)]:[]};
}

/** Live HP, not a permanently raised ancestry Speed. */
export function ancestryAllSpeedModifiers(actor:Combatant):NumericModifier[]{
 return owns(actor,roots.bloodsoaked)&&actor.maxHp>0&&actor.currentHp>0&&actor.currentHp*2<=actor.maxHp?[{source:roots.bloodsoaked.sourceId,type:'status',value:10}]:[];
}

/** Rivethun Disciple uses the live condition state, not the magnitude of a
 * condition's penalty or a baked character statistic. */
const conditionSkillGrants=[{
 feat:'Rivethun Disciple',sourceId:'feats:lLZ9B0KeMDf3BNuA',trait:'dwarf',minimumLevel:1,
 groups:[
  {skills:['crafting','deception','intimidation','medicine'],conditions:['Clumsy','Drained','Enfeebled']},
  {skills:['athletics','stealth','thievery'],conditions:['Immobilized','Slowed','Stupefied']},
 ],
}] as const;
export function ancestryConditionSkillModifiers(actor:Owner,skill:string,conditions:readonly {name:string;value?:number}[]):NumericModifier[]{
 return conditionSkillGrants.filter(row=>owns(actor,row)&&row.groups.some(group=>
  (group.skills as readonly string[]).includes(skill)&&conditions.some(c=>(group.conditions as readonly string[]).includes(c.name)&&(c.value??1)>0)))
  .map(row=>modifier(row,1));
}

/** Apply only to a real Crafting Recall Knowledge check, not crafting items,
 * identifying magic, ordinary statistics, or a different selected skill. */
export function ancestrySkillActionModifiers(actor:Owner,skill:string,action?:string):NumericModifier[]{
 return skill==='crafting'&&(action==='recall-knowledge'||action?.startsWith('recall-knowledge-'))&&owns(actor,roots.eyeTreasure)?[modifier(roots.eyeTreasure,1)]:[];
}

/** Extra Sickened reduction belongs to a successful recovery save, not to
 * every condition reduction, initial exposure or automatic removal. */
export function ancestrySickenedRecoveryBonus(actor:Owner):number{
 return owns(actor,roots.powerfulGuts)?1:0;
}
