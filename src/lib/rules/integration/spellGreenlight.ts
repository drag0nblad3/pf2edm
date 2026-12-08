import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {SeededRandom} from '../core/transactionSupport';
import {initialCombatantSnapshot} from './basicCombatActions';
import {buildCastOptions,type CastOption} from '../spellcasting/castOptions';
import {availableCastCosts} from './spellCastVariants';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from './atomicSpellEffect';
import {directSaveSpellRequest,areaSaveSpellRequest,canRouteDirectSaveSpell,executeDirectSaveSpell} from './atomicSpellSave';
import type {StrikeGeometry} from './atomicStrike';

/** Automatic greenlight for spells: bind each castable option to a native
 * route (compiled effect, direct save, area save) and execute it from the real
 * caster against probe recipients for several seeds. Route admission is the
 * existing native gate (`canRouteDirectSaveSpell`, compiled effect
 * resolution); this adds proof by execution and an exact reason when a spell
 * has no native route. No per-spell review. */
export const SPELL_GREENLIGHT_SEEDS=[3,11,42,2024] as const;
export interface SpellProbe {key:string;name:string;sourceId?:string;rank:number;route?:'compiled-effect'|'direct-save'|'area-save';issues:string[]}

const probe=(id:string,side:'pc'|'enemy',x:number,level:number):Combatant=>({
 id,name:id,side,x,y:0,zFt:0,level,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],
 attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10+level*2,
 saves:{fortitude:level+4,reflex:level+4,will:level+4},speedFt:25,vision:'normal',initiative:1,
} as unknown as Combatant);

function arena(encounter?:Partial<CombatEncounterData>):CombatEncounterData{
 return {...encounter,id:encounter?.id??'greenlight-arena',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
}
const ok=(status:string)=>status==='completed'||status==='disrupted';

/** The native route family a spell with no route would need. Drives the
 * blocker ranking (one route contract unlocks every spell of its family). */
export function missingRoute(spell:SpellEntry):string{
 if(spell.summonSubtype)return 'summon';
 if(spell.isSpellAttack)return 'spell-attack';
 if(spell.healFormula)return 'healing';
 if(spell.lightEffect)return 'light';
 if(spell.saveType)return spell.areaRadiusFt||String(spell.targetType).startsWith('aoe')?'area-save-unadmitted':'direct-save-unadmitted';
 if(spell.damageFormula||spell.damageComponents?.length)return 'automatic-damage';
 if(spell.conditionApplied)return 'condition-effect';
 return 'effect-or-utility';
}
/** Probe every castable option of one caster. The caster must be a real
 * combatant projected from its sheet (resources and spellcasters included). */
export function probeCasterSpells(casterIn:Combatant):SpellProbe[]{
 const caster={...casterIn,x:0,y:0,zFt:0,actionsRemaining:3,conditions:[],heroPoints:0,reactionAvailable:false} as Combatant;
 const foe=probe('greenlight-foe','enemy',2,caster.level),ally=probe('greenlight-ally','pc',1,caster.level);
 const encounter=arena();
 const tileMap=new Map();
 const geometry={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 const results:SpellProbe[]=[];
 const seen=new Set<string>();
 for(const option of buildCastOptions(caster) as CastOption[]){
  if(!option.usable||seen.has(option.spell.name+'|'+option.kind))continue;
  seen.add(option.spell.name+'|'+option.kind);
  const spell=option.spell as SpellEntry;
  const rank=option.defaultRank??spell.rank;
  const base={key:option.key,name:spell.name,sourceId:(spell as {publishedSpellSourceId?:string}).publishedSpellSourceId,rank};
  if(spell.manualOnly){results.push({...base,issues:['bind:manual-only-spell']});continue;}
  const cost=(availableCastCosts(spell,caster.level) as readonly number[]).find(c=>c>=1&&c<=3) as 1|2|3|undefined;
  if(!cost){results.push({...base,issues:['bind:no-supported-action-cost']});continue;}
  const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:cost};
  const issues=new Set<string>();let route:SpellProbe['route'];
  for(const seed of SPELL_GREENLIGHT_SEEDS){
   const snapshot=initialCombatantSnapshot([caster,ally,foe]);
   const random=new SeededRandom(seed);
   try{
    if(spell.compiledEffect!==undefined){
     route='compiled-effect';
     const recipient=spell.targetType==='self'?caster:spell.targetType==='singleAlly'?ally:foe;
     const r=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('greenlight:'+seed,selection,recipient.id),snapshot.revision,geometry,random,spell);
     if(!ok(r.status)){
      // A compiled effect may target allies; retry once on the ally probe.
      const again=recipient.id===foe.id?executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('greenlight:a:'+seed,selection,ally.id),snapshot.revision,geometry,random,spell):r;
      if(!ok(again.status))issues.add('probe:compiled-effect-'+again.status+(('issues' in again&&again.issues?.[0])?': '+again.issues[0].message:''));
     }
     continue;
    }
    const requests:[NonNullable<SpellProbe['route']>,ActionRequest|undefined][]=[
     ['direct-save',directSaveSpellRequest('greenlight:d:'+seed,selection,foe.id)],
     ['area-save',areaSaveSpellRequest('greenlight:a:'+seed,selection,{x:foe.x,y:foe.y},snapshot.state,spell,geometry)],
    ];
    const routed=requests.find(([,r])=>r&&canRouteDirectSaveSpell(snapshot,r,geometry,spell));
    if(!routed){issues.add('bind:no-native-route:'+missingRoute(spell));break;}
    route=routed[0];
    const r=executeDirectSaveSpell(snapshot,routed[1]!,snapshot.revision,geometry,random);
    if(!ok(r.status))issues.add('probe:'+route+'-'+r.status+(('issues' in r&&r.issues?.[0])?': '+r.issues[0].message:''));
   }catch(e){issues.add('probe:threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
  }
  results.push({...base,...(route?{route}:{}),issues:[...issues]});
 }
 return results;
}
