import type {CharacterSheet,Combatant,AuthoredSocialContext} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ancestryIdentity,ancestrySourceFacts} from './characterSourceFacts';
import type {NumericModifier} from './rules/resolution/modifiers';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const bindings=[
 {feat:'Story Crooner',sourceId:'feats:Lug2p9E065L05Rhi',trait:'strix',minimumLevel:1,skill:'performance',actions:['perform'],targets:['strix'],value:1},
 {feat:'Aquatic Conversationalist',sourceId:'feats:ZOOP2RzRJnpVqnCr',trait:'azarketi',minimumLevel:5,skill:'diplomacy',actions:['make-impression','make-impression-noble'],targets:['aquatic','amphibious'],requireTargets:['animal'],value:1},
 {feat:'Nocturnal Charm',sourceId:'feats:kJfLBPtiVi5LQu0v',trait:'dhampir',minimumLevel:1,skill:'deception',actions:['lie'],targets:['humanoid'],ownerHumanoid:true,value:1},
 {feat:'Nocturnal Charm',sourceId:'feats:kJfLBPtiVi5LQu0v',trait:'dhampir',minimumLevel:1,skill:'diplomacy',actions:['gather-information','make-impression','make-impression-noble'],targets:['humanoid'],ownerHumanoid:true,value:1},
 {feat:'Friend to All',sourceId:'feats:J3e8PbJOzb3K9Enj',trait:'faun',minimumLevel:1,skill:'diplomacy',actions:['make-impression','request','gather-information'],targets:['aberration','animal','beast','celestial','construct','dragon','elemental','fiend','fungus','monitor','ooze','plant','spirit','undead'],excludeTargets:['fey','humanoid'],value:2},
 {feat:'Natural Ambassador',sourceId:'feats:SEvwIS22R92vDDMk',trait:'awakened-animal',minimumLevel:5,skill:'diplomacy',actions:['make-impression','request','gather-information','coerce'],targets:['animal'],value:1},
 {"feat":"Voice of the Night","sourceId":"feats:5VkVWZq7ZqH6RaAW","trait":"dhampir","minimumLevel":1,"skill":"diplomacy","actions":["make-impression"],"targets":["bat","rat","wolf"],"requireTargets":["animal"],"value":1},
 {"feat":"Speak with Bats","sourceId":"feats:AFXY5eM4IQuo5Ygj","trait":"sprite","minimumLevel":1,"skill":"diplomacy","actions":["make-impression","request"],"targets":["bat"],"requireTargets":["animal"],"value":2},
 {"feat":"Monstrous Peacemaker","sourceId":"feats:ZZzgqFTOtUgnzSLZ","trait":"dromaar","minimumLevel":1,"skill":"diplomacy","actions":["make-impression","request","gather-information"],"targets":["giant","goblin","kobold","orc"],"value":1},
 {"feat":"Monstrous Peacemaker","sourceId":"feats:ZZzgqFTOtUgnzSLZ","trait":"dromaar","minimumLevel":1,"skill":"perception","actions":["sense-motive"],"targets":["giant","goblin","kobold","orc"],"value":1},
 {
  "feat": "Voice of the Elements",
  "sourceId": "feats:2m94GSxJIkQZ5Xnt",
  "trait": "dragonblood",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "elemental"
  ],
  "value": 1
 },
 {
  "feat": "Animal Elocutionist",
  "sourceId": "feats:evwCimenReYvcruj",
  "trait": "gnome",
  "minimumLevel": 1,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Animal Speaker",
  "sourceId": "feats:z0Bwy7lxU3DIugpo",
  "trait": "sprite",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Animal Soul Siblings",
  "sourceId": "feats:3omfgwa6waDNj0Eg",
  "trait": "reincarnated",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "gather-information"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Creative Prodigy",
  "sourceId": "feats:3J0NxeHcA1h9eToK",
  "trait": "nephilim",
  "minimumLevel": 1,
  "skill": "performance",
  "actions": [
   "make-impression"
  ],
  "targets": [],
  "value": 1
 },
 {
  "feat": "You're So Cute!",
  "sourceId": "feats:z5meCd4ZidBAPtUt",
  "trait": "awakened-animal",
  "minimumLevel": 1,
  "skill": "performance",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "humanoid"
  ],
  "value": 1
 },
 {
  "feat": "Political Acumen",
  "sourceId": "feats:h3h6QWv1m3MOpx66",
  "trait": "elf",
  "minimumLevel": 1,
  "skill": "perception",
  "actions": [
   "sense-motive"
  ],
  "targets": [
   "elf"
  ],
  "value": 2
 },
 {
  "feat": "Clan Pistol",
  "sourceId": "feats:LvVg83ZDj8mabcWF",
  "trait": "dwarf",
  "minimumLevel": 1,
  "skill": "diplomacy",
  "actions": [
   "gather-information",
   "make-impression",
   "make-impression-noble"
  ],
  "targets": [
   "alkenstar",
   "dongun-hold"
  ],
  "value": 1
 }
] as const;
type Owner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>&Partial<Pick<CharacterSheet,'id'>>;
/** Context is provided by the actual check owner. Missing target identity
 * cannot be replaced by a creature name or the check's narrative. */
export function ancestrySocialModifiers(actor:Owner,skill:string,action:string|undefined,traits?:readonly string[],context?:AuthoredSocialContext):NumericModifier[]{
 if(!action)return [];
 const target=new Set(traits?.map(t=>t.trim().toLowerCase())??[]);
 return [...contextualSocialModifiers(actor,skill,action,context),...kindredPlantModifiers(actor,skill,action,target),...bindings.flatMap(row=>{
  if(row.feat==='Speak with Bats'&&ancestryIdentity(actor.heritage)!=='nyktera sprite')return [];
  if('ownerHumanoid' in row&&!ancestrySourceFacts(actor.ancestry)?.traits.includes('humanoid'))return [];
  if('requireTargets' in row&&!row.requireTargets.every(t=>target.has(t)))return [];
  if('excludeTargets' in row&&row.excludeTargets.some(t=>target.has(t)))return [];
  if(row.skill!==skill||!(row.actions as readonly string[]).includes(action)||
     row.targets.length&&!(row.targets as readonly string[]).some(t=>target.has(t))||
     (row.trait!=='reincarnated'&&!matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage))||
     (ownedFixedAncestrySource(actor.feats,actor.level,row,revision)?.level??0)<row.minimumLevel)return [];
  if(row.feat==='Creative Prodigy'&&!ownedFixedAncestrySource(actor.feats,actor.level,{feat:'Proteankin',sourceId:'feats:gNFPwTHDygxdf9pw'},revision))return [];
  return [{source:row.sourceId,type:'circumstance' as const,value:row.value}];
 })];
}
export function combatAncestrySocialModifiers(actor:Combatant,skill:string,action:string|undefined,traits?:readonly string[]){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage)return [];
 return ancestrySocialModifiers({ancestry:actor.playerAncestry,heritage:actor.playerHeritage,level:actor.level,feats:actor.feats??[]},skill,action,traits);
}

/** Context-dependent social clauses use the same typed stack as the other
 * source-owned modifiers. The apparent ancestry describes the disguise,
 * never the creature inspecting it. */
function contextualSocialModifiers(actor:Owner,skill:string,action:string,context?:AuthoredSocialContext):NumericModifier[]{
 if(!context)return [];
 const impression=['make-impression','make-impression-noble'].includes(action);
 const disguise=actor.id&&context.selfDisguise?.actorId===actor.id?context.selfDisguise:undefined;
 const apparent=disguise?ancestryIdentity(disguise.apparentAncestry):undefined;
 const impersonating=skill==='deception'&&['impersonate-simple','impersonate-noble-simple'].includes(action)&&!!apparent;
 const heritage=ancestryIdentity(actor.heritage);
 const rows=[
  {feat:'Friend of the Family',sourceId:'feats:UpHZIBq0ECtgUS6T',trait:'kobold',minimumLevel:5,value:2,applies:skill==='diplomacy'&&(impression||action==='request')&&['politician','official'].includes(context.targetRole??'')&&heritage==='heavenscribe kobold'},
  {feat:'Otherworldly Beauty',sourceId:'feats:gyaveZEySC9jqyj4',trait:'nymph',minimumLevel:1,value:1,applies:impression&&!!actor.id&&context.visibleActorIds?.includes(actor.id)===true},
  {feat:'Watchful Halfling',sourceId:'feats:zAZJpgeEf5TWvdq4',trait:'halfling',minimumLevel:1,value:2,applies:skill==='perception'&&action==='sense-motive'&&['enchantment','possession'].includes(context.detectingInfluence??'')},
  {feat:'Auf Fadrim',sourceId:'feats:IfBhcpCX8WZSP1qP',trait:'fadrim',minimumLevel:1,value:2,applies:impersonating&&disguise?.concealsFeyLineage===true&&(apparent===ancestryIdentity(actor.ancestry)||disguise.apparentTraits?.some(t=>t.trim().toLowerCase()==='fey'))},
  {feat:'Feathered Cloak',sourceId:'feats:zwqawaXccARDV0jL',trait:'strix',minimumLevel:5,value:2,applies:impersonating&&apparent!=='strix'},
  {feat:'Childlike Plant',sourceId:'feats:rypk6QBqwz9biJuF',trait:'leshy',minimumLevel:1,value:4,applies:impersonating&&apparent==='human'&&['chrysanthemum leshy','peachchild leshy'].includes(heritage)},
  {feat:'Overlooked Mastermind',sourceId:'feats:KuD4Yplwcdolhjsu',trait:'dromaar',minimumLevel:1,value:2,applies:skill==='deception'&&action==='lie'&&!!actor.id&&context.claimingIgnoranceActorIds?.includes(actor.id)===true},
  {feat:'Sinister Appearance',sourceId:'feats:Hy8SPadSjukKq078',trait:'naari',minimumLevel:1,value:2,applies:impersonating&&disguise?.pretendingTieflingSelf===true},
  {feat:'Social Camouflage',sourceId:'feats:ttgv3PPCJLeI5pUL',trait:'vishkanya',minimumLevel:1,value:1,applies:impersonating&&disguise?.passingAsLocalResident===true&&!!actor.id&&context.localResidentActorIds?.includes(actor.id)===true},
  {feat:'Round Ears',sourceId:'feats:ecJms2jtd6cZ5rQK',trait:'aiuvarin',minimumLevel:1,value:4,applies:impersonating&&disguise?.concealsElvenLineage===true},
 ] as const;
 return rows.filter(row=>row.applies&&matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)&&
 (ownedFixedAncestrySource(actor.feats,actor.level,row,revision)?.level??0)>=row.minimumLevel)
 .map(row=>({source:row.sourceId,type:'circumstance',value:row.value}));
}

/** A DC change is not a typed roll bonus (including for Assurance). */
const empathyIncarnate={feat:'Empathy Incarnate',sourceId:'feats:9USZSLGG4zmdZquw'};
export function ownsEmpathyIncarnate(actor:Owner):boolean{
 // Reincarnated is a story prerequisite, not a heritage. At runtime the
 // exact acquired, slotted feat is the authority; acquisition of these rare
 // feats still requires an independently established reincarnation history.
 return (ownedFixedAncestrySource(actor.feats,actor.level,empathyIncarnate,revision)?.level??0)>=5;
}
export function ancestrySocialCheckDC(actor:Owner,skill:string,action:string|undefined,dc:number):number{
 return skill==='diplomacy'&&['make-impression','make-impression-noble','request'].includes(action??'')&&ownsEmpathyIncarnate(actor)?Math.max(1,dc-2):dc;
}

/** Communication permission is separate from the typed social modifier.
 * Only published animal identity and an assigned source grant can admit a
 * creature conversation; no automatic pacification or requests in combat. */
// Published taxonomy-limited communication. Authored target tags are explicit
// GM evidence; generic animal, beast or amphibious alone cannot prove taxonomy.
const animalCommunicationBindings:readonly {feat:string;sourceId:string;trait:string;targets:readonly string[];heritage?:string}[]=[
 {feat:'Skittertalk',sourceId:'feats:yaacOmfmBuGDcNOs',trait:'anadi',targets:['arachnid','spider','scorpion']},
 {feat:'Bug Friends',sourceId:'feats:jWbrF2dW6tyJEolk',trait:'gremlin',heritage:'mitflit gremlin',targets:['arthropod','insect','arachnid','beetle','centipede','spider','scorpion','crab']},
 {feat:'Koi Secrets',sourceId:'feats:VQInlv7phdWErkvE',trait:'kobold',targets:['fish','koi','carp','goldfish']},
 {feat:'Reptile Speaker',sourceId:'feats:GEvaoKgQteMrd4ub',trait:'lizardfolk',targets:['reptile']},
 {feat:'Wave Speaker',sourceId:'feats:JBOYcMSa7PoKLaar',trait:'merfolk',targets:['aquatic','amphibious','swim-speed']},
 {feat:'Cattle Speech',sourceId:'feats:646yQ0IDwe9BqHtv',trait:'minotaur',targets:['cattle','bison','antelope','herd-grazing-mammal']},
 {feat:'Ratspeak',sourceId:'feats:VDiMapgJoFI3CCol',trait:'ratfolk',targets:['rodent','beaver','mouse','porcupine','rat','squirrel']},
 {feat:'Small Speak',sourceId:'feats:Qwwq282yeMkAC0Fp',trait:'surki',targets:['insect','arthropod','terrestrial-invertebrate']},
 {feat:'Croak Talker',sourceId:'feats:FCGUAdseGVq6nhUw',trait:'tripkee',targets:['amphibian','frog','toad']},
];
export function ancestryAnimalCommunication(actor:Owner,traits?:readonly string[]):boolean{
 const target=new Set(traits?.map(t=>t.trim().toLowerCase())??[]);
 if(!target.has('animal'))return false;
 const owns=(feat:string,sourceId:string,trait:string,minimumLevel=1)=>
  matchesAncestryFeat([trait],actor.ancestry,actor.heritage)&&(ownedFixedAncestrySource(actor.feats,actor.level,{feat,sourceId},revision)?.level??0)>=minimumLevel;
 return animalCommunicationBindings.some(row=>(!row.heritage||ancestryIdentity(actor.heritage)===row.heritage)&&row.targets.some(t=>target.has(t))&&owns(row.feat,row.sourceId,row.trait))||
  owns('Natural Ambassador','feats:SEvwIS22R92vDDMk','awakened-animal',5)||
  owns('Animal Elocutionist','feats:evwCimenReYvcruj','gnome')||
  owns('Animal Speaker','feats:z0Bwy7lxU3DIugpo','sprite',5)||
  (owns('Aquatic Conversationalist','feats:ZOOP2RzRJnpVqnCr','azarketi',5)&&(target.has('aquatic')||target.has('amphibious')))||
  (owns('Voice of the Night','feats:5VkVWZq7ZqH6RaAW','dhampir')&&['bat','rat','wolf'].some(t=>target.has(t)))||
  (owns('Speak with Bats','feats:AFXY5eM4IQuo5Ygj','sprite')&&ancestryIdentity(actor.heritage)==='nyktera sprite'&&target.has('bat'));
}
/** Plant communication shares the existing authored creature-interaction
 * permission path. Plant anatomy and kinship are explicit scene evidence. */
const plantSpeech=[
 {feat:'Speak with Flowers',sourceId:'feats:psgPbKsbqfz6Qt4P',trait:'ghoran'},
 {feat:'Speak with Kindred',sourceId:'feats:KYKK1vLqGIxXH5Tu',trait:'leshy'},
 {feat:'Treespeech',sourceId:'feats:PtmaaJdutJwxHvfm',trait:'ardande'},
] as const;
function ownsPlantSpeech(actor:Owner,row:typeof plantSpeech[number]){
 return matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)&&
 (ownedFixedAncestrySource(actor.feats,actor.level,row,revision)?.level??0)>=5;
}
export function ancestryPlantCommunication(actor:Owner,traits?:readonly string[]):boolean{
 const tags=new Set(traits?.map(t=>t.trim().toLowerCase())??[]);
 return (tags.has('plant')||tags.has('fungus'))&&ownsPlantSpeech(actor,plantSpeech[1])||
  tags.has('plant')&&((tags.has('flowering-plant')&&ownsPlantSpeech(actor,plantSpeech[0]))||
    (['woody-plant','tree','shrub'].some(t=>tags.has(t))&&ownsPlantSpeech(actor,plantSpeech[2])));
}
const kindredPlantTags:Readonly<Record<string,readonly string[]>>={
 'fungus leshy':['fungus'], 'gourd leshy':['gourd','melon','fruiting-plant'],
 'leaf leshy':['deciduous-tree'], 'vine leshy':['vine','climbing-plant'],
};
function kindredPlantModifiers(actor:Owner,skill:string,action:string,target:Set<string>):NumericModifier[]{
 if(skill!=='diplomacy'||!['make-impression','make-impression-noble','request','gather-information','negotiate'].includes(action)||
  !ownsPlantSpeech(actor,plantSpeech[1])||(!target.has('plant')&&!target.has('fungus'))||
  !kindredPlantTags[ancestryIdentity(actor.heritage)]?.some(t=>target.has(t)))return [];
 return [{source:plantSpeech[1].sourceId,type:'circumstance',value:2}];
}

export function ancestryUndeadCommunication(actor:Owner):boolean{
 return ancestryIdentity(actor.ancestry)==='skeleton'&&!!ownedFixedAncestrySource(actor.feats,actor.level,{feat:'Undead Empathy',sourceId:'feats:2abNd2shBjF2kz2S'},revision);
}
/** Folksy Patter (feats:0YXRPqCaOQ3G73hh): DC 20 Perception to decode 3-word
 * coded message (-5 if halfling, -5 if listener has Folksy Patter; eavesdroppers
 * roll vs speaker's Deception DC). */
export function folksyPatterDecodeDc(speaker:Owner,listener?:Partial<Owner>):{dc:number;eavesdropperUsesDeceptionDc:true;senseMotiveApplies:true}|undefined{
 if(!matchesAncestryFeat(['halfling'],speaker.ancestry,speaker.heritage)||!ownedFixedAncestrySource(speaker.feats,speaker.level,{feat:'Folksy Patter',sourceId:'feats:0YXRPqCaOQ3G73hh'},revision))return undefined;
 const listenerIsHalfling=!!listener?.ancestry&&matchesAncestryFeat(['halfling'],listener.ancestry,listener.heritage??'');
 const listenerKnowsPatter=!!listener?.feats&&typeof listener.level==='number'&&!!ownedFixedAncestrySource(listener.feats,listener.level,{feat:'Folksy Patter',sourceId:'feats:0YXRPqCaOQ3G73hh'},revision);
 const dc=20-(listenerIsHalfling?5:0)-(listenerKnowsPatter?5:0);
 return {dc,eavesdropperUsesDeceptionDc:true,senseMotiveApplies:true};
}
/** Charmed Sleep (feats:61X88ODYwZtwH6np): while asleep, transform into a tiny
 * inanimate object with +4 status bonus to Impersonate Deception (adding level even if untrained). */
export function charmedSleepImpersonateBonus(actor:Owner,sleeping:boolean):{statusBonus:4;addLevelIfUntrained:true;impersonateObject:true}|undefined{
 if(!sleeping||!matchesAncestryFeat(['sprite'],actor.ancestry,actor.heritage))return undefined;
 return ownedFixedAncestrySource(actor.feats,actor.level,{feat:'Charmed Sleep',sourceId:'feats:61X88ODYwZtwH6np'},revision)
  ?{statusBonus:4,addLevelIfUntrained:true,impersonateObject:true}:undefined;
}
