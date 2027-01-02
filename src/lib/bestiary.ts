import {publishedMonsterWeaponGroup} from './rules/integration/publishedWeaponSpecialization';
import {publishedNaturalMagicTraits} from './rules/integration/publishedNaturalMagic';
import {isHomunculusReservoir} from './rules/imports/publishedAfflictions';
import {reactionWeaponRestriction} from './rules/integration/reactionStrikeWeapon';
import {makeSedacthyJaws} from './rules/integration/sedacthy';
import { normalizeCreatureSize } from './rules/combat/gridGeometry';
import raw from '../data/compendium/creatures.json';
import {embeddedEntries} from './rules/imports/compiledEntries';
import {maneuverAbility} from './rules/imports/maneuverAbility';
import {compiledAttachedYoung} from './rules/imports/compiledCreatureStrikes';
import {standaloneThrownProfile} from './rules/integration/standaloneThrownProfiles';
import physicalModes from '../data/compendium/runtime-monster-physical-modes.json';
import reloadCatalog from '../data/compendium/runtime-monster-reload.json';
import {creatureSourceFacts,type CreatureSourceFacts} from '../data/compendium/creature-facts';
import {makeDockhandBottle,DOCKHAND_BOTTLE_ID,makeOrcJavelin,ORC_JAVELIN_ID,makeScavengerDagger,SCAVENGER_DAGGER_ID,SCAVENGER_ROOT} from './rules/integration/dockhandBottle';
import {dockhandRootId} from './rules/integration/dockhandSwig';
import {publishedEnemyPreparedSaveSpell,publishedEnemyCantrip,publishedEnemyInnateSaveSpell,publishedEnemyInnateTeleport,publishedEnemyInnateAura,publishedEnemyInnateSizeSpell,publishedInnateSpellFact} from './monsterSpells';
import {publishedMonsterSaveSource,orcScrapperRootId} from './rules/imports/monsterSaveModifiers';
import type {EnemyStatblock,SkillKey,WeaponAttack,SessionNode,Combatant,CombatEncounterData} from '../types/pf2e';
import {applySubtierTemplate,creatureXp,getLevelDC} from './pf2eRules';
import {lookupEnemySprite,resolveEnemySpriteUrl,type EnemySpriteEntry} from '../data/enemySpriteMap';
interface Strike extends Omit<WeaponAttack,'group'|'propertyRunes'> {damageComponents:{formula:string;type:string;category?:string}[];attackEffects:string[]}
export interface CreatureRecord extends Partial<CreatureSourceFacts> {
 id:string;name:string;level:number;source:string;license:string;remaster:boolean;rarity:string;size:string;traits:string[];intelligenceMod?:number;
 hp:number;ac:number;speed:number;perception:number;saves:EnemyStatblock['saves'];skills:EnemyStatblock['skills'];
 senses:{type:string;range?:number;acuity?:string}[];weaknesses:NonNullable<EnemyStatblock['weaknesses']>;
 resistances:NonNullable<EnemyStatblock['resistances']>;immunities:string[];strikes:Strike[];
 abilities:{name:string;action:string;actions:number|null;traits:string[];text:string;slug?:string}[];spells:{name:string;rank?:number;location?:string}[];notes:string[];
 sprite?:EnemySpriteEntry;
}
const creatures=(raw as unknown as CreatureRecord[]).map(c=>{
 const reviewed=physicalModes.records.find(p=>p.parentId===c.id&&reloadCatalog.revision===physicalModes.revision&&(('initialHands' in p&&[0,1].includes(p.initialHands??-1))||reloadCatalog.records.some(r=>r.parentId===p.parentId)));
 const thrown=standaloneThrownProfile(c.id);
 const strikes=reviewed&&!c.strikes.some(w=>w.id===reviewed.thrown.id)?[...c.strikes,reviewed.thrown as Strike]:[...c.strikes];
 if(thrown&&!strikes.some(w=>w.id===thrown.id))strikes.push(thrown as Strike);
 // A Strike without damage of its own comes from the ability that says what it leaves.
 const young=compiledAttachedYoung.get(c.id);
 if(young&&!strikes.some(w=>w.id===young.weapon.id)){
  const die=/^(\d+)d(\d+)$/.exec(young.bleed)!;
  strikes.push({...young.weapon,damageDice:0,damageDie:Number(die[2]),damageBonus:0,damageType:'bleed',isRanged:true,reachFt:5,reload:0,traits:[],damageComponents:[{formula:young.bleed,type:'bleed',category:'persistent'}],attackEffects:[]} as unknown as Strike);
 }
 // The compact importer defers broad defenses. Recover only unconditional
 // critical-hit immunity from the pinned facts for this exact source.
 const facts=creatureSourceFacts[c.id];
 const immune=facts?.sourceDefenses.immunities.some(row=>!!row&&typeof row==='object'&&
  'type' in row&&row.type==='critical-hits'&&Object.entries(row).every(([key,value])=>
   key==='type'||(['exceptions','doubleVs'].includes(key)&&Array.isArray(value)&&!value.length)));
 const immunities=immune?[...new Set([...c.immunities,'critical-hits'])]:c.immunities;
 return {...c,...facts,immunities,sprite:lookupEnemySprite(c.id),strikes:strikes.map(w=>({...w,traits:publishedNaturalMagicTraits(c.id,w)})),notes:c.notes.filter(n=>n!=='Unsupported strike: '+thrown?.name&&n!=='Unsupported strike: '+young?.weapon.name)};
});
const byId=new Map(creatures.map(c=>[c.id,c]));
export function lookupCreature(id:string){return byId.get(id);}
/** Resolve a creature's authored acquisition from encounter identity once.
 * Content binders still validate the specific owned action and template. */
export function ownedEnemyPlacement(actor:Pick<Combatant,'id'|'side'|'sourceEnemyId'>,encounter:Pick<CombatEncounterData,'enemies'>):EnemyStatblock|undefined{
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0];
 return actor.id==='comb-en-'+placed.id+'-'+encounter.enemies.indexOf(placed)?placed:undefined;
}
/** Authored overrides win; older linked statblocks can recover published size by source ID. */
export function enemyCreatureSize(enemy:Pick<EnemyStatblock,'size'|'compendiumId'|'traits'>){
 return normalizeCreatureSize(enemy.size)??(enemy.compendiumId?normalizeCreatureSize(lookupCreature(enemy.compendiumId)?.size):undefined)??normalizeCreatureSize(enemy.traits.find(t=>normalizeCreatureSize(t)!==undefined))??'Medium';
}
/** What `placeFoes` needs to know about a creature: the room it takes and whether deep water suits it. */
export const foeBody=(c:Pick<EnemyStatblock,'size'|'compendiumId'|'traits'>):{size?:string;swims:boolean}=>({size:enemyCreatureSize(c),swims:c.traits.some(t=>['aquatic','amphibious','water'].includes(t.toLowerCase()))});
export function searchCreatures(o:{query?:string;minLevel?:number;maxLevel?:number;trait?:string;limit?:number}={}){
 const q=o.query?.trim().toLowerCase();
 return creatures.filter(c=>(o.minLevel===undefined||c.level>=o.minLevel)&&(o.maxLevel===undefined||c.level<=o.maxLevel)&&(!o.trait||c.traits.includes(o.trait.toLowerCase()))&&(!q||[c.name,c.source,...c.traits].some(v=>v.toLowerCase().includes(q)))).slice(0,o.limit??creatures.length);
}
export interface CreatureReference {compendiumId:string;id:string;spawnX:number;spawnY:number;name?:string;size?:EnemyStatblock['size'];spawnElevationFt?:number;startsAmbush?:boolean;portraitUrl?:string;tokenColor?:string;conditionalFlag?:string;spawnOnlyIfFlag?:boolean;falseRecallFact?:string;template?:'none'|'weak'|'elite';intelligenceMod?:number;sentience?:EnemyStatblock['sentience'];/** Weaknesses this placement has beyond the published entry. */addedWeaknesses?:readonly {type:string;value:number}[];rivalry?:EnemyStatblock['rivalry']}
function knowledgeSkills(traits:string[]):SkillKey[]{
 const s=new Set<SkillKey>();
 for(const t of traits){
  if(['animal','beast','fey','plant','fungus','elemental'].includes(t))s.add('nature');
  if(['construct','dragon','arcane'].includes(t))s.add('arcana');
  if(['aberration','astral','ethereal','ooze','spirit'].includes(t))s.add('occultism');
  if(['undead','celestial','fiend','monitor'].includes(t))s.add('religion');
  if(t==='humanoid')s.add('society');
 }
 return s.size?[...s]:['arcana','nature','occultism','religion','society'];
}
/** Canonical ability projection for linked authored placements as well as imported actors. */
export function publishedCreatureAbilities(compendiumId:string):EnemyStatblock['abilities']{
 const c=lookupCreature(compendiumId);
 if(!c)throw Error('Unknown creature compendium ID: '+compendiumId);
 // Some published Strike rows, rather than separate action items, name
 // the canonical glossary maneuver. Project the compiled action for these
 // sources only; never give an action to an uncompiled or unrelated Strike.
 const implicit=(embeddedEntries.get(c.id)??[]).flatMap(e=>{
  const ability=maneuverAbility(e),w=c.strikes.find(s=>e.sourceId===c.id+'/item:'+s.id);
  if(!ability||!w?.attackEffects.includes(ability.effect)||c.abilities.some(a=>a.name===ability.name||a.slug===ability.effect))return [];
  return [{name:ability.name,slug:ability.effect,action:ability.free?'free':'action',actions:ability.free?null:1,traits:[] as string[],text:'[Reference: '+ability.name.replace('Improved ','Improved')+']'}];
 });
 return [...[...c.abilities,...implicit].map(a=>({name:a.name,ruleSlug:a.slug??a.name.trim().toLowerCase().replace(/[\s_]+/g,'-'),publishedSaveSourceId:publishedMonsterSaveSource(c.id,a),traits:[...a.traits],actions:(a.actions===1||a.actions===2||a.actions===3?a.actions:a.action==='reaction'?'reaction':'free') as 1|2|3|'reaction'|'free',type:(a.action==='passive'?'passive':'manual') as 'passive'|'manual',description:'Published rule (manual unless separately automated): '+(a.text||a.name)})),...c.spells.map(s=>publishedEnemyPreparedSaveSpell(c.id,s.name,c.level)??publishedEnemyInnateSaveSpell(c.id,s.name,c.level)??publishedEnemyInnateTeleport(c.id,s.name)??publishedEnemyInnateAura(c.id,s.name)??publishedEnemyInnateSizeSpell(c.id,s.name)??publishedEnemyCantrip(s.name,c.level,c.notes)??({name:s.name,publishedSpellSourceId:publishedInnateSpellFact(c.id,s.name)?.spellSourceId,actions:'free' as const,type:'manual' as const,description:'Published spell, rank '+(s.rank??'unknown')+'. Consult compendium and spellcasting entry; not automatically cast.'}))];
}
export function hasSupportedCombatAction(c:CreatureRecord):boolean{
 if(c.strikes.length)return true;
 // A troop or swarm may fight only with area attacks that ask for saves.
 if(embeddedEntries.get(c.id)?.some(e=>e.actions[0]?.effects[0]?.type==='save.activity'))return true;
 return false;
}
export function ruinousAcidStrike(root:string|undefined,weaponId:string){
 return root==='pathfinder-monster-core-2:AfubOmkdmPRctnLX'&&['UrsnNeUf9Oz45ALB','XwhnLemfNYhbo7V3'].includes(weaponId);
}
export function instantiateCreature(ref:CreatureReference):EnemyStatblock{
 const c=lookupCreature(ref.compendiumId);
 if(!c)throw Error('Unknown creature compendium ID: '+ref.compendiumId);
 if(!hasSupportedCombatAction(c))throw Error(c.name+' has no supported combat action; author a custom statblock.');
 if(!ref.id||!Number.isInteger(ref.spawnX)||!Number.isInteger(ref.spawnY))throw Error('Creature references require ID and integer spawn coordinates.');
 if(ref.template!==undefined&&!['none','elite','weak'].includes(ref.template))throw Error('Invalid creature template.');
 const weapons:WeaponAttack[]=c.strikes.map(({damageComponents,attackEffects,...w})=>({...w,damageComponents:damageComponents.map(d=>({...d})),attackEffects:[...attackEffects],traits:[...w.traits],group:publishedMonsterWeaponGroup(c.id,w.id)??'other',propertyRunes:[],loaded:w.isRanged||isHomunculusReservoir(c.id,w.id)?true:undefined}));
 // Ruinous Weapons already contributes the printed attack bonus and
 // striking dice. Project only the missing acid packet into ordinary damage.
 if(c.abilities.some(a=>a.slug==='graveknight-ruinous-weapons')){
  for(const w of weapons){
   if(!ruinousAcidStrike(c.id,w.id)||w.damageComponents?.length!==1||
      w.damageComponents[0].type!=='bludgeoning'||!w.traits.includes('acid'))continue;
   w.damageComponents.push({formula:'1d6',type:'acid'});
  }
 }
 if(c.id===dockhandRootId&&!weapons.some(w=>w.id===DOCKHAND_BOTTLE_ID))weapons.push(makeDockhandBottle());
 if(c.id===orcScrapperRootId&&!weapons.some(w=>w.id===ORC_JAVELIN_ID))weapons.push(makeOrcJavelin());
 if(c.id===SCAVENGER_ROOT&&!weapons.some(w=>w.id===SCAVENGER_DAGGER_ID))weapons.push(makeScavengerDagger());
 const jaws=makeSedacthyJaws(c.id);
 if(jaws&&!weapons.some(w=>w.id===jaws.id))weapons.push(jaws);
 const rarity=c.rarity==='uncommon'?2:c.rarity==='rare'?5:c.rarity==='unique'?10:0;
 const enemy:EnemyStatblock={id:ref.id,name:ref.name||c.name,compendiumId:c.id,sourceBook:c.source,manualReview:c.notes.filter(n=>n!=='Large creature footprint requires adjudication.'),
  level:c.level,size:ref.size??normalizeCreatureSize(c.size),traits:[...c.traits],maxHp:c.hp,ac:c.ac,speedFt:c.speed,perception:c.perception,
  vision:c.senses.some(s=>s.type.includes('darkvision'))?'darkvision':c.senses.some(s=>s.type==='low-light-vision')?'low-light':'normal',
  saves:{...c.saves},skills:{...c.skills},weaknesses:[...c.weaknesses,...ref.addedWeaknesses??[]].map(x=>({...x})),...(ref.rivalry?{rivalry:{...ref.rivalry}}:{}),resistances:c.resistances.map(x=>({...x})),immunities:[...c.immunities],
  weapons,abilities:publishedCreatureAbilities(c.id),
  hasReactiveStrike:!!reactionWeaponRestriction(c.id)||c.abilities.some(a=>a.action==='reaction'&&['reactive-strike','attack-of-opportunity'].includes(a.slug??a.name.trim().toLowerCase().replace(/\s+/g,'-'))),
  recallKnowledgeDC:getLevelDC(c.level)+rarity,recallKnowledgeSkills:knowledgeSkills(c.traits),recallLoreSubjects:{specific:[c.name]},tactics:weapons.every(w=>w.isRanged)?'ranged_skirmisher':'melee_flanker',intelligenceMod:ref.intelligenceMod??c.intelligenceMod,sentience:ref.sentience,
  attributes:c.attributes?{...c.attributes}:undefined,alternateSpeeds:c.alternateSpeeds?.map(s=>({...s})),languages:c.languages?[...c.languages]:undefined,
  spawnX:ref.spawnX,spawnY:ref.spawnY,spawnElevationFt:ref.spawnElevationFt,...(ref.startsAmbush?{startsAmbush:true}:{}),tokenColor:ref.tokenColor??'#a05252',portraitUrl:ref.portraitUrl??resolveEnemySpriteUrl(c.id),conditionalFlag:ref.conditionalFlag,spawnOnlyIfFlag:ref.spawnOnlyIfFlag,falseRecallFact:ref.falseRecallFact};
 return applySubtierTemplate(enemy,ref.template??'none');
}
export function creatureHandoff(level:number,context=''):string[]{
 const words=new Set(context.toLowerCase().match(/[a-z]{4,}/g)??[]);
 const score=(c:CreatureRecord)=>[...words].filter(t=>[c.name.toLowerCase(),...c.traits].some(v=>v.includes(t)||t.includes(v))).length*10-Math.abs(c.level-level);
 const candidates=searchCreatures({minLevel:level-4,maxLevel:level+4}).filter(c=>c.strikes.length).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)).slice(0,90);
 return ['## Local creature compendium','Use the exact compendiumId below for published creatures. A combat enemy may be {compendiumId,id,spawnX,spawnY,name?,portraitUrl?,template?,falseRecallFact?}; the importer fills published statistics. Use a full custom EnemyStatblock for unsupported creatures or bespoke mechanics. Unique placement IDs are required. Review unautomated abilities against the source.',
 ...candidates.map(c=>'- '+c.id+' | '+c.name+' | level '+c.level+' | '+creatureXp(c.level,level)+' XP | '+c.traits.join(', ')+' | '+c.source+(c.notes.length?' | manual review':''))];
}

export function resolveCreatureReferences(nodes:Record<string,SessionNode>):void{
 for(const node of Object.values(nodes)){
  if(node.type!=='combat'||!Array.isArray(node.encounter?.enemies))continue;
  node.encounter.enemies=node.encounter.enemies.map(enemy=>{
   if(!enemy.compendiumId||typeof enemy.maxHp==='number')return enemy;
   return instantiateCreature({...enemy,compendiumId:enemy.compendiumId});
  });
 }
}
