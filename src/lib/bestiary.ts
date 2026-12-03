import raw from '../data/compendium/creatures.json';
import type {EnemyStatblock,SkillKey,WeaponAttack,SessionNode} from '../types/pf2e';
import {recoverSourceStrike,recoveredStrikeNotes,sourceStrikeSummary} from './enemyStrikeProjection.mjs';
import {importEnemyCasting} from './enemySpellcasting';
import {applySubtierTemplate,creatureXp,getLevelDC} from './pf2eRules';
interface Strike extends Omit<WeaponAttack,'group'|'propertyRunes'> {damageComponents:{formula:string;type:string;category?:string}[];attackEffects:string[]}
export interface CreatureRecord {
 attributes?:EnemyStatblock['attributes'];languages?:string[];alternateSpeeds?:unknown[];rawRules?:import('../types/pf2e').CompendiumSourceRecord;
 id:string;name:string;level:number;source:string;license:string;remaster:boolean;rarity:string;size:string;traits:string[];
 hp:number;ac:number;speed:number;perception:number;saves:EnemyStatblock['saves'];skills:EnemyStatblock['skills'];
 senses:{type:string;range?:number;acuity?:string}[];weaknesses:NonNullable<EnemyStatblock['weaknesses']>;
 resistances:NonNullable<EnemyStatblock['resistances']>;immunities:string[];strikes:Strike[];
 abilities:{name:string;action:string;actions:number|null;traits:string[];text:string;slug?:string}[];spells:{name:string;rank?:number}[];notes:string[];
}
const creatures=raw as unknown as CreatureRecord[];
const byId=new Map(creatures.map(c=>[c.id,c]));
export function lookupCreature(id:string){return byId.get(id);}
export function searchCreatures(o:{query?:string;minLevel?:number;maxLevel?:number;trait?:string;limit?:number}={}){
 const q=o.query?.trim().toLowerCase();
 return creatures.filter(c=>(o.minLevel===undefined||c.level>=o.minLevel)&&(o.maxLevel===undefined||c.level<=o.maxLevel)&&(!o.trait||c.traits.includes(o.trait.toLowerCase()))&&(!q||[c.name,c.source,...c.traits].some(v=>v.toLowerCase().includes(q)))).slice(0,o.limit??creatures.length);
}
export interface CreatureReference {compendiumId:string;id:string;spawnX:number;spawnY:number;name?:string;spawnElevationFt?:number;portraitUrl?:string;tokenColor?:string;conditionalFlag?:string;spawnOnlyIfFlag?:boolean;falseRecallFact?:string;template?:'none'|'weak'|'elite'}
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
export function instantiateCreature(ref:CreatureReference):EnemyStatblock{
 const c=lookupCreature(ref.compendiumId);
 if(!c)throw Error('Unknown creature compendium ID: '+ref.compendiumId);
 // A creature with only unsupported actions remains a valid reference; manual review is required.
 if(!ref.id||!Number.isInteger(ref.spawnX)||!Number.isInteger(ref.spawnY))throw Error('Creature references require ID and integer spawn coordinates.');
 if(ref.template!==undefined&&!['none','elite','weak'].includes(ref.template))throw Error('Invalid creature template.');
 const projected=[...c.strikes],recoveredNames=new Set<string>(),recoveryNotes:string[]=[];
 for(const item of c.rawRules?.items??[]){
  if(item.type!=='melee')continue;
  const index=projected.findIndex(w=>w.id===item.id);
  const recovered=recoverSourceStrike(item);
  if(!recovered){if(index<0)recoveryNotes.push('Manual Strike — '+sourceStrikeSummary(item));continue;}
  if(index>=0){
   // Repair older snapshots that represented a fixed maximum as an increment.
   if(recovered.maxRangeFt!==undefined)projected[index]=recovered;
   else continue;
  }else projected.push(recovered);
  recoveredNames.add(recovered.name);
  recoveryNotes.push(...recoveredStrikeNotes(item,recovered));
 }
 const weapons:WeaponAttack[]=projected.map(w=>({...w,traits:[...w.traits],damageComponents:w.damageComponents.map(d=>({...d})),attackEffects:[...w.attackEffects],group:'other',propertyRunes:[],loaded:w.isRanged?true:undefined}));
 const rarity=c.rarity==='uncommon'?2:c.rarity==='rare'?5:c.rarity==='unique'?10:0;
 const fastHealing=c.abilities.flatMap(a=>{const m=/^fast healing\s+(\d+)$/i.exec(a.name.trim());return a.action==='passive'&&m&&!/\b(if|while|unless|only|except|deactivat|suppress|until)\b/i.test(a.text)?[Number(m[1])]:[];});
 const enemyCasting=importEnemyCasting(c.rawRules,c.level);
 const enemy:EnemyStatblock={id:ref.id,name:ref.name||c.name,compendiumId:c.id,sourceBook:c.source,manualReview:[...new Set([...c.notes.filter(n=>!(n.startsWith('Unsupported strike: ')&&recoveredNames.has(n.slice('Unsupported strike: '.length)))&&!(n.startsWith('Review fixed maximum range on ')&&recoveredNames.has(n.slice('Review fixed maximum range on '.length,-1)))),...recoveryNotes,...(!weapons.length?['No automated Strike; use published actions manually.']:[])])],
  enemyCasting,fastHealing:fastHealing.length?Math.max(...fastHealing):undefined,attributes:c.attributes,languages:c.languages,alternateSpeeds:c.alternateSpeeds,creatureSize:c.size,senses:c.senses,rawRules:c.rawRules,referenceAbilities:c.abilities,referenceSpells:c.spells,
  level:c.level,traits:[...c.traits],maxHp:c.hp,ac:c.ac,speedFt:c.speed,perception:c.perception,
  vision:c.senses.some(s=>s.type.includes('darkvision'))?'darkvision':c.senses.some(s=>s.type==='low-light-vision')?'low-light':'normal',
  saves:{...c.saves},skills:{...c.skills},weaknesses:c.weaknesses.map(x=>({...x})),resistances:c.resistances.map(x=>({...x})),immunities:[...c.immunities],
  weapons,abilities:c.abilities.filter(a=>a.action==='passive').map(a=>({name:a.name,actions:'free',type:'passive',description:'Manual rule: '+(a.text||a.name)})),
  hasReactiveStrike:c.abilities.some(a=>['reactive-strike','attack-of-opportunity'].includes(a.slug??'')||/^(reactive strike|attack of opportunity)$/i.test(a.name)),
  recallKnowledgeDC:getLevelDC(c.level)+rarity,recallKnowledgeSkills:knowledgeSkills(c.traits),tactics:!weapons.length&&c.spells.length?'caster_support':weapons.length>0&&weapons.every(w=>w.isRanged)?'ranged_skirmisher':'melee_flanker',
  spawnX:ref.spawnX,spawnY:ref.spawnY,spawnElevationFt:ref.spawnElevationFt,tokenColor:ref.tokenColor??'#a05252',portraitUrl:ref.portraitUrl,conditionalFlag:ref.conditionalFlag,spawnOnlyIfFlag:ref.spawnOnlyIfFlag,falseRecallFact:ref.falseRecallFact};
 return applySubtierTemplate(enemy,ref.template??'none');
}
export function creatureHandoff(level:number,context=''):string[]{
 const words=new Set(context.toLowerCase().match(/[a-z]{4,}/g)??[]);
 const score=(c:CreatureRecord)=>[...words].filter(t=>[c.name.toLowerCase(),...c.traits].some(v=>v.includes(t)||t.includes(v))).length*10-Math.abs(c.level-level);
 const candidates=searchCreatures({minLevel:level-4,maxLevel:level+4}).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)).slice(0,90);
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
