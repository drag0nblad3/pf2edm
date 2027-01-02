import type {ActionDefinition,CompiledEntry} from '../core/contracts';
import {embeddedEntries,findCompiledEntry} from '../imports/compiledEntries';

/** The one description of what compiled rules data does. Cards, buttons,
 * confirmations and the DM's stat block all read it, so what they say is what
 * the engine plays. `describe-compiled.test.ts` fails when an entry holds a
 * field that nothing here reads. */

// Compiled payloads are JSON whose shape each engine reader checks for itself.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data=any;
type Lines=(string|undefined|false)[];

const words=(s:string)=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ').toLowerCase();
const upper=(s:string)=>s==='ac'?'AC':s.charAt(0).toUpperCase()+s.slice(1);
const list=(xs:readonly string[],last='and')=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' '+last+' '+xs[xs.length-1];
const signed=(n:number)=>n<0?'−'+-n:'+'+n;
const plural=(n:number,one:string)=>n+' '+one+(n===1?'':'s');
/** Rounds inside a fight, then minutes, hours and days. */
export function spanText(seconds:number):string{
 if(seconds<60)return plural(Math.round(seconds/6),'round');
 if(seconds<3600)return plural(seconds/60,'minute');
 return seconds<86400?plural(seconds/3600,'hour'):plural(seconds/86400,'day');
}
const degrees:Record<string,string>={criticalSuccess:'critical success',success:'success',failure:'failure',criticalFailure:'critical failure'};
const step=(from:string,to:string)=>'a '+degrees[from]+' becomes a '+degrees[to];
const amount=(type:string,value:number)=>signed(value)+' '+(type==='untyped'?'':type+' ')+(value<0?'penalty':'bonus');
const damage=(ds:readonly {formula:string;type:string;material?:string;recipientTrait?:string}[])=>ds.map(d=>d.formula+' '+d.type+(d.material?' (counts as '+d.material+')':'')+(d.recipientTrait?' to '+d.recipientTrait+' creatures':'')).join(' + ');
const sharedEnds:Record<string,string>={'start-of-next-turn':'until the start of your next turn','end-of-turn':'until the end of your turn','end-of-next-turn':'until the end of your next turn','own-turn-end':'until the end of its turn','thrower-turn-start':'until the start of your next turn'};

function condition(c:Data):string{
 const rounds=c.durationRounds??c.rounds;
 const lasting=c.sustainRounds?'while sustained'+(c.sustainRounds<100?', up to '+spanText(c.sustainRounds*6):''):c.durationDie?'for 1d'+c.durationDie+' rounds':
  rounds===1&&c.expiresOn?'until the '+c.expiresAt+' of '+(c.expiresOn==='caster'?'the user’s':'its')+' next turn':
  rounds?'for '+spanText(rounds*6)+(rounds>1&&c.expiresOn==='caster'&&c.expiresAt!=='start'?' (user’s turn)':''):
  c.until?sharedEnds[c.until]:c.oneRound?'for 1 round':c.untilEndOfAttackerNextTurn?'until the end of your next turn':'';
 const bound=c.while??c.expiresWhileCondition,permanent=['Blinded','Deafened','Dazzled','Enfeebled','Clumsy','Stupefied'].includes(c.name)&&!lasting&&!bound&&!c.whileInAura&&!c.held&&!c.expiresWithPersistentType;
 return [c.name+(c.value?' '+c.value:''),lasting,bound&&'while '+bound,c.whileInAura&&'while in the aura'+(c.lingersRounds?' and '+spanText(c.lingersRounds*6)+' after':''),permanent&&'permanently'].filter(Boolean).join(' ')+(c.ifAlready?' ('+c.ifAlready+' instead if it already is)':'')+
  (c.compelledApproach?' and must move closer'+(c.compelledApproach.avoidWater?', though not into water':'')+(c.compelledApproach.endsWhenAttacked?', off-guard, until attacked by it':''):'')+
  (c.critFailureDurationRounds?' ('+spanText(c.critFailureDurationRounds*6)+' on a critical failure)':'')+
  (c.triggersManipulateOnTurnStart?' (triggers manipulate reactions at the start of its turn)':'')+
  (c.traits?' ('+c.traits.join(', ')+')':'')+(c.onlyTraits?' ('+list(c.onlyTraits)+' only)':'');
}
/** A timed penalty a piece of ammunition leaves behind. */
const itemEffect=(e:Data)=>[e.speedsFt&&signed(e.speedsFt)+' ft to all Speeds',e.attack&&signed(e.attack.value)+' '+e.attack.type+' penalty to '+(e.attack.only?e.attack.only+' ':'')+'attack rolls',e.spells&&signed(e.spells.value)+' '+e.spells.type+' penalty to spell attack rolls and spell DCs',
 e.bleedWeakness&&'weakness '+e.bleedWeakness+' to persistent bleed damage, and DC '+(15+e.bleedDC)+' to end it'].filter(Boolean).join(', ')+' for '+spanText(e.rounds*6);
const share=(m:number)=>m===0.5?'half damage':m===1?'full damage':m===2?'double damage':'';
function outcome(o:Data,harms:boolean):string{
 const push=o.forcedMovement;
 return [harms&&share(o.damageMultiplier),...(o.persistent??[]).map((p:Data)=>(p.persistentMultiplier===0.5?'half of ':p.persistentMultiplier===2?'double ':'')+p.formula+' persistent '+p.type),
  ...(o.conditions??[]).map(condition),push&&(push.direction==='away'?'pushed ':'pulled ')+push.feet+' ft'+(push.center?' toward the center':'')].filter(Boolean).join(', ');
}
const isBasic=(table:Data)=>!table.criticalSuccess?.damageMultiplier&&table.success?.damageMultiplier===0.5&&table.failure?.damageMultiplier===1&&table.criticalFailure?.damageMultiplier===2;
/** What each result brings; a basic save's own damage steps go without saying. */
function outcomes(table:Data,ds:readonly unknown[]):string[]{
 return Object.keys(degrees).map(k=>({k,text:outcome(table[k]??{},ds.length>0&&!isBasic(table))})).filter(x=>x.text).map(x=>upper(degrees[x.k])+': '+x.text);
}
function area(t:Data):string{
 if(t.kind!=='area')return (t.upTo?'Up to '+t.upTo+' creatures':'1 creature')+' within '+t.rangeFt+' ft';
 const away=t.shape==='burst'||t.rangeFt>t.sizeFt;
 return (t.secondRow?'10-foot-wide, ':'')+t.sizeFt+'-foot '+t.shape+(t.heightFt?', '+t.heightFt+' ft tall,':'')+(away?' within '+t.rangeFt+' ft':'')+(t.includeOrigin&&t.shape!=='burst'?', including its own space':'');
}
function limits(m:Data):string{
 return [m.livingOnly&&'living creatures only',m.undeadOnly&&'undead creatures only',m.hostileOnly&&'enemies only',m.groundedOnly&&'creatures on the ground only',m.sharesSpace&&'creatures in its own space only',
  m.held&&(m.held==='hold'?'creatures it holds only':'grabbed creatures only'),m.requiresVisualOrigin&&'only those who can see it',
  m.spares&&'not '+m.spares+'s',m.excludeRecipientTrait&&'not '+m.excludeRecipientTrait+'s',m.excludeSourceRoot&&'not its own kind',m.toKin&&'between it and another of its kind',m.drowns&&'creatures that cannot breathe water only'].filter(Boolean).join(', ');
}
function frequency(f:Data):string{
 if(!f||f==='unlimited')return '';
 if(f.kind==='scope')return (f.limit===1?'Once':f.limit+' times')+' per '+f.scope;
 return 'Recharges after '+(f.delay.kind==='die'?'1d'+f.delay.sides+' '+f.clock+'s':spanText(f.delay.rounds*6));
}
function immunity(i:Data):string{
 const all=Object.keys(degrees).every(d=>i.degrees.includes(d));
 return 'Then immune for '+spanText(i.seconds)+(all?'':' after a '+list(i.degrees.map((d:string)=>degrees[d]),'or'))+(i.scope==='same-caster'?' to this user':'');
}
/** A save against damage and conditions, as every item, creature and spell states it. */
export function saveLines(m:Data):string[]{
 const ds=m.damage??[],limited=limits(m),random=m.randomOutcomes as Data[]|undefined;
 return ([
  [m.target&&area(m.target),damage(ds),(isBasic(m.outcomes)?'basic ':'')+upper(m.save)+(m.dc===undefined?' save':' DC '+m.dc)].filter(Boolean).join(' · '),
  limited&&'Affects '+limited,
  ...(random?random.flatMap((o,i)=>['One of '+random.length+' at random, '+(i+1),...outcomes(o,ds)]):outcomes(m.outcomes,ds)),
  m.drowns&&'Drowning: it holds its breath, and all it can do is save again (1 action) to bring the water up; on a critical failure it is already suffocating',
  m.escapeDC&&'All of it until the target Escapes (DC '+m.escapeDC+')',
  m.onlyAgainst&&'A failure also makes '+m.onlyAgainst.trait+' creatures '+list(m.onlyAgainst.conditions.map(condition))+' ('+list(m.onlyAgainst.traits)+')',
  m.kindDamage&&upper(m.kindDamage.trait)+'s take '+damage(m.kindDamage.damage)+' instead',
  m.exposure&&(m.exposure.anyResult?'Then its own affliction, whatever the save':'A failed save also brings its own affliction')+((name?:string)=>name?': '+name:'')(findCompiledEntry(m.exposure.sourceItemId)?.actions[0]?.source.name),
  m.reducedSizeFt&&m.reducedSizeFt+' ft while it has lost segments',
  ...(m.damageByActions??[]).map((ds:Data,i:number)=>plural(i+1,'action')+': '+damage(ds)),
  m.clearsArea&&'Whoever fails is also pushed out of the area',
  m.leaves&&'Leaves '+(m.leaves.terrain==='concealment'?'concealment':m.leaves.terrain+' terrain')+' for '+(m.leaves.rounds==='recharge'?'as long as it recharges':spanText(m.leaves.rounds*6)),
  m.immunity&&immunity(m.immunity),
  m.recovered&&'Recovering from '+m.recovered+' also ends in immunity'+(m.family?' to every '+m.family+' aura':''),
  frequency(m.frequency),
 ] as Lines).filter((x):x is string=>!!x);
}
/** One line for a button, from the same words. */
export const saveSummary=(m:Data)=>saveLines({...m,frequency:undefined,immunity:undefined}).join(' · ');

/** Who receives an effect; nothing when it is simply whoever drinks or wears it. */
const whom:Record<string,string>={weapon:'Goes on a weapon',armor:'Goes on worn armor','weapon-or-armor':'Goes on a weapon or worn armor',creature:'Goes on you or a willing creature you can reach',touched:'For the creature you touch',
 'self-or-creature-in-reach':'For you or a creature you can reach','struck-creature':'On the creature it hits'};
const against=(m:Data)=>[
 m.traits?.length&&'against '+list(m.traits,'or')+' effects',m.against&&'against '+(m.against==='affliction'?'afflictions':list([m.against].flat().map(words),'or')),
 m.inflicts&&'against effects that would leave you '+list([m.inflicts].flat().map(words),'or'),m.origin&&'against '+m.origin+'s',
 m.actions&&'to '+list(m.actions.map(words),'or'),m.finding&&'to find '+words(m.finding),
 m.maxStageSeconds&&'with stages up to '+spanText(m.maxStageSeconds),m.dailySaves===false&&'not on daily saves',
].filter(Boolean).map(x=>' '+x).join('');
const every=(s:string)=>s==='all'||s==='any'?'all':words(s);
const energy=(s:string)=>s==='all-damage'?'all damage':s==='attuned'?'the chosen energy':s==='not-attuned'?'the energies not chosen':words(s);
const defends=(g:Data)=>(g.except?' (except '+list(g.except.map(words))+')':'')+(g.exceptMaterials?' (except '+list(g.exceptMaterials.map(words))+')':'')+(g.exceptTypes?' (except '+list(g.exceptTypes.map(words))+')':'');
const speedValue=(v:Data)=>typeof v==='number'?v+' ft':v==='land-speed'?'your land Speed':'half your land Speed';
const readable=(s:string)=>words(s.replace(/^.*\.(?=[^.]+$)/,''));

/** A published Foundry rule that an effect lends. */
function ruleText(r:Data):string{
 const facts=(p:Data):string[]=>typeof p==='string'?[p]:p?.or?[p.or.flatMap(facts).join('|')]:[];
 const when=(r.predicate??[]).flatMap(facts),actions=when.filter((f:string)=>f.startsWith('action:')).map((f:string)=>list(f.split('|').map(x=>words(x.replace('action:',''))),'or'));
 const unarmed=when.some((f:string)=>/unarmed|FIST/.test(f))||/FIST/.test(r.itemId??'')||r.itemId?.includes('item|id');
 const to=actions.length?' to '+actions.join(' and '):'';
 switch(r.key){
  case 'Sense':return upper(words(r.selector))+(r.range?' '+r.range+' ft':'')+(r.acuity?' ('+r.acuity+')':'');
  case 'BaseSpeed':return upper(r.selector)+' Speed equal to '+speedValue(r.value);
  case 'TempHP':return 'Temporary Hit Points equal to '+(r.value==='@actor.level'?'your level':r.value);
  case 'FlatModifier':return (typeof r.value==='number'?amount(r.type,r.value):'Your level as a '+r.type+' bonus')+' to '+list([r.selector].flat().map(words))+to;
  case 'DamageDice':return (r.critical?'On a critical hit, ':'')+(r.diceNumber+r.dieSize)+' '+(r.category?r.category+' ':'extra ')+r.damageType+' damage'+(unarmed?' on unarmed attacks':r.selector==='strike-damage'?' on Strikes':' with '+words(r.selector.replace(/-damage$/,'')));
  case 'Strike':{
   if(r.fist)return 'Your fists count as attacks this can improve';
   const d=r.damage.base,name=r.slug??r.baseType??readable(r.label);
   return upper(words(name))+' '+r.category+' attack, '+d.dice+d.die+' '+d.damageType+(r.traits?.length?' ('+r.traits.join(', ')+')':'')+(r.range?' at '+r.range+' ft':'')+(r.group?', '+r.group+' group':'');
  }
  case 'ItemAlteration':{
   const owner=unarmed?'Your unarmed attacks':r.itemType?'Your '+r.itemType+'s':'Your attacks',base=r.fromEquipment===false?' without equipment of their own':'';
   if(r.property==='runes-potency')return owner+' get +'+r.value+' to hit'+base;
   if(r.property==='runes-striking')return owner+' deal '+(r.value+1)+' weapon dice'+base;
   if(r.property==='damage-dice-faces')return owner+' use the next larger die';
   return owner+(r.mode==='remove'?' lose ':' gain ')+'the '+r.value+' trait';
  }
  // The spell is on the creature for rules that ask for it; the engine plays the rest itself.
  case 'SpellPresence':return 'Its other effects are offered while it lasts';
  case 'RollOption':return r.option==='self:condition:off-guard:ignore:flanking'?'Not Off-Guard to creatures that flank you':upper(words(r.option??r.key));
  case 'AdjustDegreeOfSuccess':{
   const shifts=Object.entries(r.adjustment??{}).map(([from,dir])=>words(from)+' becomes '+words(String(dir)));
   return 'On '+list([r.selector].flat().map(words))+to+', '+list(shifts);
  }
  case 'AdjustStrike':{
   const needs=[r.predicate??[]].flat().map((p:unknown)=>typeof p==='string'&&/^parent:origin:trait:([a-z-]+)$/.exec(p)?.[1]).filter(Boolean);
   return 'Affected Strikes gain the '+r.value+' trait'+(needs.length?' if the caster has the '+list(needs as string[],'and')+' trait':'');
  }
  default:return upper(words(r.key));
 }
}
const grants:Record<string,(g:Data)=>string|string[]>={
 'rule':g=>ruleText(g.rule),
 'concealed':g=>'Concealed'+(g.hide===false?', which is not enough to Hide':''),
 'unflanked':()=>'Not Off-Guard to creatures that flank you',
 'save-modifier':g=>amount(g.type,g.value)+' to '+upper(every(g.save)).replace('All','all')+' saves'+against(g),
 'save-degree':g=>'On '+(g.save?upper(words(g.save))+' ':'')+'saves'+against(g)+', '+step(g.from,g.to),
 'save-dc-modifier':g=>amount(g.type,g.value)+' to your '+upper(g.save)+' DC'+against(g),
 'reflex-dc-modifier':g=>amount(g.type,g.value)+' to your Reflex DC'+against(g),
 'spell-dc-modifier':g=>amount(g.type,g.value)+' to the DCs of your '+g.spells+' spells',
 'perception-modifier':g=>amount(g.type,g.value)+' to Perception'+against(g),
 'perception-dc-modifier':g=>amount(g.type,g.value)+' to your Perception DC',
 'initiative-modifier':g=>amount(g.type,g.value)+' to initiative',
 'skill-modifier':g=>amount(g.type,g.value)+' to '+(every(g.skill)==='all'?'skill checks':upper(words(g.skill)))+against(g),
 'skill-degree':g=>'On '+(g.skill==='any'?'skill checks':upper(words(g.skill)))+against(g)+', '+step(g.from,g.to),
 'skill-rank':g=>'One '+(g.skills?list(g.skills.map(words),'or')+' ':'')+'skill counts as '+(g.rank==='untrained'?'untrained':'at least trained')+', chosen at '+g.chosen,
 'attack-modifier':g=>amount(g.type,g.value)+' to '+every(g.attacks)+(g.attacks==='strike'?' attack':'')+' attack rolls'.replace(' attack',g.attacks==='strike'?'':' attack'),
 'ac-modifier':g=>amount(g.type,g.value)+' to AC, using your '+words(g.proficiency)+' proficiency',
 'armor-proficiency':g=>'AC uses your '+words(g.proficiency)+' proficiency, whatever you wear',
 'dexterity-cap':g=>'Dexterity adds at most +'+g.value+' to AC',
 'modifier':g=>amount(g.type,g.value)+(g.selectors.some((s:string)=>/speed/.test(s))?' ft':'')+' to '+list(g.selectors.map((s:string)=>/^(attack|damage|.*speeds?)$/.test(s)?words(s):upper(words(s))))+against(g),
 'speed':g=>upper(g.movement)+' Speed '+(typeof g.feet==='number'?'':'equal to ')+speedValue(g.feet)+(g.atMost?', at most '+speedValue(g.atMost):'')+(g.atLeast?', or '+speedValue(g.atLeast)+' if faster':''),
 'speed-modifier':g=>amount(g.type,g.value).replace(/(\d+)/,'$1 ft')+' to '+(g.speeds==='all'?'all Speeds':(g.speeds?words(g.speeds)+' ':'')+'Speed'),
 'sense':g=>upper(words(g.sense)),
 'targeting':g=>'Within '+g.rangeFt+' ft you ignore concealment'.slice(0,g.ignoresConcealed?undefined:0)+', and the flat check to target hidden creatures is DC '+g.hiddenDC,
 'cover-reduction':g=>'Targets of your '+words(g.attack)+'s get '+g.value+' less AC from cover',
 'chosen-resistance':g=>'Resistance '+g.value+' to one of '+list(g.damageTypes,'or')+', fixed when it is made',
 'resistance':g=>'Resistance '+g.value+' to '+energy(g.damageType)+defends(g),
 'weakness':g=>'Weakness '+g.value+' to '+energy(g.damageType)+defends(g),
 'damage-defense':g=>(g.defense==='immunity'?'Immune':upper(g.defense)+' '+g.value)+' to '+energy(g.damageType)+defends(g),
 'persistent-damage-defense':g=>'Resistance '+g.value+' to persistent '+list(g.damageTypes)+' damage, and you roll to end it as if '+(g.recovery==='appropriate-aid'?'helped':words(g.recovery)),
 'temporary-hp':g=>plural(g.value,'temporary Hit Point')+(g.renewsAfterFullHealthSeconds?', back after '+spanText(g.renewsAfterFullHealthSeconds)+' at full health':''),
 'temporary-hp-each-turn':g=>plural(g.value,'temporary Hit Point')+' at the start of each turn',
 'fast-healing':g=>'Fast healing '+g.value+(g.heals?' ('+g.heals+' creatures)':''),
 'recovery-dc-decrease':g=>'Recovery check DC is '+g.value+' lower',
 'retaliation':g=>g.formula+' '+g.damageType+' damage to whoever hits you with '+(g.adjacentMeleeHits?'a melee attack while adjacent':'an unarmed attack or touches you'),
 'strike-damage':g=>g.formula+' extra '+(g.damageType==='attuned'?'damage of the chosen energy':words(g.damageType)+' damage')+' on '+words(g.attacks)+' Strikes',
 'damage-per-die':g=>signed(g.value)+' damage per die from '+list(g.damage.map(words))+' damage',
 'damage-taken':g=>'You lose '+g.perLevel+' Hit Points per level'+(g.unrecoverable?', which cannot be healed while it lasts':''),
 'attunement':g=>'Attuned to '+list(g.options,'or')+', chosen at '+g.chosen,
 'burst':g=>plural(g.actions,'action')+(g.ends?', ending the effect':'')+': '+g.feet+'-foot '+g.area+', '+g.dicePerInterval+'d'+g.die+' damage of '+energy(g.damageType)+' per '+spanText(g.intervalSeconds)+' left (up to '+g.maxDice+'d'+g.die+'), '+(g.basic?'basic ':'')+upper(g.save)+' DC '+g.dc,
 'save-activity':g=>[g.name+' ('+plural(g.activity.actions,'action')+'): '+[...saveLines(g.activity),g.activity.traits.length&&'Traits: '+g.activity.traits.join(', ')].filter(Boolean).join(' · ')],
 'reach-increase':g=>'Reach grows by '+g.feet+' ft',
 'unarmed-attack':g=>upper(words(g.name))+' unarmed attack, '+g.formula+' '+g.damageType+(g.traits.length?' ('+g.traits.join(', ')+')':'')+(g.strikingRunes===false?', not raised by striking runes':'')+(g.specialization?', with your weapon specialization damage':''),
 'fist':g=>'Your fist deals '+g.formula+' '+g.damageType+' and loses the '+g.removesTrait+' trait',
 'maneuver-size':g=>'You can '+list(g.actions.map(words),'or')+' creatures up to '+plural(g.sizes,'size')+' larger',
 'step-into-difficult-terrain':()=>'You can Step into difficult terrain',
 'condition':g=>upper(g.condition)+(g.removable===false?', which cannot be removed while it lasts':''),
 'bulk-limit-decrease':g=>'You are encumbered at '+g.encumbered+' less Bulk and carry at most '+g.maximum+' less',
 'action':g=>'You can use '+upper(words(g.action))+(g.ends?', which ends the effect':''),
 'spell-effect':g=>'The effect of '+upper(words(g.spell))+(g.rank?' (rank '+g.rank+')':''),
 'cannot-drop-weapon':()=>'You cannot drop your weapon',
 'hunts-by-scent':()=>'Your hunted prey cannot be undetected while within your scent range',
 'double-leap-distance':()=>'Double the distance you Leap',
 'bright-light':g=>'Casts bright light in a '+g.radiusFt+'-foot radius',
 'leaves-difficult-terrain':()=>'The squares you Step or Stride out of become difficult terrain',
 'gentle-landing-on-end':()=>'If still flying when the spell ends, you float safely to the ground',
};
/** A penalty or weakness that a failed save leaves for a while. */
const penalty=(p:Data)=>(p.kind==='weakness'?'weakness '+(p.value==='level'?'equal to the caster’s level':p.value==='half-level'?'equal to half the caster’s level':p.value)+' to '+words(p.damageType):amount(p.type,p.value)+' to '+p.selector)+' '+
 (p.until.sustained?'while sustained'+(p.until.sustained<100?', up to '+spanText(p.until.sustained*6):''):p.until.rounds?'for '+spanText(p.until.rounds*6):p.until.turn==='recipient-start'?'until the start of its next turn':'until the end of the user’s next turn')+(p.lockSpeeds?'; cannot benefit from Speed bonuses or take other Speed penalties':'');
const penaltyLines=(r:Data):string[]=>Object.keys(degrees).filter(k=>r.penalties?.[k]?.length).map(k=>upper(degrees[k])+': '+r.penalties[k].map(penalty).join(', '));
const grantLines=(gs:readonly Data[]):string[]=>[...new Set(gs.flatMap(g=>(grants[g.kind]??(()=>upper(words(g.kind))))(g)))];

/** What a spell does at one rank; without a rank, at its lowest. */
const atRank=(ranks:readonly Data[],rank?:number)=>ranks.filter(r=>rank===undefined||r.rank<=rank).at(rank===undefined?0:-1)??ranks[0];
const bombOutcomes=(o:Data)=>Object.keys(degrees).filter(k=>o[k]?.length).map(k=>upper(degrees[k])+': '+o[k].map(condition).join(', '));

/** Where Sustaining a spell can put its area, and whom it asks to save there. */
const moveLines=(m?:Data):string[]=>m?['Once per round, Sustain it to move it '+[m.ft&&'up to '+m.ft+' ft',m.inRange&&'within its range of you'].filter(Boolean).join(', ')+(m.soon?', even in the round it is cast':''),
 ...(m.asks?[(m.asks==='chosen'?'Then you can have creatures there save':'Creatures there then save')+(m.everyone?', in the air too':'')]:[])]:[];
/** What a lasting area is like to move and see in. */
const leaves=(d:Data)=>[d.difficult&&'Difficult terrain',d.concealment&&'Conceals those inside, and everyone else from them'];

/** Each stage of an affliction and how long it lasts. */
const stageLines=(d:Data):string[]=>d.stages.map((s:Data,i:number)=>'Stage '+(i+1)+': '+[s.damage&&s.damage+' '+(s.damageType??d.kind)+' damage',s.bleed&&s.bleed+' persistent bleed damage',
  ...(s.conditions??[]).map((c:Data)=>words(c.id)+(c.value?' '+c.value:'')+(c.held?' that can’t be reduced':'')+(c.rounds?' for '+spanText(c.rounds*6):'')),s.speedPenalty&&'−'+s.speedPenalty.feet+' ft '+(s.speedPenalty.speeds==='all'?'to all Speeds':words(s.speedPenalty.speeds)+' Speed'),s.noReactions&&'no reactions',s.bleedRecovery&&'+'+s.bleedRecovery+' to the DC to end persistent bleed damage'].filter(Boolean).join(', ').replace(/^$/,'nothing yet')+' ('+(s.intervalDie?'1d'+s.intervalDie+' × ':'')+spanText(s.seconds)+')');
const afflictionLines=(d:Data):Lines=>['A failed save starts '+d.name+' ('+list(d.traits,'and')+', level '+d.level+'), at stage 2 on a critical failure'+(d.maximumSeconds?', for up to '+spanText(d.maximumSeconds):''),...stageLines(d),
 d.save[0].toUpperCase()+d.save.slice(1)+' save each stage',d.bleedHoldsSickened&&'Sickened can’t go below 1 while that bleeding lasts',d.immuneSeconds&&'A critical success makes the creature immune to '+d.name+' for '+spanText(d.immuneSeconds),
 d.immune&&'Immune: '+list([...d.immune.traits.map((t:string)=>'creatures with the '+t+' trait'),...d.immune.creatures.map((c:string)=>c+'s')],'and')];

/** A case the game decides, in words; anything else is the caster's choice. */
const decidedLine:Record<string,readonly [met:string,not:string]>={
 'dealt-damage':['If you already dealt damage to an enemy this turn with a Strike or spell','If you have not dealt damage to an enemy this turn with a Strike or spell'],
 'target-casts-divine':['If the target can cast divine spells','If the target cannot cast divine spells'],
};
const choiceLine=(d:Data):string|false=>!!d.choice&&(d.choice.decidedBy?decidedLine[d.choice.decidedBy][d.choice.key===d.choice.decidedBy?0:1]:'If you choose '+d.choice.label.toLowerCase()+' as you cast it');
const escapeLines=(r:Data):string[]=>[['escapes','can Escape to end '],['interacts','can Interact to end ']].flatMap(([how,says])=>Object.keys(degrees).filter(k=>r[how]?.[k]?.length).map(k=>upper(degrees[k])+': '+says+list(r[how][k])));
/** What the caster has from a spell cast at others. */
const gainLine=(g:Data|undefined)=>g&&'You gain '+(g.per?g.formula+' temporary Hit Points for each living creature in it':'temporary Hit Points equal to the '+g.damageType+' damage it takes')+', for '+spanText(g.rounds*6);

/** Each effect type the compiler can emit, in the reader's words. */
export const effectText:Record<string,(d:Data,rank?:number)=>Lines>={
 'item.spell':d=>['Casts '+d.spell+(d.rank?' at rank '+d.rank:'')+(d.on==='wearer'?' on yourself':''),
  [d.dc&&'DC '+d.dc,d.attack&&'attack '+signed(d.attack)].filter(Boolean).join(' · '),d.spellheart&&'Your own spell DC and attack are used if higher',
  d.resonant&&'Only while its stone is in a wayfinder',d.innate&&'Cast as '+(d.tradition?'a '+d.tradition:'an')+' innate spell',d.seconds&&'Lasts '+spanText(d.seconds)],
 'item.spellgun':d=>['One ranged attack with your spell or firearm attack modifier, whichever is better; range increment '+d.rangeFt+' ft',
  'On a hit: '+d.damage.formula+' '+d.damage.type+(d.night?' ('+d.night+' at night)':'')+(d.persistent?' and '+d.persistent.formula+' persistent '+d.persistent.type:'')+(d.material?', treated as '+d.material:''),
  ...(['criticalSuccess','success'] as const).map(k=>upper(degrees[k])+': '+[d[k].times===2?'double damage':'full damage',d[k].pushFt&&'pushed '+d[k].pushFt+' ft',d[k].blindedRounds&&'Blinded for '+d[k].blindedRounds+' round',d[k].dazzled&&(d[k].dazzled==='one-round'?'Dazzled until your next turn':'Dazzled while it burns'),
   d[k].enfeebledIfWeak&&'Enfeebled '+d[k].enfeebledIfWeak+' for 1 minute if weak to '+d.material,d[k].drained&&'Drained '+d[k].drained+' ('+d[k].drainedBelowHalf+' below half its Hit Points)',d[k].doomed&&'Doomed '+d[k].doomed].filter(Boolean).join(', '))],
 'item.spell-cards':d=>[d.cards+' cards: '+(d.holds==='one-cantrip'?'all of one common cantrip':'one of each common Player Core cantrip'),'Draw one to cast its cantrip at rank '+d.rank+' for its normal actions; each card works once','DC '+d.dc+', spell attack '+signed(d.attack)],
 'item.inscribed-spell':d=>['Casts '+(d.spell??'the spell written in it')+' at rank '+d.rank,d.spotlight&&'Right after casting from it, 1 action: enemies within 30 ft who fail a Will save are fascinated until the end of your next turn',d.rider&&'A '+words(d.rider.on)+' also deals '+d.rider.persistent.formula+' persistent '+d.rider.persistent.type+' damage'],
 'save.activity':d=>[...(d.gains?['Gains the traits: '+d.gains.join(', ')]:[]),...saveLines(d)],
 'strike.critical-ward':d=>['After a critical hit by a weapon or unarmed attack: DC '+d.dc+' flat check','Success: it is a normal hit'],
 'creature.engulf':d=>['Strides up to double its Speed and takes in the creatures it reaches, as many as fit in its space: Reflex DC '+d.dc,'Failure: Grabbed and Slowed 1 inside, '+d.formula+' '+d.type+' damage now and at the end of each of its turns','Escape DC '+d.escape+', or '+d.rupture+' piercing or slashing damage at once from inside'],
 'creature.extra-reactions':d=>[plural(d.count,'extra reaction')+' each round, only for Reactive Strikes',d.heads.length&&'Each with a different one of: '+list(d.heads,'and')],
 'save.death':d=>['When it dies, everyone within '+d.radiusFt+' ft'+(d.restores?' that lives':''),...saveLines(d),...(d.restores?['Its undead allies there regain '+d.restores+' HP']:[])],
 'save.aura':d=>['Aura '+d.radiusFt+' ft, on '+list(d.on.map((o:string)=>o==='enter'?'entering':o+'ing a turn there'),'or'),...saveLines(d)],
 'spell.vigor-recovery':(d,rank)=>{const r=atRank(d.ranks,rank);return ['Rank '+r.rank+' · '+d.rangeFt+' ft: '+r.formula+' temporary HP for '+plural(d.rounds,'round'),'Temporary HP from this spell suppressed for '+plural(d.immunityRounds,'round'),'Optional assisted recovery: '+d.recoveryTypes.join(' or ')];},
 'spell.weapon-end-turn-damage':d=>['Touch; chosen held weapon','Creature within '+d.rangeFt+' ft takes '+d.damageType+' damage for successful Strikes that turn (maximum '+d.maximumHits+' hits)',d.ranks.map((r:{rank:number;perHit:number})=>'R'+r.rank+' '+r.perHit+'/hit').join(', '),plural(d.rounds,'round')],
 'spell.renewable-shield':d=>['+'+d.acBonus+' circumstance AC; Shield Block with created shield',d.hp+' HP; +'+d.hardnessBonus+' Hardness against '+d.bonusTypes.join(' or '),'Sustain to renew, '+d.rounds+' rounds maximum',d.ranks.map((r:{rank:number;hardness:number})=>'R'+r.rank+' Hardness '+r.hardness).join(', ')],
 'spell.cancel-misfortune':d=>['Optional cancellation of misfortune before a check; '+plural(d.rounds,'round'),'After use: immune for '+plural(d.immunityRounds,'round')],
 'spell.action-obligation':d=>['Will save · '+d.rangeFt+' ft', d.actions.join(', ')+' each turn, or take '+d.ranks[0].formula+' '+d.damageType+' damage ('+(d.nonlethal?'nonlethal':'lethal')+')', 'Success '+d.rounds.success+' / failure '+d.rounds.failure+' / critical failure '+d.rounds.criticalFailure+' rounds',d.ranks.map((r:{rank:number;formula:string})=>'R'+r.rank+' '+r.formula).join(', ')],
 'spell.fixed-rune':d=>['Rank '+d.rank+' · '+d.rangeFt+' ft, chosen metal weapon','+'+d.potencyFloor+' potency and '+d.rune+' rune for '+plural(d.rounds,'round'),d.metalTargetFormula+' rune damage against metal targets'],
 'spell.visible-teleport':d=>['Rank '+d.rank+' · self-teleport '+d.rangeFt+' ft to a '+d.visibility+' unoccupied square','Off-map travel from rank '+d.higherRank+' not played'],
 'spell.attack':(d,rank)=>{const r=atRank(d.ranks,rank);return ['Rank '+r.rank+' · '+d.rangeMode+' spell attack within '+d.rangeFt+' ft',r.formula+' '+r.type+' damage on a hit; double on a critical hit',r.failure?'Half damage on a failure':'No damage on a failure',d.pull&&'Optional pull: up to '+d.pull.success+' ft on a hit, '+d.pull.criticalSuccess+' ft on a critical hit',r.condition&&r.condition.name+' '+r.condition.value+' for '+plural(r.condition.rounds,'round')+' on '+(r.condition.onFailure?'any result except critical failure':'a hit')];},
 'spell.save':(d,rank)=>{
  const r=atRank(d.ranks,rank),target=d.target.kind==='area'?{...d.target,sizeFt:r.sizeFt??d.target.rangeFt}:d.target;
  return ['Rank '+r.rank,choiceLine(d),...saveLines({save:d.save,target:{...target,upTo:r.targets},livingOnly:d.livingOnly,undeadOnly:d.undeadOnly,hostileOnly:d.hostileOnly,groundedOnly:d.groundedOnly,spares:d.spares,damage:r.damage,outcomes:r.outcomes,immunity:d.immunity}),...penaltyLines(r),...escapeLines(r),...(d.saveModifiers??[]).map((m:Data)=>amount(m.type,m.value)+' to the save for '+list(m.whenAny.map((w:string)=>words(w.replace(/^self:(?:trait|condition):/,''))),'or')),gainLine(d.gain),d.effectTraits&&'It is also '+list(d.effectTraits.map((t:string)=>'a '+t+' effect'),'and'),d.requiresPerceivingOrigin&&'Target must be able to see, hear, or otherwise understand you',d.draws&&'Those nearer to the center move first',d.basic&&!r.damage.length&&'Basic save',d.first&&'Also '+d.first.formula+' '+d.first.type+' damage, whatever the save',...(d.affliction?afflictionLines(d.affliction):[])];
 },
 'spell.area':(d,rank)=>{
  const r=atRank(d.ranks,rank),when=[...d.on.map((o:string)=>o==='enter'?'enters':o+'s a turn there'),d.initial&&'is there when it is cast'].filter(Boolean);
  return ['Rank '+r.rank+' · stays '+(d.sustained?'while sustained, up to ':'')+spanText(d.rounds*6),choiceLine(d),...leaves(d),when.length>0&&'Saves when a creature '+list(when,'or')+(d.once?', '+({turn:'once per turn',round:'once per round',entry:'entering counts once per round'} as Record<string,string>)[d.once]:''),...moveLines(d.moves),d.repeats&&'Everyone in it saves again the first time each round you Sustain it, '+(d.repeats==='soon'?'even in the round you cast it':'from your next turn on'),
   ...saveLines({save:d.save,target:{...d.target,sizeFt:r.sizeFt},livingOnly:d.livingOnly,hostileOnly:d.hostileOnly,groundedOnly:d.groundedOnly,damage:r.damage,outcomes:r.outcomes,immunity:d.immunity}),...penaltyLines(r),...escapeLines(r),d.draws&&'Those nearer to the center move first',...(r.again?['Once it has moved, instead',...outcomes(r.again,r.damage)]:[]),
   r.lingers&&r.lingers.formula+' '+r.lingers.type+' damage to a creature that '+(d.lingering==='end-turn'?'ends':'starts')+' its turn there',d.unlessImmune&&'No effect on creatures immune to '+d.unlessImmune+' damage',d.entangles&&'Whoever fails has -'+d.entangles+' ft Speed until it leaves the area. An Escape against the spell DC ends it, and Immobilized',d.slowsInArea&&'Whoever fails has -'+d.slowsInArea+' ft Speed until it leaves the area',d.difficultForFliers&&'Difficult terrain for flying creatures',d.suppressesScent&&'Creatures inside cannot detect anything using scent',d.grips&&'It holds whoever it grabs or restrains until it ends or they Escape against the spell DC',r.squeezes&&'The first time each round you Sustain it, '+r.squeezes.Grabbed.formula+' '+r.squeezes.Grabbed.type+' damage to each creature it has Grabbed and '+r.squeezes.Restrained.formula+' '+r.squeezes.Restrained.type+' to each it has Restrained',r.jinx&&'Whoever fails rolls its first attack that round twice and takes the lower result. If that attack fails, it takes '+r.jinx.formula+' '+r.jinx.type+' damage',d.excludeCaster&&'Not you',d.dismissible&&'You can Dismiss it',d.confusedSparesOrigin&&'Confused targets never harm you',d.suppressesSpiritsense&&'Dazzled creatures cannot use spiritsense while dazzled this way',d.basic&&!r.damage.length&&'Basic save'];
 },
 'spell.ground':(d,rank)=>{
  const r=atRank(d.ranks,rank);
  return ['Rank '+r.rank+' · '+area({...d.target,sizeFt:r.sizeFt})+' · stays '+spanText(d.rounds*6),...leaves(d),d.dismissible&&'You can Dismiss it',
   d.damage&&r.formula+' '+d.damage.type+' damage to a creature that '+({'start-turn':'starts its turn there','end-turn':'ends its turn there','enter-area-or-start-turn':'enters or starts its turn there'} as Record<string,string>)[d.damage.trigger]];
 },
 'spell.timed-benefit':(d,rank)=>{
  const r=atRank(d.ranks,rank),range=r.reach?.rangeFt??d.rangeFt,who=r.reach?.target??d.target,count=r.reach?.count??d.count;
  const many=count>1?'up to '+count+' ':'',one=(d.only?d.only+' ':'')+words(who),reached=count==='actions'?'1 '+one+' per action spent':count?many+(who==='allies'?one:one+'s'):who==='allies'?'allies':'1 '+one;
  return ['Rank '+r.rank+' · '+(who==='self'||!range?'yourself':reached+' within '+range+' ft'+(d.withSelf===undefined?'':d.withSelf?', yourself included':', not yourself'))+' · '+(d.sustained?'sustained up to ':'')+(r.untilPreparations?'until your next daily preparations':spanText(r.seconds)),...grantLines(r.grants),
   d.wears&&(d.wears.on==='hit'?'Each hit by a '+list(d.wears.damageTypes,'or')+' attack':'Each time it takes damage it resists or is weak to because of the spell, that')+' takes '+spanText(d.wears.seconds)+' off its time',
   d.dismissible&&'You can Dismiss it',
   d.dismissOnDamage&&'After taking '+d.dismissOnDamage+' damage, the target can Dismiss it as a free action',
   r.reach?.emanationFt&&'May also affect all allies in a '+r.reach.emanationFt+'-foot emanation around the target',
   ...(r.choices?.length?['Choose one',...r.choices.map((c:Data)=>'• '+(c.label??c.key)+': '+grantLines(c.grants).join('; '))]:[])];
 },
 'spell.attack-response':d=>[d.kind==='before-ranged-attack'?'Before ranged attack':'After piercing/slashing damage','Will save; '+d.rangeFt+' ft',...(d.kind==='before-ranged-attack'?['Off-Guard on success or worse; status penalty '+d.failurePenalty+'/'+d.criticalPenalty+'; critical failure repeats for same weapon']:['Persistent bleed; failure or worse: weakness '+d.weakness+' to piercing and slashing',d.ranks.map((r:{rank:number;formula:string})=>'R'+r.rank+' '+r.formula).join(', ')]),d.kind==='before-ranged-attack'?'Ranks '+d.ranks.map((r:{rank:number})=>r.rank).join(', '):''],
 'spell.reaction':(d,rank)=>{
  const r=atRank(d.ranks,rank);
  return ['Rank '+r.rank+' · '+(d.target==='self'?'yourself':(d.target==='ally'?'':'yourself or ')+'1 ally within '+d.rangeFt+' ft'),'When '+(d.strike?'a Strike':d.attackOrSpell?'an attack or spell':'an attack or effect')+' would deal '+(d.damageTypes?list(d.damageTypes,'or')+' ':'')+'damage to '+(d.target==='self'?'you':'the target'),
   d.teleport&&'Teleport'+(d.target==='self'?'':' the target')+' up to '+d.teleport.feet+' ft'+(d.teleport.closer?' closer to you':''),
   'Resistance '+(d.equalsLevel?'equal to your level':r.value)+(d.plusStrength?' + your Strength modifier':'')+' to '+(d.chooses?'one of '+list(d.resists,'or'):d.resists[0]==='all'?'all damage':list(d.resists))+(d.exceptMaterials?' (except '+list(d.exceptMaterials)+')':'')+(d.lasting?' until the target’s next turn starts':' against it')+(d.initialOnly?', but not to its persistent damage':'')];
 },
 'spell.aura':(d,rank)=>{
  const r=atRank(d.ranks,rank);
  return ['Rank '+r.rank+' · aura '+d.radiusFt+' ft · '+(d.sustained?'sustained up to ':'')+spanText(d.seconds),upper(d.affects)+' in it: '+grantLines(r.grants).join('; ')+(d.save?', unless they succeed at a '+upper(d.save)+' save':''),
   d.immunities?.length&&'No effect on creatures immune to '+list(d.immunities,'or')+' effects',
   d.growth&&'Grows by '+d.growth.expandFt+' ft '+(d.growth.frequency==='once-per-round'?'once per round when Sustained':'each time you Sustain it')+', up to '+d.growth.maximumRadiusFt+' ft',d.opposes&&'Counteracts and is counteracted by '+d.opposes];
 },
 'spell.battle-form':(d,rank)=>[d.sustained?'Sustained up to '+spanText(d.seconds)+(d.borrows?.some((b:Data)=>b.only)?'':'; you may change form each time you Sustain it'):'Lasts '+spanText(d.seconds),
  ...(d.borrows??[]).map((b:Data)=>(b.only?'Or the '+b.only:'Any')+' form of '+(findCompiledEntry(b.from)?.actions[0].source.name??'another spell')+(rank!==undefined&&rank>=b.rank?'':' (from rank '+b.rank+')')),...d.forms.flatMap((f:Data)=>{
  const r=atRank(f.ranks,rank),skills=Object.entries({...r.skills}).map(([k,v])=>upper(words(k))+' '+signed(v as number)+(r.fixedSkills?.includes(k)?' (fixed)':''));
  const defense=(xs:Data[]|undefined,name:string)=>xs?.length?name+' '+xs.map(x=>x.value+' '+words(x.type)+(x.exceptions?' (except '+list(x.exceptions)+')':'')).join(', '):'';
  return [f.name+' (rank '+r.rank+', '+r.size+'): '+[f.traits.join(', '),'AC '+r.ac+' + level',plural(r.temporaryHp,'temporary HP').replace('HPs','HP'),
   Object.entries(r.speeds).map(([k,v])=>(k==='land'?'Speed':upper(k))+' '+v+' ft').join(', '),Object.entries({...f.senses,...r.senses}).map(([k,v])=>words(k)+(v?' '+v+' ft':'')).join(', '),skills.join(', '),
   defense(r.resistances,'Resistance'),defense(r.weaknesses,'Weakness'),f.matched&&defense(f.matched.resistances,'Resistance')+' if your tradition is '+f.matched.tradition,f.hands?'can use its hands':'cannot use hands'].filter(Boolean).join(' · '),
   ...r.strikes.map((s:Data)=>'• '+s.name+' '+signed(s.attack)+' ('+words(s.category)+' '+s.group+', '+s.ability+'): '+s.dice+'d'+s.die+signed(s.bonus)+' '+s.type+(s.extra??[]).map((x:Data)=>' + '+x.formula+(x.category?' '+x.category:'')+' '+x.type+(x.critical?' on a critical hit':'')).join('')+
    ', '+(s.rangeFt?'range '+s.rangeFt+(s.rangeMaxFt?' (at most '+s.rangeMaxFt+')':''):'reach '+s.reachFt)+' ft'+(s.reachFt&&s.rangeFt?' (reach '+s.reachFt+' ft)':'')+(s.traits.length||s.material?', '+[...s.traits,...(s.material?[s.material]:[])].join(', '):'')),
   r.breath&&'• '+r.breath.name+' ('+plural(r.breath.actions,'action')+'): '+r.breath.feet+'-foot '+r.breath.shape+', '+r.breath.dice+' '+r.breath.type+', basic '+upper(r.breath.save)+', recharges after '+r.breath.recharge+' rounds ('+r.breath.traits.join(', ')+')'];
 })],
 'item.timed-effect':d=>[whom[d.target],'Lasts '+spanText(d.seconds),...grantLines(d.grants)],
 'item.restore':d=>[(d.target==='wearer'?'Heals you ':'Heals ')+d.formula+(d.eases.length?' and lowers your '+list(d.eases)+' by 1 each':'')],
 'item.timed-benefit':d=>[(d.target==='wearer'&&d.recipients.to==='self'?'Yourself':d.recipients.to==='ally'?'One ally within '+d.recipients.rangeFt+' ft':(d.recipients.self?'You and allies':'Allies')+' within '+d.recipients.areaFt+' ft'+(d.recipients.sense?' who can '+d.recipients.sense+' you':''))+' · '+(d.until?sharedEnds[d.until]:spanText(d.seconds)),...grantLines(d.grants),d.replaces&&'Using it again takes this from whoever had it'],
 'item.mutagen':d=>[whom[d.target],'Lasts '+spanText(d.seconds),'Benefit',...grantLines(d.grants).map(x=>'• '+x),'Drawback',...grantLines(d.drawbacks).map(x=>'• '+x)],
 'item.heal':d=>[d.formula+' '+(d.target==='void-healed-creature'?'Hit Points to a creature healed by void':'Hit Points'+(d.target==='adjacent-willing'?' to a willing adjacent creature':''))],
 'item.counteract':d=>[whom[d.target],'Counteracts at rank '+d.rank+' with '+signed(d.modifier)+': '+[...(d.conditions??[]),...(d.effectTraits??[]).map((t:string)=>t+' effects')].join(', ')],
 'item.treatment':d=>[whom[d.target],d.condition&&(d.reduce?'Lowers '+d.condition+' by '+d.reduce:'Eases '+d.condition)+(d.needsCondition?' (needs a creature that has it)':''),d.immediateSave&&'A new '+upper(d.immediateSave)+' save at once',
  d.itemBonus&&'+'+d.itemBonus+' item bonus to later saves for '+spanText(d.seconds),d.immunitySeconds&&'Then no more help from it for '+spanText(d.immunitySeconds)],
 'item.check-bonus':d=>[whom[d.target],amount(d.type,d.value)+' to '+list(d.checks.map((c:string)=>({attack:'attack rolls',perception:'Perception',save:'saves',skill:'skill checks'} as Record<string,string>)[c]??c))+(d.againstFear?' ('+signed(d.againstFear)+' against fear)':''),'Lasts '+spanText(d.seconds)],
 'weapon.damage-surge':d=>['The weapon deals '+d.formula+' extra '+d.type+' damage instead of its usual extra damage','Lasts until the end of your turn'],
 'item.feint':d=>['A successful Feint also leaves the target '+d.condition+' for '+plural(d.rounds,'round')],
 'item.light':d=>[(d.bright?d.bright+' ft of bright light and ':'')+d.dim+' ft of dim light for '+spanText(d.seconds),'Lit by '+({warmth:'body warmth',fire:'a flame',activate:'activating it',strike:'striking it'} as Record<string,string>)[d.ignition],
  d.fadeStep&&'Shrinks by '+d.fadeStep+' ft every '+spanText(d.fadeInterval)],
 'item.utility':d=>[d.target==='lock'?signed(d.statusBonus)+' status bonus to Pick the Lock':'Makes an item of up to '+d.maxBulk+' Bulk weightless',d.criticalFailure&&step('criticalFailure',d.criticalFailure),'Lasts '+spanText(d.seconds)],
 'item.coating':d=>[whom[d.target],d.propertyRune&&'Gives '+(d.edged?'an edged weapon':d.ownWeapon?'your own '+(d.melee?'melee ':'')+'weapon':'the weapon')+' the '+words(d.propertyRune)+' rune',d.onlyIncorporeal&&'The weapon cannot harm creatures that have a body',d.tier&&'+'+d.tier+' to hit and '+(d.tier+1)+' weapon dice on a weapon, or +'+d.tier+' AC and saves on armor',
  d.fastHealing&&'Fast healing '+d.fastHealing+' for '+plural(d.rounds,'round')+', starting the first time you take damage',d.escapeBonus&&'+'+d.escapeBonus+' item bonus to Escape and squeeze',d.skating&&'+'+d.skating+' ft status bonus to land Speed, doubled downhill and lost on difficult ground',
  d.healing&&'Heals '+d.healing+(d.recentFire?', plus up to '+d.recentFire+' of the fire damage it just took':''),d.ac&&'+'+d.ac+' circumstance bonus to AC',d.prevents&&'Prevents '+d.prevents+' damage from the first physical attack or Force Barrage',
  d.resistance&&'Resistance '+d.resistance+' to '+list([d.damageType].flat(),'and'),d.trait&&'Adds the '+d.trait+' trait',d.rank&&'Counteracts paralysis'+(d.petrified?' or petrification':'')+' at rank '+d.rank+' with '+signed(d.modifier),d.seconds>0&&'Lasts '+spanText(d.seconds)],
 'item.ammunition':d=>['Fits '+(d.fits[0]==='any'?'any ranged weapon':list(d.fits.map(words),'and')),...(d.damage??[]).map((x:Data)=>x.formula+' '+(x.category==='persistent'?'persistent ':'extra ')+x.damageType+' damage'),
  d.damageType&&'Deals '+d.damageType+' damage',d.splash&&d.splash.amount+' '+d.splash.type+' splash damage',d.noDamage&&'Deals no damage',d.nonlethal&&'Nonlethal',d.extraDice&&d.extraDice+' more weapon dice, deadly d'+d.deadly,d.attackAgainst&&'+'+d.attackAgainst.value+' to hit '+d.attackAgainst.trait+' creatures',d.runes&&'+'+d.runes.potency+' to hit and '+(d.runes.striking+1)+' weapon dice',
  d.against&&'Only against '+(d.against==='recorded-type'?'the creature type it was made for'+(d.types?' ('+d.types.map(words).join(', ')+')':''):'creatures healed by void'),d.pushFt&&'Pushes the target '+d.pushFt+' ft',
  d.area&&d.area.feet+'-foot '+d.area.shape+(d.area.excludesTarget?' around the target, sparing it':'')+': '+(d.area.damage?d.area.damage.formula+' '+d.area.damage.type+', basic ':'')+upper(d.area.save)+' DC '+d.area.dc+(d.area.push?' · Failure: pushed '+d.area.push.failure+' ft · Critical failure: pushed '+d.area.push.criticalFailure+' ft':'')+(d.area.darkvisionPenalty?' ('+signed(-d.area.darkvisionPenalty)+' with darkvision)':''),
  ...(d.area?Object.keys(degrees).map(k=>d.area[k]?.conditions&&upper(degrees[k])+': '+d.area[k].conditions.map(condition).join(', ')):[]),d.area?.difficult&&'Leaves difficult terrain'+(d.area.onMiss?', also on a miss':''),
  d.save&&(d.save.damage?d.save.damage.formula+' '+d.save.damage.type+', ':'')+upper(d.save.save)+' DC '+d.save.dc+(d.save.requires?' after '+words(d.save.requires):'')+(d.save.livingOnly?' (living creatures only)':'')+(d.save.runeDC?' (DC '+d.save.runeDC.dc+' from a '+d.save.runeDC.rune+' weapon)':''),
  ...(d.save?Object.keys(degrees).map(k=>{const s=d.save[k],said=s&&[share(s.times),...(s.conditions??[]).map(condition),s.held&&s.held.name+' '+s.held.value+' until it Escapes (DC '+(d.save.dc-(s.held.easier??0))+')',...(s.effects??[]).map(itemEffect)].filter(Boolean).join(', ');return said&&upper(degrees[k])+': '+said;}):[]),
  d.versus&&'Your attack roll also counts against its '+upper(d.versus.defense)+' DC',...(d.versus?Object.keys(degrees).map(k=>d.versus[k]&&upper(degrees[k])+': '+d.versus[k].conditions.map(condition).join(', ')):[]),
  ...(d.effects??[]).map((e:Data)=>upper(itemEffect(e))+(e.requires?', after it takes '+e.requires:'')),d.sparks&&'If invisible, only '+d.sparks.reveals+' for '+spanText(d.sparks.rounds*6),
d.hold&&'The target is held'+(d.hold.rounds?' for '+d.hold.rounds+' rounds':'')+': −'+d.hold.speedPenaltyFt+' ft Speed'+(d.hold.persistent?' and '+d.hold.persistent.formula+' persistent '+d.hold.persistent.type+' damage':'')+', '+(d.hold.persistent?'and also ':'or ')+d.hold.critical+(d.hold.criticalRounds?' for '+spanText(d.hold.criticalRounds*6):'')+' on a critical hit, until it Escapes (DC '+d.hold.escapeDC+')'],
 'item.rune':d=>[d.skillBonus&&'+'+d.skillBonus.value+' item bonus to '+upper(d.skillBonus.skill)+(d.skillBonus.actions?.length?', also to '+list(d.skillBonus.actions.map(words),'and'):''),
  d.damageFormula&&d.damageFormula+' extra '+(d.damageType?d.damageType+' ':'')+'damage'+(d.targetChoices?' to the creature type chosen for it: '+d.targetChoices.map((t:string[])=>t.join(' and ')).join(', '):''),
  d.sanctification&&'Makes your Strikes '+d.sanctification,...(d.traitDamage??[]).map((t:Data)=>t.formula+' extra '+t.type+' damage to '+list(t.traits,'or')+' creatures'+(t.instead?' instead':'')),
  d.persistent&&(d.persistent.critOnly?'On a critical hit, '+(d.persistent.critFormula??d.persistent.formula):d.persistent.formula)+' persistent '+d.persistent.type+' damage'+(d.persistent.onlyTraits?' to '+list(d.persistent.onlyTraits)+' creatures':'')+(!d.persistent.critOnly&&d.persistent.critFormula?' ('+d.persistent.critFormula+' on a critical hit)':''),
  d.critWhilePersistent&&'On a critical hit, '+list(d.critWhilePersistent)+' while that damage lasts',d.critCondition&&'On a critical hit: '+condition(d.critCondition),
  d.critSave&&'On a critical hit, '+upper(d.critSave.save)+' DC '+d.critSave.dc+' or '+condition(d.critSave.failureCondition),d.shockArc&&'On a critical hit, the electricity arcs to 2 creatures within 10 ft of the target',
  d.corrosiveShield&&'On a critical hit, '+d.corrosiveShield+'d6 acid damage to the target’s armor or shield',d.ignoresResistance&&'Ignores '+list(d.ignoresResistance)+' resistance on a critical hit',d.criticalOn19&&'A natural 19 that hits is a critical hit',
  d.ghostTouch&&'Harms incorporeal creatures in full',d.returning&&'Returns to your hand after you throw it',d.merciful&&'Can deal nonlethal damage without a penalty',d.quickened&&'Quickened once a day for one more Strike',
  d.energyResistance&&'Resistance '+d.energyResistance.value+' to '+list(d.energyResistance.choices,'or')+', chosen when made',
  d.persistentRecovery&&'Easier to end persistent '+list(d.persistentRecovery.types)+' damage: DC '+d.persistentRecovery.ordinary+' (DC '+d.persistentRecovery.assisted+' with help'+(d.persistentRecovery.autoAssisted?', which it always counts as':'')+')'],
 'affliction.expose':d=>[whom[d.target],upper(d.kind)+' · '+upper(d.save)+' DC '+d.dc+(d.onsetSeconds?' · begins after '+spanText(d.onsetSeconds):'')+(d.maximumSeconds?' · lasts up to '+spanText(d.maximumSeconds):''),...stageLines(d),
  d.virulent&&'Virulent: it takes two saves in a row to improve by one stage',d.repeatExposure==='ignored'&&'More exposure while it lasts does nothing'],
 'strike.bomb':d=>[(d.formula?d.formula+' '+d.damageType+' damage':'No damage of its own')+(d.material?' ('+words(d.material)+')':'')+(d.rangeFt?', thrown '+d.rangeFt+' ft':'')+(d.attackBonus?', +'+d.attackBonus+' item bonus to hit':''),d.splash+' '+d.damageType+' splash damage',
  d.persistent&&d.persistent.formula+' persistent '+d.persistent.type+' damage'+(d.persistent.speedPenaltyFt?', '+signed(d.persistent.speedPenaltyFt)+' ft Speed while it lasts':'')+(d.persistent.recoveryInteract?'; an Interact action helps end it':''),
  d.harmsOnly&&'Harms only creatures that '+(d.harmsOnly==='vitality'?'vitality damages':(d.harmsOnly)+' damage affects'),d.rider&&(d.rider.on==='hit'?'On a hit: ':'When it deals damage: ')+(d.rider.name==='Speed penalty'?'−'+d.rider.value+' ft Speed '+sharedEnds[d.rider.until]:condition(d.rider))+(d.rider.critical?' ('+d.rider.critical+' on a critical hit)':''),
  d.save&&upper(d.save.save)+' DC '+d.save.dc+' within '+d.save.radiusFt+' ft'+(d.save.splashedImprove?'; those only splashed improve one degree':''),...(d.save?bombOutcomes(d.save.outcomes):[])],
 'snare.set':d=>[d.scattered?'Scattered in an empty square next to you (Interact)':d.mine?'Placed and primed in your own or an adjacent square, in plain sight':undefined,
  'Goes off when a '+(d.needs?'creature with the '+d.needs+' trait':(d.largest?words(d.largest)+' or smaller ':'')+'creature')+' '+(d.trigger!=='enter'?'moves next to it':d.wide?'enters its 10-foot square':'enters its square'),
  d.choices&&'Made with '+list(d.choices.map((c:Data)=>c.name+' ('+c.damageType+')'),'or'),d.bombs&&'Deals '+d.bombs+' times the direct hit of the moderate bombs it is made from',
  d.aim&&(d.aim==='direction'?'You choose which way it points':d.aim==='corner'?'You choose which 10-foot square it forms':'You choose its own or an adjacent square'),
  ...(d.outcomes?saveLines({...d,damage:d.damage??[],save:d.save??d.skill,target:undefined,leaves:undefined}):[]),d.radiusFt&&'Everyone within '+d.radiusFt+' ft',d.area&&'Everyone in a '+d.area.feet+'-foot '+d.area.shape+' back the way it came',
  ...(d.holds?Object.keys(degrees).map(k=>d.holds[k]&&upper(degrees[k])+': '+d.holds[k].map((h:Data)=>(h.name??(h.attack?signed(h.attack)+' '+h.penalty+' penalty to attack rolls':signed(h.speedFt)+' ft '+h.penalty+' penalty to Speed'))+(h.rounds?' for '+spanText(h.rounds*6)+', or':'')+' until it Escapes (DC '+h.dc+')').join('; ')):[]),
  ...(d.leaves?Object.keys(degrees).map(k=>{const l=d.leaves[k];return l&&upper(degrees[k])+': '+[l.pushFt&&'pushed '+l.pushFt+' ft the way it points',l.slowsUntilHealed&&'−'+l.slowsUntilHealed+' ft Speed until it regains Hit Points',l.saves&&signed(l.saves.value)+' '+l.saves.type+' penalty to saves against '+l.saves.trait+' for '+spanText(l.saves.rounds*6),
   l.powder&&'if invisible, only '+l.powder,l.bombEffects&&'every other effect of the bomb',l.whilePersistent&&l.whilePersistent.name+' '+l.whilePersistent.value+' while that persistent damage lasts'].filter(Boolean).join(', ');}):[]),
  d.bleeds&&'Then '+d.bleeds.formula+' persistent '+d.bleeds.type+' damage, '+signed(d.bleeds.speedPenaltyFt)+' ft Speed while it lasts'+(d.bleeds.recoveryInteract?'; an Interact action helps end it':''),
  d.ground&&(d.ground.difficult?'The ground becomes difficult terrain':d.ground.darkness?'Its square goes dark and the squares around it dim':'')+' for '+(/d/.test(d.ground.rounds)?d.ground.rounds+' rounds':spanText(d.ground.rounds*6)),
  d.again&&'Keeps working for '+spanText(d.again.seconds)+' against anyone who '+list(d.again.on.map((m:string)=>m==='enter'?'enters':'ends their turn there'),'or'),d.scatters&&'Scatters '+d.scatters,
  d.alert&&({noise:'Makes a loud noise',flare:'Sends up a flare',mark:'Leaves a mark for its maker'} as Data)[d.alert]],
 'strike.maneuver':d=>['After '+(d.after==='strike-listing-this'?'a Strike that lists this hits':words(d.after))+', '+upper(d.check)+' the '+(d.target==='struck-creature'?'creature it hit':words(d.target))+(d.distanceFt?', '+d.distanceFt+' ft':''),d.attackPenalty==='separate'&&'Without using or raising the multiple attack penalty',
  d.extendsHold&&'Holds '+sharedEnds[d.extendsHold]],
 'strike.after-cast':d=>['A Strike made right after casting a spell deals '+d.formula+' more '+d.type+' damage, once per turn'],
 'strike.series':d=>[d.oncePerTurn&&(d.cost===1?'One action':'Two actions')+', once per turn'+(d.grounded?', on the ground':''),(d.count==='each'?'One Strike each with ':'Up to '+d.weapons.length+' Strikes: ')+list(d.weapons),d.count!=='each'&&d.min>1&&'At least '+d.min+' Strikes',d.penalty<0&&signed(d.penalty)+' to each attack',
  d.timing==='deferred'?'The multiple attack penalty rises only after all of them':'The multiple attack penalty rises after each'],
 'strike.after-holy-cast':d=>['After it casts a holy spell, its Strikes deal '+d.formula+' more '+d.type+' damage and gain the '+list(d.traits)+' traits until the end of its next turn'],
 'strike.critical-recoil':d=>[d.always?'Each time an adjacent attacker deals '+list(d.trigger,'or')+' damage to it':'After a critical hit from a melee weapon without reach, or an unarmed attack, that deals '+list(d.trigger,'or')+' damage','The attacker: basic '+upper(d.save)+' DC '+d.dc+' against '+d.formula+' '+d.type+' damage',d.persistent&&'Critical failure: also '+d.persistent.formula+' persistent '+d.persistent.type+' damage'],
 'creature.weakness-answer':d=>['Damage from its '+d.weakness+' weakness makes it bleed ('+d.bleed+' persistent) and leaves it dazzled while it bleeds','It also recharges '+d.ability],
 'creature.interpose':d=>['An ally in its reach that is hit gets +'+d.ac+' circumstance AC against that attack'+(d.greaterAc>d.ac?', or +'+d.greaterAc+' when it already stood in the way':'')],
 'creature.critical-vulnerability':d=>['A critical hit makes it '+d.condition+' '+d.value+' until repaired, stacking up to '+d.condition+' '+d.max],
 'creature.contact-save':d=>['A '+(d.livingOnly?'living ':'')+'creature making or taking an unarmed melee hit attempts '+upper(d.save)+' DC '+d.dc+' or becomes '+d.condition+' '+d.value],
 'creature.ally-check-bonus':d=>['Grants an ally who can see and hear it '+amount(d.type,d.bonus)+' to the triggering attack roll'],
 'creature.move-trip':d=>['When a '+d.size+' creature leaves a square in its reach, rolls '+upper(d.skill)+' vs '+upper(d.defense)+' DC to knock it '+d.condition],
 'strike.followup-bleed':d=>['After a successful '+d.weapon+' Strike: target takes '+d.formula+' persistent bleed damage'+(d.trait&&d.traitFormula?' ('+d.traitFormula+' if '+d.trait+')':'')],
 'creature.rubble-stride':()=>['Ignores difficult terrain caused by rocks or rubble'],
 'strike.guild-duty':d=>['On its guild’s business: +'+d.attack+' circumstance bonus to weapon attacks, and '+d.formula+' more damage'],
 'creature.rally':d=>['It and '+(d.members==='guild'?'allies of its guild':words(d.members)+' allies')+' within '+d.rangeFt+' feet: +'+d.value+' status bonus to attack and damage until the start of its next turn'],
 'strike.long':d=>['A '+d.weapon+' Strike with a reach of '+d.reachFt+' feet','Through '+(/^[aeiou]/.test(d.through.trait)?'an ':'a ')+d.through.trait+' ally: '+d.through.formula+' more '+d.through.type+' damage'],
 'creature.split':d=>['With '+d.minHp+' Hit Points or more, '+list(d.types,'or')+' damage splits it in two, each with half its Hit Points'],
 'strike.attached-young':d=>[d.weapon.name+' Strike '+signed(d.weapon.attackBonus)+', range increment '+d.weapon.rangeIncrementFt+' ft: '+d.bleed+' persistent bleed damage','A hit leaves a larva attached: Drained '+d.drained+', and the bleeding cannot end until the target Escapes (DC '+d.escapeDC+') or takes damage from an area'],
 'creature.rush':d=>['Strides up to double its Speed in a straight line without triggering reactions','Then '+upper(d.save)+' DC '+d.dc+' for each creature it was adjacent to on the way',...outcomes(d.outcomes,[]),'Recharge: 1d'+d.recharge+' rounds',d.traits.length&&'Traits: '+list(d.traits)],
 'creature.cloud':d=>{const r=d.ranks[0];return [(d.smoke?'Smoke':'A cloud')+' beside it for '+spanText(d.rounds*6)+', as an effect of rank '+r.rank,...leaves(d),'Saves when a creature '+list([...d.on.map((o:string)=>o==='enter'?'enters':o+'s a turn there'),...(d.initial?['is there when it is made']:[])],'or'),...saveLines({save:d.save,dc:d.dc,target:{...d.target,sizeFt:r.sizeFt},damage:r.damage,outcomes:r.outcomes}),d.basic&&'Basic save',d.traits.length&&'Traits: '+list(d.traits)];},
 'creature.smoke-vision':()=>['Smoke conceals nobody from it'],
 'creature.smoke-susceptibility':d=>['Starting its turn in heavy smoke makes it '+d.condition+' '+d.value+' for '+spanText(d.rounds*6)],
 'creature.water-aversion':d=>['Takes '+d.formula+' '+d.type+' damage more whenever a water effect damages it'],
 'creature.spell-answer':d=>['When a spell targets it or its area takes it in, before the spell does anything','Arcane: '+d.arcane.formula+' '+d.arcane.type+' damage to the caster, basic '+upper(d.arcane.save)+' DC '+d.arcane.dc,'Divine: +'+d.divine+' status bonus to skill checks','Occult: '+d.occult+' until it does something hostile','Primal: '+d.primal+' temporary HP','Lasts '+spanText(d.rounds*6)+', or until it uses this again'],
 'strike.landing':d=>[d.mode==='leap'?'Only while burrowed: Burrows, then leaps out of the ground up to '+d.leapFt+' ft away':'Casts its Translocate; beside a creature under a spell, or one that cast a spell since its last turn, this does not use the spell up','Then one '+d.weapon+' Strike'+(d.any?', its strongest':'')+(d.critical?'; a critical hit leaves the target '+d.critical:''),d.cost&&d.cost+' actions',d.traits&&'Traits: '+list(d.traits)],
 'creature.adhesive':d=>['A held weapon that hits it sticks fast','Pulling it free: one action, Athletics DC '+d.dc],
 'creature.dust-form':d=>['Becomes a cloud of dust, or itself again','As dust: fly Speed '+d.flyFt+' ft; it can cast spells and cannot Strike',d.traits.length&&'Traits: '+list(d.traits)],
 'creature.trail':d=>['Strides and leaves a trail in every square it exits, for '+spanText(d.rounds*6),d.formula+' '+d.damageType+' damage to a creature on the ground that enters such a square or starts its turn in one',d.traits.length&&'Traits: '+list(d.traits)],
 'creature.guard':d=>['+'+d.ac+' circumstance bonus to AC'+(d.reflex?' and Reflex saves':'')+' until the start of its next turn',d.acAgainstRanged&&'+'+d.acAgainstRanged+' to AC against physical ranged attacks'],
 'strike.resolve':d=>['Make a '+(d.weapon?d.weapon+' ':'')+'Strike'+(d.noDamage?' that deals no damage':'')+(d.everySeconds?', once every '+d.everySeconds/60+' minutes':'')+(d.oncePerTurn?', once per turn':'')+(d.extraReachFt?' with '+d.extraReachFt+' ft more reach':''),d.attacks&&'Counts as '+d.attacks+' attacks',d.requires&&'Requires '+list(d.requires.map((r:string)=>words(r))),d.attackBonus&&amount(d.attackBonus.type,d.attackBonus.value)+' to the attack roll',d.ignores&&'Ignores '+list(d.ignores.map((r:string)=>words(r)))],
 'check.skill-action':d=>[upper(d.action)+(d.targetTrait?' a creature with the '+d.targetTrait+' trait':''),d.rangeFt&&'Reaches '+d.rangeFt+' ft',d.withoutHand&&'Needs no free hand',d.against&&'Rolls against '+upper(d.against)+' DC',d.skill&&'Uses '+upper(d.skill)+' when that is higher'+(d.loses?'; it then loses the '+list(d.loses)+' traits':'')],
 'damage.bonus':d=>['Up to '+amount(d.type,d.max)+' to damage: 1 for each of the '+words(d.per)],
 'immunity.temporary':()=>['The target is then temporarily immune to this'],
 'damage.dice':d=>[list(d.brackets.map((b:Data)=>b.value+'d'+d.sides+(b.start>1?' from level '+b.start:'')))+' more '+d.type+' damage'],
 'thralls.spend':d=>['You can destroy thralls within '+d.rangeFt+' ft of you or the target, '+list(d.brackets.map((b:Data)=>(b.start>1?'up to ':'')+b.value+(b.start>1?' from level '+b.start:'')))+': each deals 1d'+d.sides+' more '+d.type+' damage'+(d.heals?', and you regain Hit Points equal to the '+d.type+' damage dealt':'')],
 'save.condition':d=>[(d.ifDamaged?'If the Strike deals damage, the':'The')+' target attempts a '+words(d.save)+' save against your '+words(d.against)+': '+d.name+' '+d.failure+' on a failure, '+d.criticalFailure+' on a critical failure'],
 'damage.weapon-dice':d=>[list(d.brackets.map((b:Data)=>plural(b.value,'more weapon damage die').replace(/dies$/,'dice')+(b.start>1?' from level '+b.start:'')))],
 'condition.apply':d=>[condition(d)+(d.nextAttackBonus?': the next other creature to attack it gets '+amount('circumstance',d.nextAttackBonus):'')+(d.heldBy?', held by your '+words(d.heldBy):'')+(d.within?' or until it leaves '+words(d.within):'')+(d.ifDamaged?', if the Strike deals damage':'')+(d.onLegs?', if it moves on legs':'')],
 'target.move':d=>[upper(d.how)+' the target if it is your size or smaller'],
 'penalty.uncounted':()=>['Does not count toward your multiple attack penalty'],
 'knowledge.recall':d=>['You can Recall Knowledge about the target for free'+(d.bonus?', with '+amount('circumstance',d.bonus):'')],
 'strike.held':d=>['One '+d.weapon+' Strike at a creature it has '+list(d.holds)+', '+amount('circumstance',d.bonus)+' to the attack roll','A hit also knocks the creature prone','A miss releases it'],
 'strike.focused':d=>['One '+d.weapon+' Strike with all '+d.limbs+' of its limbs: '+d.formula+' more '+(d.type?d.type+' ':'')+'damage on a hit, and the Strike’s own damage on a failure','Counts as '+d.limbs+' attacks'],
 'strike.hit-retaliation':d=>['When a Strike hits it, it makes a '+d.weapon+' Strike back',d.grabs&&'A hit leaves the attacker Grabbed'],
 'strike.stride-strike':d=>[(d.cost||d.oncePerTurn)&&[d.cost&&plural(d.cost,'action'),d.oncePerTurn&&'once per turn'].filter(Boolean).join(', '),'Strides, then makes '+(d.any?'any melee':'a '+d.weapon)+' Strike'+(d.damageBonus?' with '+signed(d.damageBonus)+' damage':''),d.pushFt&&'A hit pushes the target '+d.pushFt+' ft'],
 'strike.critical-recharge':d=>['A critical hit recharges '+d.ability,d.slots&&'or gives back '+(d.slots.count===1?'one':d.slots.count)+' rank '+d.slots.rank+' '+d.slots.tradition+' spell slot (DC '+d.slots.dc+', attack '+signed(d.slots.attack)+'): '+d.slots.spells.map((x:Data)=>x.name).join(', ')],
 'strike.extra-damage':d=>[(d.formula??d.perWeaponDie+' per weapon die ('+d.perWeaponDieOnCritical+' on a critical hit)')+' '+(d.category==='ordinary'?'extra':d.category)+' '+(d.damageType?d.damageType+' ':'')+'damage',d.trait&&'The Strike is '+d.trait,d.requires&&'Needs '+words(d.requires)],
 'strike.critical-specialization':()=>['Applies the weapon’s critical specialization effect'],
 'weapon.material':d=>['The weapon counts as '+list(d.options.map(words),'or')+' for '+spanText(d.seconds),d.maxWeaponLevel&&'Weapons up to level '+d.maxWeaponLevel],
 'weapon.fundamental-runes':d=>['The weapon gets +'+d.potency+' to hit and '+(d.striking+1)+' weapon dice '+sharedEnds[d.until]],
 'weapon.damage-bonus':d=>['+'+d.value+' '+d.bonus+' bonus to damage against the '+words(d.against)+' for '+spanText(d.seconds)],
 'weapon.property-rune':d=>['The weapon gets the '+words(d.rune)+' rune against the '+words(d.against)+' ('+d.trait+') for '+spanText(d.seconds)],
 'weapon.traits':d=>['The weapon gains '+list(d.traits)+' for '+spanText(d.seconds)],
 'self.weakness':d=>['You take weakness '+d.value+' to '+d.type+' '+sharedEnds[d.until]],
 'talisman.movement':d=>[upper(d.mode)+' Speed equal to '+(d.landSpeedShare===1?'your':'half your')+' land Speed for '+spanText(d.seconds)+(d.target==='wearer'?'':' ('+words(d.target)+')'),d.trained&&'Needs training in '+upper(d.trained)],
 'movement.fly':d=>['Fly '+d.speedFt+' ft in this movement, ending on '+words(d.endsOn)+(d.scope==='this-movement'?'':' ('+words(d.scope)+')')],
 'reaction.melee-strike':d=>['Make a melee Strike'+(d.weapon?' with '+d.weapon:'')+' against the '+words(d.target)+(d.multipleAttackPenalty==='ignored'?', without the multiple attack penalty':'')],
 'action.disrupt':d=>['Disrupts the action'+(d.triggerTrait?' if it has the '+d.triggerTrait+' trait':'')],
 'reaction.shield-block':d=>['Your shield prevents damage up to its '+d.prevents+(d.remainder==='defender-and-shield'?'; you and the shield both take the rest':'')],
 'reaction.raise-shield':d=>['Raise your shield, counting '+(d.appliesTo==='triggering-check'?'against this attack':words(d.appliesTo))],
 'reaction.check-modifier':d=>[amount(d.type,d.value)+' to '+(d.selector==='ac'?'AC':words(d.selector))+(d.scope==='triggering-check'?' against the triggering attack':' ('+words(d.scope)+')'),d.stepAfter&&'Steps after the attack resolves'],
 'reaction.survive':d=>[d.hitPoints?'You stay at '+plural(d.hitPoints,'Hit Point')+' instead of falling':'You stay up and regain '+d.healing+' Hit Points',d.enfeebled&&'Enfeebled '+d.enfeebled,d.wounded&&'Wounded '+d.wounded],
};

const options:Record<string,string>={
 'event:actor:in-reach':'in your reach','event:actor:noticed':'you are aware of','event:actor:visible':'you can see','event:actor:enemy':'',
 'event:attack:ranged':'ranged','event:attack:melee-strike':'melee','event:attack:weapon':'weapon','self:shield-raised':'your shield is raised','self:shield-wielded':'you hold a shield',
 'self:unencumbered':'you are not encumbered','event:target:on-guard':'you are not off-guard','event:target:off-guard':'the target is off-guard','event:target:trait:incorporeal':'the target is incorporeal',
 'event:damage:reduces-to-0':'you would drop to 0 Hit Points','event:damage:not-instant-death':'it would not kill you outright',
};
/** When a triggered activity happens, from its compiled predicate. */
export function triggerText(event:string,predicate:unknown):string{
 const all=((predicate as Data)?.all??[]) as Data[],has=new Set<string>(all.map(p=>p.option).filter(Boolean)),trait=all.find(p=>p.trait)?.trait.id as string|undefined;
 const you=has.has('event:actor:self'),who=you?'you':['a',has.has('event:actor:hunted-prey')?'hunted':'',has.has('event:actor:enemy')?'hostile':'','creature'].filter(Boolean).join(' ')+['in-reach','noticed','visible'].filter(k=>has.has('event:actor:'+k)).map(k=>' '+options['event:actor:'+k]).join('');
 const s=you?'':'s',kind=['ranged','weapon','melee-strike'].filter(k=>has.has('event:attack:'+k)).map(k=>options['event:attack:'+k]).join(' '),at=has.has('event:target:self')?' you':you?'':' someone';
 const weapon=has.has('event:attack:affixed-weapon')?' with this weapon':has.has('event:attack:lists-ability')?' with a Strike that lists this':'';
 const conditions=[...has].filter(o=>/^self:|^event:(target:(on|off)|target:trait|damage:(reduces|not))/.test(o)).map(o=>options[o]).filter(Boolean);
 let text:string;
 if(event==='damage.before')text=has.has('event:damage:physical-attack')?'you would take physical damage from an attack':'';
 else if(event==='movement.leave')text=who+' leaves a square'+(has.has('event:movement:voluntary')?' by moving':'');
 else if(event==='action.completed')text=who+' finishes a move action without leaving its square';
 else if(event==='action.started')text=who+' uses '+(trait?'a '+trait+' action':'an action');
 else if(event==='check.degree')text=who+(has.has('event:degree:critical-success')?' critically hit'+s:' hit'+s)+at+(kind?' with a '+kind+' attack':'')+weapon;
 else text=who+(has.has('event:action:feint')?' Feint':' make'+s+(kind?' a '+kind+' attack':' an attack')+(has.has('event:target:self')?' against you':''))+weapon;
 return 'When '+[text,...conditions].filter(Boolean).join(', and ');
}
function costText(entry:CompiledEntry,action:ActionDefinition):string{
 return action.costs.map(c=>{
  if(c.resource==='actions')return plural(Number(c.amount),'action');
  if(c.resource==='reaction')return 'Reaction';
  const pool=entry.resources.find(r=>r.id===c.resource),r=pool?.recovery;
  if(!pool||!r)return '';
  return r.kind==='never'?'Used up':(pool.max===1?'Once':pool.max+' times')+' per '+(r.kind==='seconds'?spanText(r.seconds).replace(/^1 /,''):r.kind==='daily-preparations'?'day':words(r.kind));
 }).filter(Boolean).join(' · ');
}
export interface ActivityCard {title:string;cost:string;lines:string[]}
/** Everything one compiled source does, one card per activity. */
export function describeEntry(entry:CompiledEntry,rank?:number):ActivityCard[]{
 return entry.actions.map(a=>{
  const when=[...new Set(entry.triggers.filter(t=>t.actionId===a.id).map(t=>triggerText(t.event,t.predicate)))];
  const effects=a.effects.flatMap(e=>{
   const lines=(effectText[e.type]?.(e.data,rank)??[upper(words(e.type.replace('.',' ')))]).filter((x):x is string=>!!x),only=(e as Data).when?.outcomes as string[]|undefined;
   return only?lines.map(l=>'On a '+list(only.map(o=>degrees[o]),'or')+': '+l):lines;
  });
  return {title:a.source.name,cost:costText(entry,a),lines:[...when,...effects]};
 });
}
export const describeSource=(sourceId:string|undefined,rank?:number):ActivityCard[]=>{const entry=findCompiledEntry(sourceId);return entry?describeEntry(entry,rank):[];};
/** What a creature's own ability does in play, by the name its stat block prints. */
export function describeCreatureAbility(root:string|undefined,name:string):string[]{
 const entries=root===undefined?[]:(embeddedEntries.get(root)??[]).filter(e=>e.actions[0]?.source.name===name);
 return [...new Set(entries.flatMap(e=>describeEntry(e)).flatMap(c=>[c.cost,...c.lines]).filter(Boolean))];
}
/** The same cards as sections of an inspect sheet. */
export const cardSections=(cards:readonly ActivityCard[])=>cards.map(c=>({
 heading:cards.length>1?c.title+(c.cost?' · '+c.cost:''):'What it does',body:c.lines.join('\n'),
}));
