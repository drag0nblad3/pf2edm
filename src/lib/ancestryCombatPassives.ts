import type {Combatant,CharacterSheet,ConditionInstance,WeaponAttack,DamageComponent,DegreeOfSuccess} from '../types/pf2e';
import {creatureSizeRank,isNear} from './rules/combat/gridGeometry';
import type {NumericModifier} from './rules/resolution/modifiers';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {heritageSourceFacts} from './characterSourceFacts';
import type {ArmorCatalogItem} from '../data/characterBuilder/types';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Root={feat:string;sourceId:string;trait:string;minimumLevel:number};
const roots={
 formationTraining:{feat:'Formation Training',sourceId:'feats:aoz9dCq2NynyUYEf',trait:'hobgoblin',minimumLevel:5},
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
 sensitiveNose:{feat:'Sensitive Nose',sourceId:'feats:jOwZMv5jtwdKSfLS',trait:'kholo',minimumLevel:1},
 twitchy:{feat:'Twitchy',sourceId:'feats:Bni2NcuQn6Z546RE',trait:'goblin',minimumLevel:1},
 remorselessLash:{feat:'Remorseless Lash',sourceId:'feats:iRztLGEK5OfjZTPg',trait:'hobgoblin',minimumLevel:1},
 scalesOfSteel:{feat:'Scales of Steel',sourceId:'feats:R3erN2vKsjo84pen',trait:'dragonet',minimumLevel:1},
 scalyHide:{feat:'Scaly Hide',sourceId:'feats:Vp00zw92L5yGqBHB',trait:'dragonblood',minimumLevel:1},
 ferrousoul:{feat:'Ferrousoul',sourceId:'feats:y48ig9zN5ZvPbB9o',trait:'talos',minimumLevel:1},
 spiritCoffin:{feat:'Spirit Coffin',sourceId:'feats:ky9jhAGOWGj8gAsO',trait:'lizardfolk',minimumLevel:1},
 reinforcedChassis:{feat:'Reinforced Chassis',sourceId:'feats:cilZUszwjSGB4p1W',trait:'automaton',minimumLevel:1},
 toughSkin:{feat:'Tough Skin',sourceId:'feats:TcUpt0KaDnoYheX8',trait:'kashrishi',minimumLevel:1},
 animalSenses:{feat:'Animal Senses',sourceId:'feats:AKrxQ2JuDObM8coY',trait:'beastkin',minimumLevel:1},
 naturalSenses:{feat:'Natural Senses',sourceId:'feats:ZTVvk5HgcWbXegZ6',trait:'awakened-animal',minimumLevel:1},
 dualborn:{feat:'Dualborn',sourceId:'feats:mmYAiK3x0UMcgiNv',trait:'suli',minimumLevel:1},
 coralSymbiotes:{feat:'Coral Symbiotes',sourceId:'feats:1UPzQIIa4i1dsg68',trait:'athamaru',minimumLevel:1},
 scavengersSearch:{feat:"Scavenger's Search",sourceId:'feats:zaGD9Og2p8Opa0oJ',trait:'tengu',minimumLevel:1},
 webWalker:{feat:'Web Walker',sourceId:'feats:KXUVAI6SDtxwjO7t',trait:'anadi',minimumLevel:1},
 pyrophilicRecovery:{feat:'Pyrophilic Recovery',sourceId:'feats:BF5B2kDrSruQpqgS',trait:'leshy',minimumLevel:1},
 serpentsTongue:{feat:"Serpent's Tongue",sourceId:'feats:roC6o0xJ8hDzHIWY',trait:'nagaji',minimumLevel:1},
 benefactorsStrike:{feat:"Benefactor's Strike",sourceId:'feats:9tO7Kovo3Ugy0175',trait:'kobold',minimumLevel:5},
 torchGoblin:{feat:'Torch Goblin',sourceId:'feats:U5FcfRvveTKtgebq',trait:'goblin',minimumLevel:5},
 benefactorsResistance:{feat:"Benefactor's Resistance",sourceId:'feats:DFSeNLLmFyUzprIx',trait:'kobold',minimumLevel:1},
 proximityAlert:{feat:'Proximity Alert',sourceId:'feats:enRKfPyCLU5FMUOX',trait:'android',minimumLevel:1},
 cynical:{feat:'Cynical',sourceId:'feats:Vxs9btOk61C7KpP2',trait:'azarketi',minimumLevel:1},
 elvenAloofness:{feat:'Elven Aloofness',sourceId:'feats:y7Or0CbcQBDdS9yG',trait:'elf',minimumLevel:1},
 fiendWorshipper:{feat:'Fiend Worshipper',sourceId:'feats:3tD1qyKmHH1XWK4G',trait:'bugbear',minimumLevel:1},
 ambersoul:{feat:'Ambersoul',sourceId:'feats:4fK5Ydicz76coNkj',trait:'ardande',minimumLevel:1},
 winterCatSenses:{feat:'Winter Cat Senses',sourceId:'feats:Ds1waj86N4Z2gCMN',trait:'catfolk',minimumLevel:1},
 ashPiercingGaze:{feat:'Ash-Piercing Gaze',sourceId:'feats:OOfnNPATNt6Tvji4',trait:'yaksha',minimumLevel:1},
 improvisationalDefender:{feat:'Improvisational Defender',sourceId:'feats:KQVE4FsDd9RFpWRz',trait:'shoony',minimumLevel:1},
 aeonbound:{feat:'Aeonbound',sourceId:'feats:SXaQi6cZ58mvz9rV',trait:'nephilim',minimumLevel:1},
 internalCohesion:{feat:'Internal Cohesion',sourceId:'feats:db0RHtFGhCfMx8vT',trait:'nephilim',minimumLevel:1},
 unassumingDedication:{feat:'Unassuming Dedication',sourceId:'feats:A1RzkLCj7mXJI1IY',trait:'halfling',minimumLevel:1},
 knowYourOwn:{feat:'Know Your Own',sourceId:'feats:o4LycqplO14zn6It',trait:'elf',minimumLevel:1},
 likeARoach:{feat:'Like a Roach',sourceId:'feats:uUSCoVhn5pWbkLgm',trait:'reincarnated',minimumLevel:1},
 swimmersGuidance:{feat:"Swimmer's Guidance",sourceId:'feats:uHuKvex8wUrGKdCj',trait:'merfolk',minimumLevel:1},
 surfaceSkimmer:{feat:'Surface Skimmer',sourceId:'feats:nqtO5dNnxT4nZDbB',trait:'azarketi',minimumLevel:1},
 distractingShadows:{feat:'Distracting Shadows',sourceId:'feats:vcfeHDoaWEZtEcfz',trait:'halfling',minimumLevel:1},
 vestigialMagicsense:{feat:'Vestigial Magicsense',sourceId:'feats:3GjfoEl3lbmhLin5',trait:'surki',minimumLevel:1},
 vibrantDisplay:{feat:'Vibrant Display',sourceId:'feats:txgCXcNMDe9kO7N8',trait:'gnome',minimumLevel:1},
 fisheye:{feat:'Fisheye',sourceId:'feats:6k2wqSQrwThpW7mq',trait:'gnome',minimumLevel:1},
 darklandsLight:{feat:'Darklands Light',sourceId:'feats:PBpItpKrQzk75yzl',trait:'sprite',minimumLevel:1},
 pheromonalMessage:{feat:'Pheromonal Message',sourceId:'feats:baVAW4IDiCyKN8Q1',trait:'athamaru',minimumLevel:1},
 arcaneCommunication:{feat:'Arcane Communication',sourceId:'feats:Lb8mrOF3W2VGSOpA',trait:'automaton',minimumLevel:1},
 catNap:{feat:'Cat Nap',sourceId:'feats:zvtYsz9jk8tPvlpS',trait:'catfolk',minimumLevel:1},
 forgeDaysRest:{feat:"Forge-Day's Rest",sourceId:'feats:ZxiAMposVPDNPwxI',trait:'dwarf',minimumLevel:1},
 mentalSustenance:{feat:'Mental Sustenance',sourceId:'feats:bLSd0y06QRjDYYMw',trait:'kashrishi',minimumLevel:1},
 sunlitVitality:{feat:'Sunlit Vitality',sourceId:'feats:aBCvQ1x4W9bsrYPJ',trait:'ardande',minimumLevel:1},
 shapechangersIntuition:{feat:"Shapechanger's Intuition",sourceId:'feats:nbWkPLiUxagX8dCw',trait:'kitsune',minimumLevel:1},
 shadowOfTheWilds:{feat:'Shadow of the Wilds',sourceId:'feats:kDklfrprKTuTpcEE',trait:'leshy',minimumLevel:1},
 snowMay:{feat:'Snow May',sourceId:'feats:pP4pbFBg5GAgcOE9',trait:'changeling',minimumLevel:1},
 everydayForm:{feat:'Everyday Form',sourceId:'feats:fsovjV7yFMGiVs6z',trait:'tanuki',minimumLevel:1},
 teakettleForm:{feat:'Teakettle Form',sourceId:'feats:U8rjCtUuk6qhFyZs',trait:'tanuki',minimumLevel:1},
 nativeWaters:{feat:'Native Waters',sourceId:'feats:AAYN41WtyMZaLV1N',trait:'undine',minimumLevel:1},
 lesserEnhanceVenom:{feat:'Lesser Enhance Venom',sourceId:'feats:jxUPlkB2kFuZKXef',trait:'vishkanya',minimumLevel:1},
 tupilaqCarver:{feat:'Tupilaq Carver',sourceId:'feats:m9tKNsZQQjHdsmEN',trait:'human',minimumLevel:1},
 hungryGoblin:{feat:'Hungry Goblin',sourceId:'feats:DnfVQGLk3PAl8UWh',trait:'goblin',minimumLevel:9},
 fiendTrampling:{feat:'Fiend-Trampling Stature',sourceId:'feats:nk8jtjNodT15IU1N',trait:'yaksha',minimumLevel:9},
 tombWatcher:{feat:"Tomb-Watcher's Glare",sourceId:'feats:oL6f86dy4yyx5N54',trait:'dwarf',minimumLevel:5},
 corneredFury:{feat:'Cornered Fury',sourceId:'feats:ulrGnvF0KAgEaifX',trait:'ratfolk',minimumLevel:5},
 quietus:{feat:'Quietus Strikes',sourceId:'feats:S7z1LbnSRlBep8rO',trait:'duskwalker',minimumLevel:9},
 earthsense:{feat:'Earthsense',sourceId:'feats:kjRMXN95lQmIi2hP',trait:'oread',minimumLevel:9},
 uncannyAwareness:{feat:'Uncanny Awareness',sourceId:'feats:krgoR0Ykqw59MDbg',trait:'fleshwarp',minimumLevel:5},
 traditional:{feat:'Traditional Resistances',sourceId:'feats:lvEcVeZdYPCGc4tQ',trait:'dragonblood',minimumLevel:5},
 wardingJewel:{feat:'Warding Jewel',sourceId:'feats:vRX35YpaPqtwsAGD',trait:'sarangay',minimumLevel:5},
 seaSwarmer:{feat:'Sea Swarmer',sourceId:'feats:myQ2XkWrI3scbMuv',trait:'athamaru',minimumLevel:9},
} as const satisfies Record<string,Root>;
const scentHeritages=new Set([
 'heritages:1lv7RMp7t5iqeUFT', // Hunting Catfolk
 'heritages:DNynADD4xhwTAiE5', // Carcharodon Merfolk
 'heritages:L6FwEsrOK3Xno7qM', // Ascetic Tanuki
 'heritages:fROPRHGyUn4PgcER', // Longsnout Rat
 'heritages:tXC5Gwn9D5x0ouJh', // Sensate Gnome
 'heritages:z4cvqtpkkAYoFpHa', // Bloodhound Shoony
]);
type Owner=Partial<Pick<Combatant,'side'|'sourceCharacterId'|'masterCombatantId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'versatileChoices'>>;
function owns(actor:Owner,root:Root){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 (root.trait==='reincarnated'||matchesAncestryFeat([root.trait],actor.playerAncestry,actor.playerHeritage))&&(ownedFixedAncestrySource(actor.feats??[],actor.level??0,root,revision)?.level??0)>=root.minimumLevel;
}
const modifier=(root:Root,value:number):NumericModifier=>({source:root.sourceId,type:'circumstance',value});
/** Scent is imprecise, and the increased range depends on the live target. */
export function ancestryScentRange(actor:Owner,target:Pick<Combatant,'conditions'>):number|undefined{
 const fearsense=owns(actor,roots.fearsense)?(target.conditions.some(c=>c.name==='Frightened'&&(c.value??1)>0)?60:30):0;
 const nose=owns(actor,roots.sensitiveNose)?30:0;
 const tongue=owns(actor,roots.serpentsTongue)?30:0;
 const animal=owns(actor,roots.animalSenses)&&actor.versatileChoices?.animalSense==='scent'?30:0;
 const natural=owns(actor,roots.naturalSenses)&&actor.versatileChoices?.naturalSense==='scent'?30:0;
 const heritageId=actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage
  ?heritageSourceFacts(actor.playerAncestry,actor.playerHeritage)?.id:undefined;
 const heritage=heritageId&&scentHeritages.has(heritageId)?30:0;
 const range=Math.max(fearsense,nose,tongue,animal,natural,heritage);
 return range>0?range:undefined;
}
const gremlinHide:Root={feat:'Gremlin Hide',sourceId:'feats:jc7FwozKhGJsp8Fp',trait:'gremlin',minimumLevel:9};
/** Gremlin Hide's other side: weakness to cold iron. */
export const ancestryWeaknesses=(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>):NonNullable<Combatant['weaknesses']>=>
 matchesAncestryFeat([gremlinHide.trait],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,gremlinHide,revision)?.level??0)>=gremlinHide.minimumLevel?[{type:'cold iron',value:Math.floor(pc.level/2)}]:[];
/** Formation Training: beside two hobgoblin allies, +1 to Armor Class and saves, and +2 to Reflex saves against areas. */
export function formationTraining(actor:Owner&Combatant,everyone:readonly Combatant[]|undefined,reflexVsArea=false):NumericModifier[]{
 if(!everyone||!owns(actor,roots.formationTraining))return [];
 const beside=everyone.filter(c=>c.id!==actor.id&&c.side===actor.side&&!c.defeated&&isNear(actor,c,5)&&c.traits?.some(t=>t.trim().toLowerCase()==='hobgoblin'));
 return beside.length>1?[modifier(roots.formationTraining,reflexVsArea?2:1)]:[];
}
/** What an ancestry action is giving right now; `ancestryTimedActions.ts` starts it and the shared timed-effect owner ends it. */
const running=(actor:Pick<Combatant,'compiledEffects'>,id:string):boolean=>!!actor.compiledEffects?.groups.some(g=>g.sourceId===id);
export function ancestryTremorsenseRange(actor:Owner&Pick<Combatant,'compiledEffects'>):number|undefined{
 return owns(actor,roots.earthsense)||owns(actor,roots.naturalSenses)&&actor.versatileChoices?.naturalSense==='tremorsense'?30:running(actor,'feats:nKkbEKbE9vfKWKdd')?20:undefined; // Echoes in Stone
}
/** Sheltering Wing covers its owner against spells as well as in Armor Class. */
export const shelteringWingSave=(actor:Pick<Combatant,'compiledEffects'>,againstSpell:boolean):number=>againstSpell&&running(actor,'feats:iY08DGiUW8MVBR5k')?2:0;
/** Bristle adds to the damage of a quills unarmed attack. */
export const bristleDamage=(actor:Pick<Combatant,'compiledEffects'>,weapon:{readonly name:string;readonly traits:readonly string[]}):NumericModifier[]=>
 running(actor,'feats:1gAehVvstGY885kJ')&&/^quills$/i.test(weapon.name.trim())&&weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')?[{source:'Bristle',type:'circumstance',value:1}]:[];
/** Uncanny Awareness: moving air and vibration give nearby creatures away. */
export const ancestryMotionSenseRange=(actor:Owner):number|undefined=>owns(actor,roots.uncannyAwareness)?30:undefined;
/** Sea Swarmer has no published rule to read, unlike Pack Tactics and Squad Tactics. */
export const ownsSeaSwarmer=(actor:Owner):boolean=>owns(actor,roots.seaSwarmer);
/** Quietus Strikes: void damage to the living and vitality damage to undead, more with a +3 potency rune. */
export const quietusDamage=(actor:Owner,potency:number):number=>owns(actor,roots.quietus)?potency>=3?2:1:0;
const lineages={'Arcane Dragonblood':'arcane','Divine Dragonblood':'divine','Occult Dragonblood':'occult','Primal Dragonblood':'primal'} as const;
/** Traditional Resistances: AC and saves against magic of the lineage's own tradition. */
export function traditionalResistances(actor:Owner,traits?:readonly string[],inflicts?:readonly string[]):NumericModifier[]{
 const tags=new Set((traits??[]).map(t=>t.trim().toLowerCase()));
 if(!tags.size||!owns(actor,roots.traditional)||!actor.feats!.some(f=>f.category==='Ancestry'&&f.name in lineages&&tags.has(lineages[f.name as keyof typeof lineages])))return [];
 return [{source:roots.traditional.sourceId,type:'status',value:tags.has('sleep')||inflicts?.some(c=>c.trim().toLowerCase()==='paralyzed')?2:1}];
}
/** Conditions an ancestry feat gives once a Strike has dealt damage. */
export function ancestryHitConditions(attacker:Combatant,defender:Combatant,hit:{critical:boolean;weapon?:WeaponAttack;slashOrPierce:boolean}):{on:'attacker'|'defender';source:{id:string;kind:'feat';name:string};condition:ConditionInstance}[]{
 const out:ReturnType<typeof ancestryHitConditions>=[],give=(root:Root,on:'attacker'|'defender',condition:ConditionInstance)=>out.push({on,source:{id:root.sourceId,kind:'feat',name:root.feat},condition});
 if(owns(defender,roots.ambersoul)&&hit.slashOrPierce&&hit.weapon&&!hit.weapon.isRanged)
  give(roots.ambersoul,'attacker',{name:'Ambersoul Sap',value:1,vsId:hit.weapon.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'end'});
 if(!hit.critical)return out;
 const round={sourceId:attacker.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start' as const};
 if(owns(attacker,roots.fiendTrampling)&&defender.conditions.some(c=>['Prone','Grabbed','Restrained'].includes(c.name)))give(roots.fiendTrampling,'defender',{name:'No Reactions',...round});
 if(owns(attacker,roots.tombWatcher)&&defender.traits?.some(t=>t.trim().toLowerCase()==='undead'))give(roots.tombWatcher,'defender',{name:'Enfeebled',value:1,...round});
 if(owns(defender,roots.corneredFury)&&attacker.side!==defender.side&&creatureSizeRank(attacker.size)>creatureSizeRank(defender.size))
  give(roots.corneredFury,'attacker',{name:'Off-Guard',vsId:defender.id,sourceId:defender.id,applicationId:roots.corneredFury.sourceId+':'+defender.id,durationRounds:1,expiresOnId:defender.id,expiresAt:'end'});
 return out;
}
/** Hungry Goblin: temporary Hit Points for a minute when its jaws leave a bleeding wound. */
export const hungryGoblinHp=(attacker:Owner,weapon:WeaponAttack|undefined):number=>weapon&&/^(?:jaws|bite)$/i.test(weapon.name.trim())&&owns(attacker,roots.hungryGoblin)?Math.max(1,Math.floor((attacker.level??1)/2)):0;
export const HUNGRY_GOBLIN={id:roots.hungryGoblin.sourceId,kind:'feat' as const,name:roots.hungryGoblin.feat};
export function ancestryEcholocationRange(actor:Owner):number|undefined{
 return owns(actor,roots.naturalSenses)&&actor.versatileChoices?.naturalSense==='echolocation'?10:undefined;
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
export function blastResistance(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>&Partial<Pick<CharacterSheet,'versatileChoices'>>):NonNullable<Combatant['resistances']>{
 const blast=matchesAncestryFeat(['dwarf'],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,roots.blast,revision)?.level??0)>=5?
 [{type:'fire',value:3},{type:'sonic',value:3}]:[];
 const dualbornElements=matchesAncestryFeat(['suli'],pc.ancestry,pc.heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,roots.dualborn,revision)
  ?[...new Set(pc.versatileChoices?.dualbornElements??[])].filter(e=>e==='air'||e==='earth'||e==='fire'||e==='water'):[];
 const dualborn=dualbornElements.length===2?dualbornElements.map(type=>({type,value:Math.max(1,Math.floor(pc.level/2))})):[];
 const benefactorType=pc.heritage.trim().toLowerCase()==='dragonscaled kobold'&&matchesAncestryFeat(['kobold'],pc.ancestry,pc.heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,roots.benefactorsResistance,revision)
  ?pc.versatileChoices?.benefactorDamage:undefined;
 const benefactor=benefactorType?[{type:benefactorType,value:Math.max(1,Math.floor(pc.level/2))}]:[];
 const jewel=matchesAncestryFeat(['sarangay'],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,roots.wardingJewel,revision)?.level??0)>=5?
 [{type:'piercing',value:1+Math.floor((pc.level-1)/4)},{type:'slashing',value:Math.floor((pc.level-1)/4)}]:[];
 return [...blast,...jewel,...chosenAncestryResistances(pc),...dualborn,...benefactor,...passiveResistances.filter(r=>matchesAncestryFeat([r.trait],pc.ancestry,pc.heritage)&&(ownedFixedAncestrySource(pc.feats,pc.level,r,revision)?.level??0)>=r.minimumLevel).map(r=>({type:r.type,value:'fixed' in r?r.fixed:Math.max(1,Math.floor(pc.level/2))}))];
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
 const breath=actor.versatileChoices?.koboldBreathBenefactor?.damageType;
 if(breath&&owns(actor,roots.benefactorsStrike))results.push({type:breath,formula:'1',category:'persistent'});
 const heritage=actor.playerHeritage?.trim().toLowerCase();
 if(owns(actor,roots.fang)&&((heritage==='razortooth goblin'&&weapon.id==='ancestry-heritage-razortooth-jaws')||(heritage==='irongut goblin'&&weapon.id==='ancestry-feat-fang-sharpener-jaws'))&&Number.isSafeInteger(weaponDice)&&weaponDice>0)
 results.push({type:'bleed',formula:String(weaponDice),category:'persistent'});
 return results;
}

/** Torch Goblin, while its owner burns with persistent fire damage. */
export function burningTorchGoblin(actor:Owner&Pick<Combatant,'conditions'>):boolean{
 return actor.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType?.trim().toLowerCase()==='fire')&&owns(actor,roots.torchGoblin);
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

/** Live HP and active ancestry speed conditions, not permanently raised ancestry Speed. */
export function ancestryAllSpeedModifiers(actor:Combatant):NumericModifier[]{
 const out:NumericModifier[]=[];
 if(owns(actor,roots.bloodsoaked)&&actor.maxHp>0&&actor.currentHp>0&&actor.currentHp*2<=actor.maxHp)
  out.push({source:roots.bloodsoaked.sourceId,type:'status',value:10});
 if(actor.conditions.some(c=>c.name==='Invigorating Melody'))
  out.push({source:'feats:mKbj1ayP2JXyFBYX',type:'status',value:5});
 if(actor.conditions.some(c=>c.name==='Plane-Stepping Dash'))
  out.push({source:'feats:s6C5jtru8j0sONa6',type:'status',value:5});
 return out;
}
/** Land-Speed-only ancestry condition penalties: -10 ft on a hit, -15 ft on a critical hit. */
const legStrikes={'Leech-Clip':'feats:OZtoTusMmCJymObT','Kneecap':'feats:1muxLx8Vacn2SLHc'} as const;
export function ancestryLandSpeedModifiers(actor:Combatant):NumericModifier[]{
 return actor.conditions.flatMap(c=>c.name in legStrikes&&Number.isFinite(c.value)&&(c.value??0)>0?[{source:legStrikes[c.name as keyof typeof legStrikes],type:'status' as const,value:-c.value!}]:[]);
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
/** Unarmored scaled defenses (Scales of Steel, Scaly Hide): +1 item bonus (+2 at
 * 5th level) with Dex cap +3, cumulative with explorer's clothing potency runes. */
export function ancestryUnarmoredAc(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>):{itemBonus:number;dexCap:number}|undefined{
 const active=[roots.scalesOfSteel,roots.scalyHide].some(r=>
  matchesAncestryFeat([r.trait],pc.ancestry,pc.heritage)&&!!ownedFixedAncestrySource(pc.feats,pc.level,r,revision));
 return active?{itemBonus:pc.level>=5?2:1,dexCap:3}:undefined;
}
export function ownsFerrousoul(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>):boolean{
 return matchesAncestryFeat([roots.ferrousoul.trait],pc.ancestry,pc.heritage)&&!!ownedFixedAncestrySource(pc.feats,pc.level,roots.ferrousoul,revision);
}
export function ownsSpiritCoffin(actor:Owner):boolean{
 return owns(actor,roots.spiritCoffin);
}
export function ownsRemorselessLash(actor:Owner):boolean{
 return owns(actor,roots.remorselessLash);
}
/** Twitchy (feats:Bni2NcuQn6Z546RE): +1 circumstance bonus to initiative (+4 if
 * an opponent uses Deception or Diplomacy for initiative) and +1 to AC and saves vs hazards. */
export function twitchyInitiativeModifiers(actor:Owner,opponentUsesSocial=false):NumericModifier[]{
 return owns(actor,roots.twitchy)?[modifier(roots.twitchy,opponentUsesSocial?4:1)]:[];
}
export function twitchyHazardDefenseModifiers(actor:Owner,isHazard?:boolean):NumericModifier[]{
 return isHazard===true&&owns(actor,roots.twitchy)?[modifier(roots.twitchy,1)]:[];
}
/** Permanent innate medium armor granted by level-1 ancestry feats/heritages:
 * Reinforced Chassis (Automaton), Tough Skin (Lethoci/Xyloshi Kashrishi),
 * and Hardshell Surki Carapace. */
export function ancestryInnateArmor(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>):ArmorCatalogItem|undefined{
 const heritageId=heritageSourceFacts(pc.ancestry,pc.heritage)?.id;
 if(heritageId==='heritages:qKn9k3TQt0gsOLn7')
  return {id:'hardshell_surki_carapace',sourceId:'equipment:iwsNMFqLdORjkotL',name:'Hardshell Surki Carapace',category:'medium',acBonus:4,dexCap:1};
 if(matchesAncestryFeat(['automaton'],pc.ancestry,pc.heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,roots.reinforcedChassis,revision))
  return {id:'reinforced_chassis',sourceId:'equipment:U5IGgD7Z225OPnhK',name:'Reinforced Chassis',category:'medium',acBonus:pc.level>=10?5:pc.level>=5?4:3,dexCap:1};
 if(matchesAncestryFeat(['kashrishi'],pc.ancestry,pc.heritage)&&(heritageId==='heritages:Csezts78L4FMaskB'||heritageId==='heritages:FLWUYM2XxYwnIDQf')&&ownedFixedAncestrySource(pc.feats,pc.level,roots.toughSkin,revision))
  return {id:'tough_skin',sourceId:'equipment:7cy9gLlKX2vNja0a',name:'Tough Skin',category:'medium',acBonus:4,dexCap:1};
 return undefined;
}
/** Coral Symbiotes (feats:1UPzQIIa4i1dsg68): persistent poison recovery DC 10 (assisted DC 5). */
export function coralSymbiotesPoisonRecovery(actor:Owner,type:string):boolean{
 return type==='poison'&&owns(actor,roots.coralSymbiotes);
}
/** Scavenger's Search (feats:zaGD9Og2p8Opa0oJ): +2 circumstance to Seek objects, secret doors, or traps/hazards within 30 ft. */
export function scavengersSearchModifiers(actor:Owner,opts:{action?:string;findingTrap?:boolean;findingSecretDoor?:boolean;distanceFt?:number;targetTraits?:readonly string[]}):NumericModifier[]{
 if(opts.action!=='seek'||!owns(actor,roots.scavengersSearch))return [];
 if(typeof opts.distanceFt==='number'&&(!Number.isFinite(opts.distanceFt)||opts.distanceFt<0||opts.distanceFt>30))return [];
 const isObjectTarget=opts.findingTrap===true||opts.findingSecretDoor===true||!!opts.targetTraits?.some(t=>['object','hazard','trap','secret-door'].includes(t.trim().toLowerCase()));
 return isObjectTarget?[modifier(roots.scavengersSearch,2)]:[];
}
/** Web Walker (feats:KXUVAI6SDtxwjO7t): +2 circumstance bonus to AC against web effects. */
export function webWalkerAcModifiers(actor:Owner,traits?:readonly string[]):NumericModifier[]{
 return traits?.some(t=>t.trim().toLowerCase()==='web')&&owns(actor,roots.webWalker)?[modifier(roots.webWalker,2)]:[];
}
/** Pyrophilic Recovery (feats:BF5B2kDrSruQpqgS): regain up to half level (min 1) HP
 * at start of next turn, capped at half the HP lost from fire damage. */
export function pyrophilicRecoveryAmount(actor:Owner,fireHpLost:number):number{
 if(!owns(actor,roots.pyrophilicRecovery)||!Number.isFinite(fireHpLost)||fireHpLost<=0)return 0;
 const maxByLevel=Math.max(1,Math.floor((actor.level??1)/2));
 return Math.min(maxByLevel,Math.floor(fireHpLost/2));
}
/** Proximity Alert (feats:enRKfPyCLU5FMUOX): +2 circumstance bonus to Perception initiative rolls. */
export function proximityAlertInitiativeModifiers(actor:Owner,statistic='perception'):NumericModifier[]{
 return statistic==='perception'&&owns(actor,roots.proximityAlert)?[modifier(roots.proximityAlert,2)]:[];
}
/** Combined ancestry initiative circumstance bonuses (Twitchy + Perception-only Proximity Alert). */
export function ancestryInitiativeModifiers(actor:Owner,statistic='perception',opponentUsesSocial=false):NumericModifier[]{
 return [...twitchyInitiativeModifiers(actor,opponentUsesSocial),...proximityAlertInitiativeModifiers(actor,statistic)];
}
/** Cynical (feats:Vxs9btOk61C7KpP2): +1 circumstance bonus to Perception DC against Lies and Impersonations. */
export function cynicalPerceptionDcModifiers(actor:Owner,against?:'lie'|'impersonate'|string):NumericModifier[]{
 return (against==='lie'||against==='impersonate')&&owns(actor,roots.cynical)?[modifier(roots.cynical,1)]:[];
}
/** Elven Aloofness (feats:y7Or0CbcQBDdS9yG): non-elf Coerce failure becomes critical failure,
 * and non-elf Demoralize temporary immunity lasts 1 day (86400s) instead of 10 minutes (600s). */
function isElfOrigin(actor?:Pick<Combatant,'playerAncestry'|'playerHeritage'|'traits'>):boolean{
 if(!actor)return false;
 if(actor.playerAncestry&&matchesAncestryFeat(['elf'],actor.playerAncestry,actor.playerHeritage??''))return true;
 return !!actor.traits?.some(t=>t.trim().toLowerCase()==='elf');
}
export function elvenAloofnessDemoralizeImmunitySeconds(target:Owner,attacker?:Pick<Combatant,'playerAncestry'|'playerHeritage'|'traits'>):number{
 return owns(target,roots.elvenAloofness)&&!isElfOrigin(attacker)?86400:600;
}
export function elvenAloofnessCoerceDegree(target:Owner,attacker:Pick<Combatant,'playerAncestry'|'playerHeritage'|'traits'>|undefined,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='failure'&&owns(target,roots.elvenAloofness)&&!isElfOrigin(attacker)?'criticalFailure':degree;
}
/** Fiend Worshipper (feats:3tD1qyKmHH1XWK4G): Strikes against frightened targets deal +1 mental damage (unholy). */
export function fiendWorshipperBonusDamage(attacker:Owner,target:Pick<Combatant,'conditions'>):{amount:number;type:'mental';trait:'unholy'}|undefined{
 return owns(attacker,roots.fiendWorshipper)&&target.conditions.some(c=>c.name==='Frightened'&&(c.value??1)>0)?{amount:1,type:'mental',trait:'unholy'}:undefined;
}
/** Ambersoul (feats:4fK5Ydicz76coNkj): melee slashing/piercing damage coats attacker's weapon in sap (-1 circ). */
export function ownsAmbersoul(actor:Owner):boolean{
 return owns(actor,roots.ambersoul);
}
/** Ancestry modifiers to an attack roll (Ambersoul Sap, Avenge in Glory, Mutate Weapon). */
export function ancestryWeaponAttackModifiers(attacker:Pick<Combatant,'conditions'|'tempHp'|'temporaryHpSource'>,weaponId:string):NumericModifier[]{
 const out:NumericModifier[]=[];
 if(attacker.conditions.some(c=>c.name==='Ambersoul Sap'&&(!c.vsId||c.vsId===weaponId)))
  out.push({source:'feats:4fK5Ydicz76coNkj',type:'circumstance',value:-1});
 for(const c of attacker.conditions)if(c.name==='Altered Weapon'&&c.weaponId===weaponId&&c.weaponChange?.attackStatus)out.push({source:c.applicationId!,type:'status',value:c.weaponChange.attackStatus});
 return [...out,...avengeInGloryDamageModifiers(attacker),...celebrationModifiers(attacker)];
}
/** Avenge in Glory (feats:gKDRnsBPBdhJB0FI): +1 circumstance bonus to attack and damage rolls while its temporary Hit Points last. */
export function avengeInGloryDamageModifiers(attacker:Pick<Combatant,'tempHp'|'temporaryHpSource'>):NumericModifier[]{
 return attacker.tempHp>0&&attacker.temporaryHpSource==='feats:gKDRnsBPBdhJB0FI'?[{source:'feats:gKDRnsBPBdhJB0FI',type:'circumstance',value:1}]:[];
}
/** Hasty Celebration (feats:Rb3ndqSyDUa6KvOL): +2 circumstance to the attack and damage rolls of allies who saw it. */
export function celebrationModifiers(attacker:Pick<Combatant,'conditions'>):NumericModifier[]{
 return attacker.conditions.some(c=>c.name==='Hasty Celebration')?[{source:'feats:Rb3ndqSyDUa6KvOL',type:'circumstance',value:2}]:[];
}
/** Elemental Assault (feats:OKSsFlHY5UKc4dKu): active Strikes deal +1d6 matching elemental damage. */
export function elementalAssaultDamage(attacker:Pick<Combatant,'conditions'>):{formula:'1d6';type:'electricity'|'bludgeoning'|'fire'|'cold'}|undefined{
 const cond=attacker.conditions.find(c=>c.name==='Elemental Assault');
 const type=cond?.note;
 return type==='electricity'||type==='bludgeoning'||type==='fire'||type==='cold'?{formula:'1d6',type}:undefined;
}
/** Winter Cat Senses (feats:Ds1waj86N4Z2gCMN) & Ash-Piercing Gaze (feats:OOfnNPATNt6Tvji4):
 * automatically bypass concealment caused solely by ice/snow or smoke/mist. */
export function ignoresAncestryConcealmentCause(actor:Owner,cause:'ice'|'snow'|'smoke'|'mist'):boolean{
 if((cause==='ice'||cause==='snow')&&actor.playerHeritage?.trim().toLowerCase()==='winter catfolk'&&owns(actor,roots.winterCatSenses))return true;
 if((cause==='smoke'||cause==='mist')&&owns(actor,roots.ashPiercingGaze))return true;
 return false;
}
/** Improvisational Defender (feats:KQVE4FsDd9RFpWRz): waive the -2 item penalty on improvised or shoddy weapons. */
export function improvisationalDefenderApplies(actor:Owner,weapon:Pick<WeaponAttack,'traits'>&{shoddy?:boolean;improvised?:boolean}):boolean{
 const isImpOrShoddy=weapon.shoddy===true||weapon.improvised===true||weapon.traits.some(t=>{const k=t.trim().toLowerCase();return k==='improvised'||k==='shoddy';});
 return isImpOrShoddy&&owns(actor,roots.improvisationalDefender);
}
/** Aeonbound (feats:SXaQi6cZ58mvz9rV) & Internal Cohesion (feats:db0RHtFGhCfMx8vT):
 * Treat Wounds on this creature needs no healer's toolkit, and 1/day upgrades failure/crit-failure by 1 step. */
export function ownsTreatWoundsCohesion(actor:Owner):'Aeonbound'|'Internal Cohesion'|undefined{
 if(owns(actor,roots.aeonbound))return 'Aeonbound';
 if(owns(actor,roots.internalCohesion))return 'Internal Cohesion';
 return undefined;
}
export function treatWoundsCohesionUpgradeEligible(actor:Owner&Pick<Combatant,'daily'>,degree:DegreeOfSuccess):boolean{
 const name=ownsTreatWoundsCohesion(actor);
 return !!name&&(degree==='failure'||degree==='criticalFailure')&&!(actor.daily?.ancestryUses??[]).includes(name);
}
export function applyTreatWoundsCohesionUpgrade<T extends Owner&Pick<Combatant,'daily'>>(actor:T,degree:DegreeOfSuccess):{actor:T;degree:DegreeOfSuccess}{
 const name=ownsTreatWoundsCohesion(actor);
 if(!name||!treatWoundsCohesionUpgradeEligible(actor,degree))throw Error('Treat Wounds cohesion upgrade is not eligible');
 const nextDegree:DegreeOfSuccess=degree==='criticalFailure'?'failure':'success';
 return {actor:{...actor,daily:{...actor.daily,ancestryUses:[...new Set([...(actor.daily?.ancestryUses??[]),name])]}},degree:nextDegree};
}
/** Unassuming Dedication (feats:A1RzkLCj7mXJI1IY): +1 circumstance bonus to downtime activity checks. */
export function ancestryDowntimeModifiers(pc:Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'|'feats'>):NumericModifier[]{
 return owns(sheetOwner(pc),roots.unassumingDedication)?[modifier(roots.unassumingDedication,1)]:[];
}
const sheetOwner=(pc:Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'|'feats'>):Owner=>({side:'pc',sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage,level:pc.level,feats:pc.feats});
/** Whether this hero's wounds can be Treated without a healer's toolkit, and what a failed treatment becomes: one step better, once a day. */
export const treatedWithoutToolkit=(pc:Parameters<typeof sheetOwner>[0]):boolean=>!!ownsTreatWoundsCohesion(sheetOwner(pc));
export function cohesionTreatment(pc:Parameters<typeof sheetOwner>[0],daily:Combatant['daily'],degree:DegreeOfSuccess):{degree:DegreeOfSuccess;spent?:'Aeonbound'|'Internal Cohesion'}{
 const actor={...sheetOwner(pc),daily};
 return treatWoundsCohesionUpgradeEligible(actor,degree)?{degree:applyTreatWoundsCohesionUpgrade(actor,degree).degree,spent:ownsTreatWoundsCohesion(actor)}:{degree};
}
/** Know Your Own (feats:o4LycqplO14zn6It): Recall Knowledge critical failure about elves becomes failure. */
export function ancestryRecallKnowledgeDegree(actor:Owner,degree:DegreeOfSuccess,topicTraits?:readonly string[]):DegreeOfSuccess{
 return degree==='criticalFailure'&&topicTraits?.some(t=>t.trim().toLowerCase()==='elf')&&owns(actor,roots.knowYourOwn)?'failure':degree;
}
/** Like a Roach (feats:uUSCoVhn5pWbkLgm): reduce Subsist downtime check DC by 2. */
export function ancestrySubsistDc(actor:Owner,baseDc:number):number{
 return owns(actor,roots.likeARoach)?Math.max(1,baseDc-2):baseDc;
}
/** Swimmer's Guidance (feats:uHuKvex8wUrGKdCj): ally starting turn within 30 ft in same body of water
 * gains a 10-foot swim Speed and upgrades critical failure on Swim to failure. */
export function swimmersGuidanceForAlly(merfolk:Owner&Pick<Combatant,'id'|'side'|'defeated'>,ally:Pick<Combatant,'id'|'side'|'defeated'>,distanceFt:number,sameBodyOfWater:boolean):{swimSpeedFt:10;upgradeSwimCritFailure:true}|undefined{
 if(merfolk.id===ally.id||merfolk.defeated||ally.defeated||(merfolk.side==='enemy')!==(ally.side==='enemy')||!sameBodyOfWater||distanceFt>30)return undefined;
 return owns(merfolk,roots.swimmersGuidance)?{swimSpeedFt:10,upgradeSwimCritFailure:true}:undefined;
}
/** Surface Skimmer (feats:nqtO5dNnxT4nZDbB): standard cover (+2 circ AC) vs attacks from creatures out of water while submerged. */
export function surfaceSkimmerCoverModifiers(defender:Owner,submergedNearSurface:boolean,attackerOutOfWater:boolean):NumericModifier[]{
 return submergedNearSurface&&attackerOutOfWater&&owns(defender,roots.surfaceSkimmer)?[modifier(roots.surfaceSkimmer,2)]:[];
}
/** Distracting Shadows (feats:vcfeHDoaWEZtEcfz): use creatures at least one size larger as cover for Hide and Sneak. */
const sizeOrder:Readonly<Record<string,number>>={Tiny:0,Small:1,Medium:2,Large:3,Huge:4,Gargantuan:5};
export function distractingShadowsCover(actor:Owner&Pick<Combatant,'size'>,coverCreatureSize?:string):boolean{
 if(!owns(actor,roots.distractingShadows)||!coverCreatureSize)return false;
 const mine=sizeOrder[actor.size??'Small'],theirs=sizeOrder[coverCreatureSize];
 return mine!==undefined&&theirs!==undefined&&theirs>=mine+1;
}
/** Vestigial Magicsense (feats:3GjfoEl3lbmhLin5): vague magicsense 30 ft. */
export function ancestryMagicsenseRange(actor:Owner):number|undefined{
 return owns(actor,roots.vestigialMagicsense)?30:undefined;
}
/** Vibrant Display (feats:txgCXcNMDe9kO7N8): 1/10min Feint vs all adjacent creatures' Perception DCs. */
const LONG_TONGUE:Root={feat:'Long Tongue',sourceId:'feats:OK8X6QFRuRxpBMcZ',trait:'tripkee',minimumLevel:5};
const TONGUE_TETHER:Root={feat:'Tongue Tether',sourceId:'feats:5j3nLvicUVmPqzA7',trait:'tripkee',minimumLevel:9};
const GREATER_TRANSFORMATION:Root={feat:'Greater Transformation',sourceId:'feats:FBT84wCK2Dv3GRVO',trait:'hungerseed',minimumLevel:9};
/** Greater Transformation: the oni form reaches 5 feet farther. */
export const oniFormReachBonus=(actor:Owner&Partial<Pick<Combatant,'conditions'>>):number=>actor.conditions?.some(c=>c.name==='Oni Form')&&owns(actor,GREATER_TRANSFORMATION)?5:0;
/** Long Tongue: how much farther a touch spell reaches. */
export const touchSpellReachBonus=(actor:Owner):number=>owns(actor,LONG_TONGUE)?5:0;
/** Tongue Tether: these need no free hand, and with Long Tongue they reach farther; undefined when the tongue cannot do it. */
export const tongueManeuverReach=(actor:Owner,action:string):number|undefined=>['disarm','reposition','trip'].includes(action)&&owns(actor,TONGUE_TETHER)?touchSpellReachBonus(actor):undefined;
export function ownsVibrantDisplay(actor:Owner):boolean{
 return owns(actor,roots.vibrantDisplay);
}
/** Fisheye (feats:6k2wqSQrwThpW7mq): 1/day eat a fish eye for 1 hour of Breath Control (+ olfactory). */
export function fisheyeEligible(actor:Owner&Pick<Combatant,'daily'>):boolean{
 return owns(actor,roots.fisheye)&&!(actor.daily?.ancestryUses??[]).includes('Fisheye');
}
export function activateFisheye<T extends Owner&Pick<Combatant,'daily'|'conditions'>>(actor:T,nowSeconds=0):T{
 if(!fisheyeEligible(actor))throw Error('Fisheye is not eligible');
 return {
  ...actor,
  daily:{...actor.daily,ancestryUses:[...new Set([...(actor.daily?.ancestryUses??[]),'Fisheye'])]},
  conditions:[...actor.conditions.filter(c=>c.name!=='Fisheye'),{name:'Fisheye',expiresAtSeconds:nowSeconds+3600,persistsAcrossEncounters:true}],
 };
}
/** Firefly Sprite (heritages:LU4i3qXtyzeTGWZQ), Darklands Light (feats:PBpItpKrQzk75yzl) & toggled Radiant Light (Radiant Circuitry / Crystal Luminescence):
 * 20-foot bright light and 40-foot dim light. */
export function ancestryNaturalLightRadii(actor:Owner&Partial<Pick<Combatant,'conditions'>>):{brightRadiusFt:number;dimRadiusFt:number}|undefined{
 const radiant=actor.conditions?.find(c=>c.name==='Radiant Light');
 if(radiant){const bright=radiant.value===40?40:20;return {brightRadiusFt:bright,dimRadiusFt:bright*2};}
 if(owns(actor,roots.darklandsLight)||actor.side==='pc'&&!!actor.playerAncestry&&!!actor.playerHeritage&&heritageSourceFacts(actor.playerAncestry,actor.playerHeritage)?.id==='heritages:LU4i3qXtyzeTGWZQ')return {brightRadiusFt:20,dimRadiusFt:40};
 return undefined;
}
/** Pheromonal Message (feats:baVAW4IDiCyKN8Q1): 60 ft (120 ft in water) brief ally-only olfactory message. */
export function pheromonalMessageRangeFt(actor:Owner,inWater=false):number|undefined{
 return owns(actor,roots.pheromonalMessage)?(inWater?120:60):undefined;
}
/** Arcane Communication (feats:Lb8mrOF3W2VGSOpA): touch telepathy (10 ft when enhanced) with shared language. */
export function arcaneCommunicationTelepathyFt(actor:Owner,enhanced=false):number|undefined{
 return owns(actor,roots.arcaneCommunication)?(enhanced?10:0):undefined;
}
/** Cat Nap (feats:zvtYsz9jk8tPvlpS): 1/hour 10-minute exploration nap grants temp HP = level for 1 hour. */
export function catNapEligible(actor:Owner,nowSeconds=0,lastUsedAtSeconds?:number):boolean{
 return owns(actor,roots.catNap)&&(lastUsedAtSeconds===undefined||nowSeconds-lastUsedAtSeconds>=3600);
}
export function applyCatNap<T extends Owner&Pick<Combatant,'tempHp'|'conditions'>>(actor:T,nowSeconds=0,lastUsedAtSeconds?:number):T{
 if(!catNapEligible(actor,nowSeconds,lastUsedAtSeconds))throw Error('Cat Nap is not eligible');
 const tempHp=Math.max(1,actor.level??1);
 return {
  ...actor,
  tempHp:Math.max(actor.tempHp,tempHp),
  conditions:[...actor.conditions.filter(c=>c.name!=='Cat Nap'),{name:'Cat Nap',value:tempHp,expiresAtSeconds:nowSeconds+3600,persistsAcrossEncounters:true}],
 };
}
/** Forge-Day's Rest (feats:ZxiAMposVPDNPwxI) & Native Waters (feats:AAYN41WtyMZaLV1N):
 * full-rest recovery adjustments. */
export function ancestryRestBenefits(actor:Owner,opts:{restHours?:number;waterBodyType?:'fresh'|'salt'|'none'}={}):{
 fastRecovery:boolean;
 awakeHoursBeforeFatigued:number;
 bonusHpRecovered:number;
 doomedFatiguedReduction:number;
}{
 const forge=owns(actor,roots.forgeDaysRest)&&(opts.restHours??8)>=12;
 const nativeChoice=actor.versatileChoices?.nativeWaters;
 const nativeMatch=owns(actor,roots.nativeWaters)&&!!nativeChoice&&opts.waterBodyType===nativeChoice;
 return {
  fastRecovery:forge,
  awakeHoursBeforeFatigued:forge?20:16,
  bonusHpRecovered:nativeMatch?Math.max(1,actor.level??1):0,
  doomedFatiguedReduction:nativeMatch?2:1,
 };
}
/** Mental Sustenance (feats:bLSd0y06QRjDYYMw) & Sunlit Vitality (feats:aBCvQ1x4W9bsrYPJ). */
export function ancestrySustenanceProfile(actor:Owner):{
 extraBreathRounds:number;
 weeklyRationServings?:number;
 photosynthesisDaysWithoutSun?:number;
 sunlightBottleGpPerWeek?:number;
}{
 const mental=owns(actor,roots.mentalSustenance);
 const sunlit=owns(actor,roots.sunlitVitality);
 return {
  extraBreathRounds:mental?5:0,
  ...(mental?{weeklyRationServings:1}:{}),
  ...(sunlit?{photosynthesisDaysWithoutSun:7,sunlightBottleGpPerWeek:4}:{}),
 };
}
/** Shapechanger's Intuition (feats:nbWkPLiUxagX8dCw): automatic secret Perception check
 * when within 10 ft of a transformed or Impersonating creature without Seeking. */
export function shapechangersIntuitionTriggers(observer:Owner,target:{transformed?:boolean;impersonating?:boolean},distanceFt:number):boolean{
 return (target.transformed===true||target.impersonating===true)&&distanceFt<=10&&owns(observer,roots.shapechangersIntuition);
}
/** Shadow of the Wilds (feats:kDklfrprKTuTpcEE) & Snow May (feats:pP4pbFBg5GAgcOE9):
 * automatic Cover Tracks plus Snow May ice/snow/cold benefits. */
export function automaticCoverTracks(actor:Owner,env:{urban?:boolean;arcticIceOrSnow?:boolean}):boolean{
 if(!env.urban&&owns(actor,roots.shadowOfTheWilds))return true;
 if(env.arcticIceOrSnow&&owns(actor,roots.snowMay))return true;
 return false;
}
export function snowMayBenefits(actor:Owner):{ignoreIceUnevenGround:true;ignoreSnowDifficultTerrain:true;ignoreColdFatigueAcceleration:true}|undefined{
 return owns(actor,roots.snowMay)?{ignoreIceUnevenGround:true,ignoreSnowDifficultTerrain:true,ignoreColdFatigueAcceleration:true}:undefined;
}
/** Tanuki Change Shape forms unlocked by Everyday Form (feats:fsovjV7yFMGiVs6z)
 * and Teakettle Form (feats:U8rjCtUuk6qhFyZs). */
export function tanukiChangeShapeForms(actor:Owner):{
 everydayHumanoid:boolean;
 teakettleObject?:{maxBulk:1;canSpeak:true;canAttack:false;canCast:false;movement:'crawl-only'};
}{
 const everydayHumanoid=owns(actor,roots.everydayForm);
 const teakettle=owns(actor,roots.teakettleForm);
 return {
  everydayHumanoid,
  ...(teakettle?{teakettleObject:{maxBulk:1,canSpeak:true,canAttack:false,canCast:false,movement:'crawl-only'}}:{}),
 };
}
/** Lesser Enhance Venom (feats:jxUPlkB2kFuZKXef): upgrades Vishkanya Envenom to
 * Lesser Vishkanyan Venom (1/hour, Fort save, 6 rounds: 1d6 / 1d6 / 2d6 poison). */
export function vishkanyaEnvenomProfile(actor:Owner):{
 name:string;
 frequency:'1/day'|'1/hour';
 save:'fortitude';
 maxDurationRounds:6;
 stages:readonly {damage:string;type:'poison';durationRounds:1}[];
}|undefined{
 if(!actor.playerAncestry||!matchesAncestryFeat(['vishkanya'],actor.playerAncestry,actor.playerHeritage??''))return undefined;
 if(owns(actor,roots.lesserEnhanceVenom)){
  return {
   name:'Lesser Vishkanyan Venom',
   frequency:'1/hour',
   save:'fortitude',
   maxDurationRounds:6,
   stages:[
    {damage:'1d6',type:'poison',durationRounds:1},
    {damage:'1d6',type:'poison',durationRounds:1},
    {damage:'2d6',type:'poison',durationRounds:1},
   ],
  };
 }
 return {
  name:'Minor Vishkanyan Venom',
  frequency:'1/day',
  save:'fortitude',
  maxDurationRounds:6,
  stages:[
   {damage:'1d4',type:'poison',durationRounds:1},
   {damage:'1d4',type:'poison',durationRounds:1},
   {damage:'1d4',type:'poison',durationRounds:1},
  ],
 };
}
/** Tupilaq Carver (feats:m9tKNsZQQjHdsmEN): +4 status bonus to Perception checks
 * for a summoned construct to sense or locate a target whose body portion was included. */
export function tupilaqCarverPerceptionBonus(summoner:Owner,hasTargetBodyPortion:boolean):NumericModifier[]{
 return hasTargetBodyPortion&&owns(summoner,roots.tupilaqCarver)?[{source:roots.tupilaqCarver.sourceId,type:'status',value:4}]:[];
}
/** Saoc Astrology (feats:csoGdGuWasEw3boD): active circumstance bonus/penalty to next skill check. */
export function saocAstrologySkillModifier(actor:Pick<Combatant,'conditions'>):NumericModifier[]{
 const cond=actor.conditions.find(c=>c.name==='Saoc Astrology');
 if(!cond||typeof cond.value!=='number'||cond.value===0)return [];
 return [{source:'feats:csoGdGuWasEw3boD',type:'circumstance',value:cond.value}];
}

const beastOfBurdenRoot:Root={feat:'Beast of Burden',sourceId:'feats:ra23dnNfwyIE3vTY',trait:'minotaur',minimumLevel:5};
const agelessPatienceRoot:Root={feat:'Ageless Patience',sourceId:'feats:k8nWKHLYvAKMuwLd',trait:'elf',minimumLevel:5};
const defensiveNeedlesRoot:Root={feat:'Defensive Needles',sourceId:'feats:B9IytVeJ1SMSJawB',trait:'leshy',minimumLevel:5};
const needleHeritages=new Set(['heritages:C2l5bP8Y7e7v2i1j','heritages:5Q0I8K3c7hF3e2l1']);

/** Beast of Burden (Minotaur L5, feats:ra23dnNfwyIE3vTY): +4 to encumbered and
 * maximum Bulk limits, and rest normally in medium armor without Fatigue. */
export function ownsBeastOfBurden(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'feats'|'level'>):boolean{
 return pc.level>=5&&matchesAncestryFeat(['minotaur'],pc.ancestry,pc.heritage)&&
  (ownedFixedAncestrySource(pc.feats,pc.level,beastOfBurdenRoot,revision)?.level??0)>=5;
}

/** Ageless Patience (Elf L5, feats:k8nWKHLYvAKMuwLd): voluntarily spend twice as
 * much time on a Perception or skill check (1 action or longer) for +2
 * circumstance bonus and no automatic natural-1 degree downgrade. */
export function ownsAgelessPatience(actor:Owner):boolean{
 return owns(actor,agelessPatienceRoot);
}
export function agelessPatienceModifiers(actor:Owner,doubleTime:boolean):NumericModifier[]{
 return doubleTime&&ownsAgelessPatience(actor)?[modifier(agelessPatienceRoot,2)]:[];
}
export function agelessPatienceDegree(actor:Owner,doubleTime:boolean,naturalRoll:number,total:number,dc:number,degree:DegreeOfSuccess):DegreeOfSuccess{
 if(!doubleTime||naturalRoll!==1||!ownsAgelessPatience(actor))return degree;
 const delta=total-dc;
 return delta>=10?'criticalSuccess':delta>=0?'success':delta>-10?'failure':'criticalFailure';
}

/** Defensive Needles (Leshy L5, feats:B9IytVeJ1SMSJawB; Cactus/Pine Leshy):
 * when Grabbed or hit by an adjacent creature's unarmed attack, deal
 * ceil(level/4) piercing damage (2 at L5, 3 at L9, 4 at L13, 5 at L17). */
export function defensiveNeedlesDamage(defender:Owner):number{
 if(!owns(defender,defensiveNeedlesRoot))return 0;
 const heritageName=(defender.playerHeritage??'').trim().toLowerCase();
 const heritageId=defender.playerAncestry&&defender.playerHeritage?heritageSourceFacts(defender.playerAncestry,defender.playerHeritage)?.id:undefined;
 if(!/cactus leshy|pine leshy/.test(heritageName)&&!(heritageId&&needleHeritages.has(heritageId)))return 0;
 return Math.max(2,Math.ceil((defender.level??5)/4));
}

