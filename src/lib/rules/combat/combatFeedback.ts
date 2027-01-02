import {isSurge,weaponSurge} from '../effects/weaponDamage';
import type {Combatant,CombatLogEntry,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';

/**
 * Presentation only. Turns committed combatant state into the short cues the
 * battle board shows ("-7", "Frightened 1", "Down"), and pairs them with the
 * log entry that caused them. Working from state rather than from each action
 * means a handler that shows nothing itself still has its result on the board.
 */
export type CueKind='save'|'damage'|'heal'|'temp'|'gain'|'loss'|'down'|'defeated'|'revived';
export interface UnitCue {
  unitId:string;
  unitName:string;
  side:Combatant['side'];
  kind:CueKind;
  label:string;
  /** Condition name for gain/loss cues. */
  condition?:string;
  helpful:boolean;
}
export type FeedbackUnit=Pick<Combatant,'id'|'name'|'side'|'currentHp'|'tempHp'|'defeated'|'conditions'|'compiledEffects'>;

/** Conditions that help the creature that has them. Everything else shown is a setback. */
const HELPFUL=new Set<string>(['Time Duplicates','Resounding Bravery','Quick Footed','Brilliant Improvisation','Unhurried','Hasty Celebration','Infused Weapon','Shielded Recovery','Mental Balm','Flanking Illusion','Detected Magic','Psychic Rapport','Concealed','Hidden','Invisible','Undetected','Unnoticed','Quickened','Blessed','Courageous','Song of Strength','Hymn of Healing','Sure Strike','Panache','Raging','Flying','Shield Raised','Taking Cover','Boosted','Aided','Guidance','Runic Weapon','Magic Shield','Layered Shield','Warp Step','Warped Strides','Shields of the Spirit','Spirit Shield','Dueling Parry','Twin Parry','Raise Symbol','Extravagant Parry','Anointed','Unimpeded','Soothe','Bless Aura','Marshal Aura','Devrin Marshal Aura','Inspiring Marshal Aura','Movement Speed Bonus','Uplifting Overture','Devoted Guardian','Sanctuary']);
/** Conditions announced on the board. Lockouts, clocks and other bookkeeping stay in the inspector. */
const HARMFUL=new Set<string>(['Shoulder Check','Shattered Defenses','Agonizing Rebuke','Locked Down','Strangled','Coated in Mud','Grounded','Stuck Weapon','Ill Omen','No Divine Spells','Charming Push','Appeal to Authority','Rend Magic','Forbidden Thought','Teleport Blocked','Homing Beacon','Forbidden Thought (Amp)','Off-Guard','Frightened','Prone','Grabbed','Restrained','Sickened','Slowed','Stunned','Clumsy','Enfeebled','Dazzled','Dying','Wounded','Immobilized','Disarmed','Blinded','Confused','Controlled','Deafened','Doomed','Drained','Fascinated','Fatigued','Fleeing','Paralyzed','Petrified','Stupefied','Charmed','Unconscious','Encumbered','Taunted','Antagonized','Baned','Persistent Damage','Impaled','Dread Marshal Aura','Frost Vial','Speed Penalty','No Reactions','Recovery Penalty','Item Effect','Clinging Powder']);

/** Conditions that come with being knocked out. */
export const PART_OF_DYING:ReadonlySet<string>=new Set(['Unconscious','Prone','Blinded','Off-Guard']);
export const conditionIsHelpful=(name:string)=>HELPFUL.has(name);
export const conditionIsShown=(name:string)=>HELPFUL.has(name)||HARMFUL.has(name);

const STATISTIC_NAMES:Record<string,string>={'ac':'AC','attack':'attacks','attack-roll':'attacks','strike-attack-roll':'attacks','strike-damage':'damage','damage':'damage','saving-throw':'saves','fortitude':'Fortitude','reflex':'Reflex','will':'Will','perception':'Perception','skill-check':'skills','all-speeds':'ft Speed','land-speed':'ft Speed'};
/** Named spell and item effects running on a creature, such as Bless. */
export function activeEffects(unit:Pick<Combatant,'compiledEffects'>&Partial<Pick<Combatant,'conditions'|'weapons'>>):{name:string;helpful:boolean;detail:string}[]{
  const state=unit.compiledEffects;
  const found=new Map<string,{helpful:boolean;details:Set<string>}>();
  const add=(name:string,helpful:boolean,detail='')=>{
    const shown=name.replace(/^(Spell )?Effect:\s*/i,''),entry=found.get(shown)??{helpful:true,details:new Set<string>()};
    entry.helpful&&=helpful;if(detail)entry.details.add(detail);found.set(shown,entry);
  };
  // A magic weapon its wielder has activated, such as Glacier Hammer.
  for(const c of unit.conditions??[]){
    const surge=isSurge(c)?weaponSurge(c.sourceId):undefined,weapon=unit.weapons?.find(w=>w.id===c.weaponId);
    if(surge&&weapon)add(weapon.name,true,'+'+surge.formula+' '+surge.type+' damage');
  }
  for(const m of state?.modifiers??[]){
    // Only plain numeric statistics are worth a number; the rest are named rules.
    const stats=m.member.selectors.flatMap(s=>STATISTIC_NAMES[s]??[]);
    add(m.source.name,m.member.value>=0,stats.length?(m.member.value<0?'−':'+')+Math.abs(m.member.value)+' '+[...new Set(stats)].join(', '):'');
  }
  for(const d of state?.damageDefenses??[])add(d.source.name,true);
  return [...found].map(([name,{helpful,details}])=>({name,helpful,detail:[...details].join('; ')}));
}

/** Conditions whose number matters; others may carry one internally. */
export const VALUED:ReadonlySet<string>=new Set(['Frightened','Sickened','Slowed','Stunned','Clumsy','Enfeebled','Stupefied','Drained','Doomed','Dying','Wounded','Aided']);
const conditionKey=(c:ConditionInstance)=>c.name==='Persistent Damage'?c.name+':'+(c.damageType??''):c.name;
function conditionLevels(conditions:readonly ConditionInstance[]){
  const levels=new Map<string,{instance:ConditionInstance;value:number}>();
  for(const c of conditions){
    if(!conditionIsShown(c.name))continue;
    const key=conditionKey(c),value=c.value??0,prior=levels.get(key);
    if(!prior||value>prior.value)levels.set(key,{instance:c,value});
  }
  return levels;
}
function conditionLabel(c:ConditionInstance,value:number){
  if(c.name==='Persistent Damage')return (c.damageFormula?c.damageFormula+' ':'')+(c.damageType??'persistent')+' (ongoing)';
  return c.name+(value>0&&VALUED.has(c.name)?' '+value:'');
}

/** A saving throw's result, worded from the side of the creature that rolled it. */
export function saveCue(unit:Pick<Combatant,'id'|'name'|'side'>,degree:DegreeOfSuccess):UnitCue{
  const label={criticalSuccess:'Critically saved',success:'Saved',failure:'Failed save',criticalFailure:'Critically failed save'}[degree];
  return {unitId:unit.id,unitName:unit.name,side:unit.side,kind:'save',label,helpful:degree==='success'||degree==='criticalSuccess'};
}

/** Everything that visibly changed between two committed states. */
export function projectUnitCues(before:readonly FeedbackUnit[],after:readonly FeedbackUnit[]):UnitCue[]{
  const prior=new Map(before.map(c=>[c.id,c])),cues:UnitCue[]=[];
  for(const unit of after){
    const old=prior.get(unit.id);
    if(!old||old===unit)continue;
    const cue=(kind:CueKind,label:string,helpful:boolean,condition?:string)=>cues.push({unitId:unit.id,unitName:unit.name,side:unit.side,kind,label,helpful,...(condition?{condition}:{})});
    const temp=(unit.tempHp??0)-(old.tempHp??0),hp=unit.currentHp-old.currentHp;
    // Damage soaked by temporary HP is still damage the player should see.
    if(hp<0||(temp<0&&hp===0&&!unit.defeated))cue('damage','−'+(-hp+Math.max(0,-temp)),false);
    else if(hp>0)cue('heal','+'+hp,true);
    if(temp>0)cue('temp','+'+temp+' temp HP',true);
    const was=conditionLevels(old.conditions),now=conditionLevels(unit.conditions);
    if(unit.defeated&&!old.defeated)cue('defeated','Defeated',false);
    else if(!unit.defeated&&old.defeated)cue('revived','Back up',true);
    if(unit.defeated)continue;
    for(const [key,{instance,value}] of now){
      const previous=was.get(key);
      if(previous&&previous.value===value)continue;
      // Falling unconscious brings these along; "Down" already says it.
      if(now.has('Dying')&&!was.has('Dying')&&PART_OF_DYING.has(instance.name))continue;
      const label=conditionLabel(instance,value);
      if(instance.name==='Dying'&&!previous)cue('down','Down! '+label,false,instance.name);
      else if(previous&&value<previous.value)cue('loss',label,!conditionIsHelpful(instance.name),instance.name);
      else cue('gain',label,conditionIsHelpful(instance.name),instance.name);
    }
    for(const [key,{instance}] of was){
      // Buffs lapse every round (raised shields, cover). Only recoveries are news.
      if(now.has(key)||conditionIsHelpful(instance.name))continue;
      cue('loss','No longer '+(instance.name==='Persistent Damage'?'taking '+(instance.damageType??'ongoing')+' damage':instance.name),true,instance.name);
    }
    const had=activeEffects(old),has=activeEffects(unit);
    // An effect that also grants a condition of the same name is already announced.
    for(const e of has)if(!had.some(o=>o.name===e.name)&&!now.has(e.name))cue('gain',e.name,e.helpful,e.name);
    for(const e of had)if(!e.helpful&&!has.some(o=>o.name===e.name)&&!was.has(e.name))cue('loss','No longer '+e.name,true,e.name);
  }
  return cues;
}

/** A board message already says this, so it is not announced twice. */
export function messageCoversCue(text:string,cue:UnitCue){
  if(cue.kind==='damage')return /^[-−]\d/.test(text);
  if(cue.kind==='heal'||cue.kind==='temp')return /^\+\d/.test(text)&&!/AC\b/.test(text);
  if(cue.condition){
    const said=text.toLowerCase();
    return cue.condition.toLowerCase().split(' ').some(word=>word.length>=5&&said.includes(word));
  }
  return false;
}

export type FeedbackTone='crit'|'hit'|'miss'|'neutral';
export interface CombatFeedbackEvent {
  id:string;
  round:number;
  actorId?:string;
  actorName:string;
  side:CombatLogEntry['side'];
  action:string;
  /** Action glyphs lifted out of the name, such as "◆◆" or "↺". */
  cost?:string;
  detail:string;
  outcome?:{label:string;tone:FeedbackTone};
  targetIds:string[];
  move:boolean;
  /** The action was not allowed, so nothing happened and nothing was spent. */
  refused:boolean;
  effects:UnitCue[];
}
const MOVES=/^(step|stride|fly|crawl|climb|sneak|leap|quick jump|swim|burrow|stand|move|tumble through)\b/i;
const REFUSED=/\bout of (reach|range)\b|\bunavailable\b|^invalid\b|\binvalid (area|target|selection)|\brejected\b|\brefused\b|\bnot committed\b|\bunsupported\b|\bno longer available\b|^choose\b|^only one\b|^requires?\b|^no (legal|valid|supported)\b/i;
const ATTACK=/\bvs\.? AC\b|\bstrike\b|\bspell attack\b/i;

function outcomeFor(degree:DegreeOfSuccess|undefined,attack:boolean):CombatFeedbackEvent['outcome']{
  switch(degree){
    case 'criticalSuccess':return {label:attack?'Critical hit':'Critical success',tone:'crit'};
    case 'success':return {label:attack?'Hit':'Success',tone:'hit'};
    case 'failure':return {label:attack?'Miss':'Failure',tone:'miss'};
    case 'criticalFailure':return {label:attack?'Critical miss':'Critical failure',tone:'miss'};
    default:return undefined;
  }
}

/** Find named creatures in a log line. Repeated names are skipped, not guessed. */
function namedTargets(text:string,actorId:string|undefined,units:readonly Pick<Combatant,'id'|'name'>[]){
  const counts=new Map<string,number>();
  for(const u of units)counts.set(u.name,(counts.get(u.name)??0)+1);
  let rest=text;const found:string[]=[];
  for(const u of [...units].sort((a,b)=>b.name.length-a.name.length)){
    if(u.id===actorId||counts.get(u.name)!==1||!rest.includes(u.name))continue;
    found.push(u.id);rest=rest.split(u.name).join(' ');
  }
  return found;
}

/** Player-facing board event for one log entry; undefined for entries the board shows another way. */
export function feedbackEvent(entry:CombatLogEntry,units:readonly (Pick<Combatant,'id'|'name'>&{weapons?:readonly {name:string}[]})[]):CombatFeedbackEvent|undefined{
  if(entry.isBark||entry.id==='init-log')return undefined;
  // The damage line repeats what the target's own cue shows.
  if(entry.action==='Damage')return undefined;
  // Turn-order upkeep after a knockout; "Down!" and the initiative row show it.
  if(entry.action.startsWith('Initiative Shift'))return undefined;
  const named=units.filter(u=>u.name===entry.actorName);
  const actorId=entry.actorId??(named.length===1?named[0].id:undefined);
  const cost=entry.action.match(/([◆◇↺]+)/)?.[1]??(/\((\d)◆\)/.exec(entry.action)?.[1]);
  const digits=/\((\d)◆\)/.exec(entry.action)?.[1];
  const action=entry.action.replace(/\s*\(\d?[◆◇↺]+\)/g,'').replace(/\s*[◆◇↺]+/g,'').trim();
  const targets=entry.isSecret?[]:[...(entry.targetIds??namedTargets(entry.action+' '+entry.detail,actorId,units))].filter(id=>id!==actorId);
  // The app spent the cost but leaves the effect to the table; the rules text stays in the log.
  const byHand=entry.detail.startsWith('Manual cast');
  const refused=!entry.degree&&!entry.isSecret&&(REFUSED.test(entry.detail)||/\b(unavailable|rejected)$/i.test(entry.action));
  return {
    id:entry.id,round:entry.round,...(actorId?{actorId}:{}),actorName:entry.actorName,side:entry.side,action,
    ...(cost?{cost:digits?'◆'.repeat(Number(digits)):cost}:{}),
    // Effects that deal no damage log an untyped zero; a real zero means it was all prevented.
    detail:byHand?'Cost paid. Work out its effect yourself, then record it with the hammer button.':entry.detail.replace(/ · 0 {2}damage/,'').replace(/ · 0 (\w+ )?damage/g,' · no $1damage'),outcome:byHand?{label:'Resolve by hand',tone:'neutral'}:refused?{label:'Not possible',tone:'neutral'}:entry.isSecret||entry.check==='save'?undefined:outcomeFor(entry.degree,entry.check==='attack'||ATTACK.test(entry.action+' '+entry.detail)||!!units.find(u=>u.id===actorId)?.weapons?.some(w=>w.name===action)),
    targetIds:refused?[]:[...new Set(targets)],move:!refused&&MOVES.test(action),refused,effects:[],
  };
}

/** An area effect logs one line per creature; show it as one action with several targets. */
export function mergeAreaEvents(events:readonly CombatFeedbackEvent[]):CombatFeedbackEvent[]{
  const merged:CombatFeedbackEvent[]=[];
  for(const e of events){
    const last=merged.at(-1);
    const sameArea=last&&!e.move&&e.action!==''&&last.action===e.action&&last.actorName===e.actorName&&last.targetIds.length>0&&e.targetIds.length>0&&!e.targetIds.some(id=>last.targetIds.includes(id));
    if(!sameArea){merged.push(e);continue;}
    merged[merged.length-1]={...last,targetIds:[...last.targetIds,...e.targetIds],detail:last.detail+' '+e.detail,outcome:last.outcome?.label===e.outcome?.label?last.outcome:undefined};
  }
  return merged;
}

/** Add one cue to an event, adding repeated damage or healing together. */
function addCue(effects:readonly UnitCue[],cue:UnitCue):UnitCue[]{
  if(cue.kind==='save'){
    // The save comes before what it led to.
    if(effects.some(e=>e.unitId===cue.unitId&&e.kind==='save'))return [...effects];
    const first=effects.findIndex(e=>e.unitId===cue.unitId),i=first<0?effects.length:first;
    return [...effects.slice(0,i),cue,...effects.slice(i)];
  }
  if(cue.kind!=='damage'&&cue.kind!=='heal')return [...effects,cue];
  const i=effects.findIndex(e=>e.unitId===cue.unitId&&e.kind===cue.kind);
  if(i<0)return [...effects,cue];
  const total=Number(effects[i].label.slice(1))+Number(cue.label.slice(1));
  return effects.map((e,n)=>n===i?{...e,label:cue.label[0]+total}:e);
}

/**
 * Attach cues to their cause among `events` (oldest first). `fresh` marks events
 * recent enough to be the cause; with none, the cue becomes its own event so it
 * is never lost.
 */
export function attachCues(events:readonly CombatFeedbackEvent[],cues:readonly UnitCue[],fresh:ReadonlySet<string>,round:number,nextId:()=>string):CombatFeedbackEvent[]{
  const next=[...events];
  for(const cue of cues){
    let index=-1;
    for(const matches of [(e:CombatFeedbackEvent)=>e.targetIds.includes(cue.unitId),(e:CombatFeedbackEvent)=>!e.move&&!e.refused&&e.targetIds.length===0,(e:CombatFeedbackEvent)=>e.actorId===cue.unitId]){
      for(let i=next.length-1;i>=0&&index<0;i--)if(fresh.has(next[i].id)&&matches(next[i]))index=i;
      if(index>=0)break;
    }
    if(index>=0){next[index]={...next[index],effects:addCue(next[index].effects,cue)};continue;}
    const last=next.at(-1);
    if(last&&last.action===''&&last.actorId===cue.unitId&&last.round===round)next[next.length-1]={...last,effects:addCue(last.effects,cue)};
    else next.push({id:nextId(),round,actorId:cue.unitId,actorName:cue.unitName,side:cue.side,action:'',detail:'',targetIds:[],move:false,refused:false,effects:[cue]});
  }
  return next;
}

/** Net change per creature over a run of events, for the "since your last turn" line. */
export function summarizeEffects(events:readonly CombatFeedbackEvent[]):{unitId:string;unitName:string;side:Combatant['side'];parts:UnitCue[]}[]{
  const byUnit=new Map<string,UnitCue[]>();
  for(const cue of events.flatMap(e=>e.effects)){
    if(cue.kind==='save')continue;
    let parts=addCue(byUnit.get(cue.unitId)??[],cue);
    // Only the latest word on a condition matters in a summary.
    if(cue.condition)parts=parts.filter((p,i)=>p.condition!==cue.condition||i===parts.length-1);
    byUnit.set(cue.unitId,parts);
  }
  return [...byUnit.values()].map(parts=>({unitId:parts[0].unitId,unitName:parts[0].unitName,side:parts[0].side,parts}));
}

/** Shortest name that tells creatures apart: "Kyra", "Enforcer", "Rat (North)". */
export function shortNames(units:readonly Pick<Combatant,'id'|'name'|'side'>[]):Map<string,string>{
  const parts=(u:Pick<Combatant,'name'|'side'>)=>{
    const [,plain,tag]=/^(.*?)\s*(\([^)]*\)|#?\d+)?$/.exec(u.name.trim())??['',u.name,undefined],words=plain.split(/,| of | the | from /)[0].trim().split(/\s+/);
    // People go by first name; creatures by what they are.
    return {word:(u.side==='pc'?words[0]:words[words.length-1])||u.name,tag};
  };
  const all=units.map(u=>({id:u.id,name:u.name,...parts(u)}));
  return new Map(all.map(u=>[u.id,(all.some(o=>o.id!==u.id&&o.word===u.word&&o.tag===u.tag)?u.name:u.tag?u.word+' '+u.tag:u.word)]));
}
