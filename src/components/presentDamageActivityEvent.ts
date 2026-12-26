import {STRIKE_SAVE_PREFIX} from '../lib/rules/integration/strikeSaveActivity';
import {USE_AUTHORED_DAMAGE_ITEM} from '../lib/rules/integration/nativeAuthoredDamageItem';
import {ANIMATED_TREE_STRIKE} from '../lib/rules/integration/animatedTreeStrike';
import {ELEMENTAL_BLAST} from '../lib/rules/integration/nativeElementalBlast';
import {FIRE_SPELLGUN} from '../lib/rules/integration/nativeSpellgun';
import {THROW_BOMB,QUICK_BOMBER} from '../lib/rules/integration/nativeBomb';
import {END_TURN} from '../lib/rules/integration/nativeTurnBoundary';
import {SUSTAIN_TERRAIN} from '../lib/rules/integration/terrainSustain';
import {ENGULF} from '../lib/rules/integration/engulf';
import {RUSH} from '../lib/rules/integration/rush';
import {DEATH_BLAST} from '../lib/rules/integration/deathBlast';
import type {Combatant,CombatLogEntry,DegreeOfSuccess} from '../types/pf2e';
import {SURMOUNT} from '../lib/rules/spellcasting/forbiddenThought';
import type {RuleEvent} from '../lib/rules/core/contracts';
import type {createTacticalVfxActions} from './createTacticalVfxActions';
import {degreeLabel} from '../lib/pf2eRules';
export function presentDamageActivityEvent(event:RuleEvent,a:Combatant|undefined,t:Combatant|undefined,pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void,spawnFloat:ReturnType<typeof createTacticalVfxActions>['spawnFloat']){
  if([THROW_BOMB,QUICK_BOMBER,FIRE_SPELLGUN,ELEMENTAL_BLAST,USE_AUTHORED_DAMAGE_ITEM,ANIMATED_TREE_STRIKE].includes(event.actionId)&&a&&t){
    if(event.type==='check.degree')pushLog({actorName:a.name,side:a.side,action:String(event.data.itemName),detail:'Roll '+event.data.total+' — '+degreeLabel(event.data.degree as DegreeOfSuccess),degree:event.data.degree as DegreeOfSuccess});
    if(event.type==='damage.after'){const amount=Number(event.data.amount);spawnFloat(t.x,t.y,'-'+amount,amount?'hit':'miss');pushLog({actorName:a.name,side:a.side,action:String(event.data.itemName),detail:t.name+' takes '+amount+' '+event.data.damageType+' damage.'});}
    if(event.type==='check.after')pushLog({actorName:a.name,side:a.side,action:String(event.data.itemName),detail:String(event.data.reason)});
    if(event.type==='condition.apply')pushLog({actorName:a.name,side:a.side,action:'Bomb rider',detail:t.name+' gains '+event.data.condition+'.'});
  }
  if(event.actionId.startsWith(STRIKE_SAVE_PREFIX)&&a&&t){
    if(event.type==='check.degree')pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:t.name+' '+String(event.data.saveType)+' save — '+degreeLabel(event.data.degree as DegreeOfSuccess),degree:event.data.degree as DegreeOfSuccess});
    if(event.type==='condition.apply'){spawnFloat(t.x,t.y,String(event.data.condition)+' '+String(event.data.value),'condition');pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:t.name+' gains '+String(event.data.condition)+' '+String(event.data.value)+'.'});}
  }
  // A turn's events, and what a spell or thought costs its own actor, belong to whoever's turn it is; those of a Sustained area or a death blast to whom it reaches.
  const met=event.actionId===END_TURN||event.actionId===SURMOUNT?a:event.actionId===SUSTAIN_TERRAIN||event.actionId===DEATH_BLAST?t:undefined;
  if(met&&event.actionId===DEATH_BLAST&&event.data.healed!==undefined){spawnFloat(met.x,met.y,'+'+event.data.healed,'heal');pushLog({actorName:met.name,side:met.side,action:String(event.data.label),detail:'Regains '+event.data.healed+' HP.'});return;}
  // The one that explodes or engulfs acts; the log names whom it reaches after it.
  if(a&&t&&(event.actionId===DEATH_BLAST||event.actionId===ENGULF||event.actionId===RUSH)&&(event.type==='check.degree'||event.type==='damage.after')){
    const action=String(event.data.label).split(': ').at(-1)!,amount=Number(event.data.amount);
    if(event.type==='damage.after'){spawnFloat(t.x,t.y,'-'+amount,amount?'hit':'miss');pushLog({actorName:a.name,side:a.side,action,detail:t.name+' takes '+amount+' damage after mitigation.'});}
    else pushLog({actorName:a.name,side:a.side,action,detail:t.name+' '+String(event.data.saveType)+' '+String(event.data.total)+' — '+degreeLabel(event.data.degree as DegreeOfSuccess)+(event.data.gained?' · gains '+String(event.data.gained):''),degree:event.data.degree as DegreeOfSuccess});
    return;
  }
  if(met){
    if(event.type==='damage.after'){
      const amount=Number(event.data.amount);
      spawnFloat(met.x,met.y,'-'+amount,amount?'hit':'miss');
      pushLog({actorName:met.name,side:met.side,action:String(event.data.label),detail:amount+' damage after mitigation.'});
    }else if(event.type==='check.degree'&&(event.data.aura||event.data.affliction||event.actionId===SUSTAIN_TERRAIN||event.actionId===SURMOUNT)){
      pushLog({actorName:met.name,side:met.side,action:String(event.data.label)+(event.data.affliction?': '+String(event.data.affliction):''),detail:String(event.data.saveType)+' '+String(event.data.total)+' — '+degreeLabel(event.data.degree as DegreeOfSuccess)+(event.data.gained?' · gains '+String(event.data.gained):''),degree:event.data.degree as DegreeOfSuccess});
    }else if(event.type==='check.after'&&event.data.label){
      pushLog({actorName:met.name,side:met.side,action:String(event.data.label),detail:'Flat check '+event.data.natural+' vs DC '+event.data.dc+': '+(event.data.success?'Stopped':'Continues')+'.'});
    }else if(event.type==='creature.dying')pushLog({actorName:met.name,side:'system',action:String(event.data.label),detail:String(event.data.detail)});
    else if(event.type==='turn.recover')pushLog({actorName:met.name,side:met.side,action:String(event.data.label),detail:String(event.data.detail),degree:event.data.degree as DegreeOfSuccess|undefined});
    else if(event.data.log)pushLog(event.data.log as unknown as Omit<CombatLogEntry,'id'|'round'>);
  }
}
