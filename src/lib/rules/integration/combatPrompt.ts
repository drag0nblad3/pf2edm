import {attackResponseLabel} from './attackResponseSpells';
import {championChoiceVariant} from './championStrikeReaction';
import {squareGroup,type MapChoiceSquare} from './boardMapChoice';
import type { Combatant } from '../../../types/pf2e';
import {talismanActivationLabel} from './talismanStock';
import type { RuleSnapshot } from '../core/transactions';
import type { ReactionDecision, StateChange } from '../core/contracts';
import {reactionSpellLabel,reactionSpellSquare} from './reactionSpells';
import {publishedReactionLabel} from './publishedReactions';
import {WOUNDED_RAGE,woundedRageLabel} from './rage';
import {INSTANT_BACKUP} from '../combat/loadedShot';
import {FAKE_OUT} from './attackAid';
import {CROP_PROTECTION} from './bellflowerCrop';
import {featStepName} from './publishedScuttle';
import {SAVE_REROLLS,saveAnswer,savePreparation} from './nativeSaveResponses';
const labels:Record<string,string>={
 'feats:F3FJal7SffTQlmFm':'Spell Retaliation (free action) — recharge Spellstrike',
 'actions:KyKXp599tK9BgodC':'Dutiful Retaliation',
 'actions:iwB73FV58uphEdtt':'Surprising Anatomy',
 'reaction:approach-strike:moray':'Ambush — Swim and jaws Strike',
 'reaction:avenging-bite':'Retaliate — Strike the attacker',
 'actions:9KkkDjNz5HMtutwA':'Inevitable Return — create a thrall in the fallen enemy’s space',
 'reaction:intercept-attack':'Intercept Attack — take damage for ally',
 'feats:l3YdGb3S9f4dVdUz':'Defensive Swap — trade places with',
 'reaction:defend-mount':'Defend Mount — take the attack instead',
 'reaction:reactive-strike':'Reactive Strike',
 'feats:46mkvetP7cdi7LO0':'Not So Fast! (Strike; slows or disrupts the move)',
 'reaction:stand-still':'Stand Still (Strike; a critical hit disrupts the move)',
 'reaction:disrupt-prey':'Disrupt Prey (Strike; a critical hit disrupts the action)',
 'reaction:implements-interruption':"Implement's Interruption (Strike; a critical hit disrupts the action)",
 'reaction:ring-bell':'Ring Bell',
 'reaction:counter-element':'Counter Element',
 'reaction:divine-rebuttal':'Divine Rebuttal (Strike; a hit gives your allies +2 to this save, a critical hit +3)',
 'reaction:champions-reaction':"Champion's Reaction",
 'reaction:nimble-dodge':'Nimble Dodge',
 'reaction:exploit-blunder':'Exploit Blunder (Step)',
 'feats:dC14a0DZqDBA9B8g':'Instant Backup — drop it and draw',
 'feats:yHiH50dPLyvemeL5':'Crop Protection — Strike the attacker with',
 'feats:X6nwiA2uJ2UQIOKB':'Drive Back — Shove the attacker with your shield (-1 to this attack)',
 'feats:Stydu9VtrhQZFZxt':'Fake Out — Aid this attack with',
 'reaction:no-escape':'No Escape (Stride)',
 'reaction:reactive-pursuit':'Reactive Pursuit (Stride)',
 'reaction:relentless-stalker':'Relentless Stalker (Stride)',
 'reaction:flashy-dodge':'Flashy Dodge (+2 AC)',
 'reaction:deflect-projectile':'Deflect Projectile (+4 AC)',
 'reaction:guardians-deflection':"Guardian's Deflection (+2 AC for your ally)",
 'reaction:interpose':'Stand in the way (cover for an ally)',
 'reaction:scars-of-steel':'Scars of Steel (resist the critical hit, once per day)',
 'reaction:farabellus-flip':'Farabellus Flip (+2 AC vs melee Strike)',
 'reaction:hit-the-dirt':'Hit the Dirt! (+2 AC vs ranged Strike)',
 'reaction:deflecting-wave':'Deflecting Wave (resist bludgeoning/slashing/acid/fire)',
 'feats:3EtlXNK4vc44R3Gm':'Reactive Dismissal (your eidolon takes less damage and unmanifests)',
 'reaction:void-siphon':'Void Siphon (resist void damage)',
 'reaction:emergency-targe':'Emergency Targe (Raise a Shield)',
 'reaction:put-off-save':'Double Take — ignore the effect until your next turn starts, then critically fail',
 'reaction:charmed-life':'Charmed Life (+2 save)',
 'reaction:divine-aegis':'Divine Aegis (+1 save vs nondivine magic)',
 'reaction:prepared-counteract':'Counter Escape — expend prepared slot',
 'reaction:counter-thought':'Counter Thought (expend a slot to counteract the mental spell)',
 'reaction:counterspell':'Counterspell (expend a slot of the same spell to counteract)',
 'reaction:sweeping-fan-block':'Sweeping Fan Block (+2 circumstance AC)',
 'reaction:shield-block':'Shield Block',
 'reaction:magic-shield-block':'Shield spell — Block',
 'reaction:magic-shield-block:2':'Shield spell — Block, breaking two layers',
 'reaction:magic-shield-block:3':'Shield spell — Block, breaking three layers',
 'reaction:lifelink':'Lifelink (take all damage)',
 'reaction:phase-familiar':'Phase Familiar',
 'reaction:unexpected-shift':'Unexpected Shift — DC 16 flat check to resist this damage',
 'reaction:resilient-chassis':'Resilient Chassis — temporary HP (once per day)',
 'spells:rQYob0QMJ0I1U2sU':"Protector's Sacrifice — spend 1 Focus Point and reaction",
 'feats:B7VfoCspflTNfmde':'Noble Bloom — they stay at 1 Hit Point, and you are both wounded (once per day)',
 'feats:tP8pws78OOmobWjB':'Willing Death — take 1 + your level of this damage yourself (once per day)',
 'feats:30e9SdbmI3t5OJQE':'Deliberate Death — Strike the attacker before you fall (once per day)',
 'actions:vhO1f7oTD2s3Ncg9':'Intercept Attack — take physical damage instead',
 'reaction:orc-ferocity':'Ferocity (stay at 1 HP, once per day)',
 'reaction:reactive-shield':'Reactive Shield',
 'reaction:missile-deflection':'Bracers of Missile Deflection — +2 circumstance AC (once per day)',
 'fortune:cancel-misfortune':'Cancel misfortune — use spell effect',
 'fortune:hero-point':'Spend Hero Point — reroll',
 'fortune:bit-of-luck':'Bit of Luck — roll twice, keep higher',
 'spells:GQopUYTuhmtb7WMG':'Perfect Strike — spend 1 Focus Point and reaction to reroll',
 'reaction:save-aid':'Aid (reaction) — help your ally with this save',
 'reaction:amped-guidance':'Guidance (Amp) (reaction, 1 Focus Point) — turns this failure',
 'reaction:recognize-spell':'Recognize Spell — secret check',
 'reaction:stalwart-song':'Stalwart Song',
 'reaction:youre-next':"You're Next — Demoralize",
 'reaction:disengaging-twist':'Disengaging Twist — Escape with Athletics at +2',
 'reaction:blade-brake':'Blade Brake — anchor your weapon (20+ ft becomes 5 ft, less becomes none)',
 'reaction:rapid-response':'Rapid Response — Stride toward your ally (+10 ft)',
 'reaction:clever-gambit':'Clever Gambit',
 'reaction:emotional-push':'Emotional Push — target is off-guard to your next attack',
 'reaction:divine-grace':'Divine Grace (+2 circumstance to the save)',
 'reaction:ancestry-save:Call on Ancient Blood':'Call on Ancient Blood',
 'reaction:ancestry-save:Orc Superstition':'Orc Superstition',
 'reaction:ancestry-save:Leshy Superstition':'Leshy Superstition',
 'reaction:ancestry-save:Find Fault':'Find Fault — +1 to this save',
 'reaction:ancestry-save:Unwavering Resilience':'Unwavering Resilience — +1 to this save',
 'fortune:ancestry-save:Halfling Luck':'Halfling Luck — reroll',
 "fortune:ancestry-save:Cat's Luck":"Cat's Luck — roll again and keep better result",
 'fortune:ancestry-skill:Elven Persistence':'Elven Persistence (once per day) — 12 + your proficiency instead of the roll',
 'fortune:ancestry-skill:Halfling Luck':'Halfling Luck — reroll',
 "fortune:ancestry-skill:Cat's Luck":"Cat's Luck — roll again and keep better result",
 'reaction:squawk':'Squawk! (reaction) — a failure instead of a critical failure',
 "fortune:ancestry-skill:Let's Try That Again":"Let's Try That Again (reaction, once per day) — reroll",
 'reaction:ancestry-save:Empty Vessel':'Empty Vessel (reaction, once per day)',
 'reaction:ancestry-save:Theoretical Acumen':'Theoretical Acumen — use the skill you identified it with',
 'fortune:ancestry-skill:Spiritual Guides':'Spiritual Guides (reaction) — reroll',
};
/** Decode only the server-created Intercept choice for display. The
 * authoritative reaction window still validates the opaque ID on resume. */
function reactionLabel(choice:{id:string;actionId:string;reactorId:string},state:readonly Combatant[]){
 const reroll=SAVE_REROLLS.find(r=>choice.actionId==='fortune:save-reroll:'+r.id);
 const prepared=savePreparation(choice.actionId);
 if(prepared)return prepared.name+' — '+prepared.text;
 const answer=saveAnswer(choice.actionId);
 if(answer)return answer.name+' (reaction) — '+answer.text;
 if(reroll?.counteracts)return reroll.name+' (reaction, once per hour) — attempt to counteract the effect (+'+reroll.counteracts.modifier+')';
 if(reroll?.item)return reroll.name+' (reaction, once per day) — reroll the save, keep the better result';
 if(reroll?.plain)return reroll.name+(reroll.luck?' (spends your '+reroll.luck+')':' (reaction, once per day)')+' — your ally rerolls the save';
 if(reroll)return reroll.name+' (reaction) — reroll the save with +1'+(reroll.keepsHigher?', keep the higher result':'');
 const base=labels[choice.actionId]??featStepName(choice.actionId)??publishedReactionLabel(choice.actionId,state.find(c=>c.id===choice.reactorId))??talismanActivationLabel(choice.actionId)??choice.actionId;
 if(featStepName(choice.actionId)||['reaction:no-escape','reaction:reactive-pursuit','reaction:relentless-stalker'].includes(choice.actionId)){
  try{const [, ,x,y]=JSON.parse(choice.id) as unknown[];if(typeof x==='number'&&typeof y==='number')return base+' to square '+(x+1)+', '+(y+1);}catch{}
 }
 if(choice.actionId==='feats:l3YdGb3S9f4dVdUz'){
  try{const ally=state.find(a=>a.id===JSON.parse(choice.id)[3]);if(ally)return base+' '+ally.name;}catch{}
 }
 if(choice.actionId==='reaction:rapid-response'){
  try{const [, ,,x,y]=JSON.parse(choice.id) as unknown[];if(typeof x==='number'&&typeof y==='number')return base+' to square '+(x+1)+', '+(y+1);}catch{}
 }
 const rapid=/^reaction:rapid-response:(\d+),(\d+)$/.exec(choice.actionId);
 if(rapid)return labels['reaction:rapid-response']+' to square '+(Number(rapid[1])+1)+', '+(Number(rapid[2])+1);
 if(choice.actionId==='reaction:clever-gambit'){
  try{const [, ,,mode,x,y]=JSON.parse(choice.id) as unknown[];if(typeof x==='number'&&typeof y==='number')return base+' — '+(mode==='step'?'Step':'Stride')+' to square '+(x+1)+', '+(y+1);}catch{}
 }
 if(choice.actionId==='reaction:exploit-blunder'){
  try{const [, ,,x,y]=JSON.parse(choice.id) as unknown[];if(typeof x==='number'&&typeof y==='number')return base+' to square '+(x+1)+', '+(y+1);}catch{}
 }
 if(choice.actionId==='reaction:youre-next'){
  try{const t=state.find(a=>a.id===JSON.parse(choice.id)[3]);if(t)return base+' '+t.name+' (+2)';}catch{}
 }
 if(choice.actionId==='actions:KyKXp599tK9BgodC'){
  try{const parts=JSON.parse(choice.id);const w=state.find(a=>a.id===choice.reactorId)?.weapons.find(w=>w.id===parts[3]);if(w)return base+' — '+w.name;}catch{}
 }
 if(choice.actionId===WOUNDED_RAGE)return woundedRageLabel(state.find(a=>a.id===choice.reactorId),choice.id);
 if(choice.actionId===INSTANT_BACKUP||choice.actionId===FAKE_OUT||choice.actionId===CROP_PROTECTION){
  try{const id=JSON.parse(choice.id)[3],w=state.find(a=>a.id===choice.reactorId)?.weapons.find(x=>x.id===id);if(w)return base+' '+w.name;}catch{}
 }
 if(choice.actionId==='reaction:reactive-strike'){
  try{
   const parts=JSON.parse(choice.id);
   const target=Array.isArray(parts)&&parts.length===4&&state.find(c=>c.id===parts[3]);
   if(target)return base+' — '+target.name;
  }catch{}
 }
 if(choice.actionId==='reaction:counterspell'||choice.actionId==='reaction:counter-thought'){
  try{const rank=(JSON.parse(choice.id) as unknown[])[3];if(typeof rank==='number')return base.replace('a slot','a rank '+rank+' slot');}catch{}
 }
 if(choice.actionId==='reaction:ring-bell'){
  try{const name=(JSON.parse(choice.id) as unknown[])[3];if(typeof name==='string')return base+' — '+name.toLowerCase()+' 1 on a failed Will save (2 on a critical failure)';}catch{}
  return base+' — stupefied 1 on a failed Fortitude save, which also weakens this spell';
 }
 if(choice.actionId==='reaction:champions-reaction'){
  const c=state.find(a=>a.id===choice.reactorId),cause=c?.championCause;
  const names:Record<string,string>={justice:'Retributive Strike',redemption:'Glimpse of Redemption',liberation:'Liberating Step',grandeur:'Flash of Grandeur',obedience:'Iron Command',desecration:'Selfish Shield',iniquity:'Destructive Vengeance'};
  const v=championChoiceVariant(choice);
  const extra=v.kind==='stupefied'?' (Weight of Guilt: Stupefied 2)':v.kind==='persistent'?' (Iron Repercussions: persistent mental)':v.kind==='retreat'?' (ally Escapes and Steps away)':v.kind==='step'?` (Nimble Reprisal: Step to ${v.x+1}, ${v.y+1})`:'';
  return (c?.name??'Champion')+' — '+(cause&&names[cause]?names[cause]:base)+extra;
 }
 if(choice.actionId!=='actions:vhO1f7oTD2s3Ncg9')return base;
 const name=state.find(a=>a.id===choice.reactorId)?.name??'Guardian';
 try{
  const parts=JSON.parse(choice.id);
  if(Array.isArray(parts)&&parts.length===6&&['step','stride'].includes(parts[3])&&Number.isSafeInteger(parts[4])&&Number.isSafeInteger(parts[5]))return name+' — '+(parts[3]==='step'?'Step':'Stride')+' to ('+(parts[4]+1)+', '+(parts[5]+1)+') and intercept';
 }catch{}
 return name+' — '+base;
}
/** A readable name for an action whose ID is internal ("monster-save:…/filth-wave"). */
function actionName(actionId:string,actor:Combatant|undefined,changes:readonly StateChange[]):string{
 const title=(slug:string)=>slug.split('-').filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)).join(' ');
 if(/^(activity|basic):/.test(actionId))return title(actionId.split(':')[1]);
 const recorded=(changes.find(c=>c.source.id===actionId)??changes.find(c=>c.type==='spell.debit'))?.source.name;
 if(recorded)return recorded;
 const authored=/^[\w-]+:authored:(\[.*\])$/.exec(actionId);
 if(authored)try{const index=JSON.parse(authored[1])[1],name=actor?.abilities?.[index]?.name;if(name)return name;}catch{}
 const slug=/[/:]([a-z][a-z-]*)$/.exec(actionId)?.[1];
 return slug?title(slug):/[:[\]{}]/.test(actionId)?'action':actionId;
}
/** Where a choice would put someone. Its name carries the square, counted from 1 as players read it. */
function choiceSquare(label:string,known:MapChoiceSquare|undefined):{square?:MapChoiceSquare}{
 if(known)return {square:known};
 const at=/ to (?:square )?\(?(\d+), ?(\d+)\)?/.exec(label);
 return at?{square:{x:Number(at[1])-1,y:Number(at[2])-1,group:squareGroup(label)}}:{};
}
export function pendingCombatPrompt(snapshot:RuleSnapshot<Combatant[]>){
 const pending=snapshot.pending;
 if(!pending)return null;
 const first=pending.choices[0];
 if(!first)throw Error('Pending combat transaction has no reaction options');
 const reactor=pending.workingState.find(c=>c.id===first.reactorId);
 const trigger=pending.events.find(e=>e.id===first.eventId);
 const roll=trigger?.data.window==='hero'?{natural:Number(trigger.data.natural),total:Number(trigger.data.total)}:undefined;
 const actionId=pending.request.actionId;
 const rootActor=pending.workingState.find(c=>c.id===pending.request.actorId);
 const actionLabel=actionName(actionId,rootActor,pending.changes);
 return {transactionId:pending.request.id,windowId:pending.windowId,revision:snapshot.revision,
   reactorId:first.reactorId,reactorName:reactor?.name??'Creature',reactorSide:reactor?.side,
   rootActorName:rootActor?.name??'Creature',actionId:pending.request.actionId,
   roll,actionLabel,requiredChoice:first.decisionLabel!==undefined,
   selectedTargetIds:trigger?.type==='action.choice'&&first.actionId==='choice:target-select'?trigger.targetIds:[],
   targetSelection:first.decisionLabel!==undefined&&pending.choices.some(c=>c.decisionTargetId!==undefined),
   position:rootActor?{x:rootActor.x,y:rootActor.y}:undefined,
   choices:pending.choices.map(c=>({id:c.id,label:c.decisionLabel??reactionSpellLabel(pending.workingState,c,trigger)??attackResponseLabel(c.actionId)??reactionLabel(c,pending.workingState),actionId:c.actionId,targetId:c.decisionTargetId,...choiceSquare(c.decisionLabel??reactionLabel(c,pending.workingState),c.decisionLabel?undefined:reactionSpellSquare(pending.workingState,c,trigger))}))};
}
/** IDs are bound to the observed window, not to any mutable selected unit. */
export function combatPromptDecision(prompt:NonNullable<ReturnType<typeof pendingCombatPrompt>>,choiceId:string|null):ReactionDecision{
 if(choiceId===null&&prompt.requiredChoice)throw Error('Choose an offered action option');
 if(choiceId!==null&&!prompt.choices.some(c=>c.id===choiceId))throw Error('Choice not offered');
 return {id:JSON.stringify([prompt.transactionId,prompt.windowId,choiceId]),transactionId:prompt.transactionId,windowId:prompt.windowId,choiceId};
}
