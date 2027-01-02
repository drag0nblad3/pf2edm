// Closed grammar for published effect text. An ability compiles only when every
// sentence matches a row or is reviewed flavor; otherwise nothing compiles.
import {parseSnare} from './entry-snare-grammar.mjs';
import {coatingEffects} from './entry-coating-grammar.mjs';
import {ignoresRepeatDose,parseAffliction} from './entry-affliction-grammar.mjs';
import {doseConfirmation,doseEffects,doseRider} from './entry-dose-grammar.mjs';
import {counteractEffects} from './entry-counteract-grammar.mjs';
import {parseAmmunition} from './entry-ammunition-grammar.mjs';
import {parseBomb} from './entry-bomb-grammar.mjs';
import {parseLight} from './entry-light-grammar.mjs';
import {parseRune} from './entry-rune-grammar.mjs';
import {parseMutagen} from './entry-mutagen-grammar.mjs';
import {talismanEffects,talismanRider} from './entry-talisman-grammar.mjs';
import {treatmentEffects,treatmentRider} from './entry-treatment-grammar.mjs';
import {asSelf} from './entry-triggers-grammar.mjs';
const subject="(?:you|they|it|the [a-z][a-z' -]*)";
const possessive="(?:your|its|their|the [a-z][a-z' -]*'s?)";
const strikeId='strike',degree='criticalSuccess';
const rows=[
 [`(?:${subject} )?(?:attempts?|makes?) a melee strike against (?:the triggering creature|your prey)`,
  ()=>({effect:{id:strikeId,type:'reaction.melee-strike',data:{target:'triggering-creature'}}})],
 [`if (?:the|${possessive}) attack is a critical hit(?: and the trigger was a (manipulate|move) action)?, (?:${subject} disrupts? (?:that|the triggering) action|the action is disrupted)`,
  ([,trait])=>({effect:{id:'disrupt',type:'action.disrupt',when:{effectId:strikeId,outcomes:[degree]},data:trait?{triggerTrait:trait}:{}}})],
 [`this strike doesn't count toward ${possessive} multiple attack penalty, and ${possessive} multiple attack penalty doesn't apply to this strike`,
  ()=>({strike:{multipleAttackPenalty:'ignored'}})],
 ["(?:you deftly dodge out of the way, gaining|you gains?) an? \\+([1-9]) (circumstance|status|item) bonus to (?:(?:your|its|their|his|her) )?(?:ac|armor class) against the triggering attack",
  ([,value,type])=>({effect:{id:'defend',type:'reaction.check-modifier',data:{selector:'ac',type,value:Number(value),scope:'triggering-check'}}})],
 [`after the attack resolves, ${subject} steps`,()=>({extend:['defend',{stepAfter:true}]})],
 ["you immediately use the raise a shield action and gain your shield's bonus to ac",()=>({effect:{id:'raise',type:'reaction.raise-shield',data:{}}})],
 ["the circumstance bonus from the shield applies to your ac when you're determining the outcome of the triggering attack",()=>({extend:['raise',{appliesTo:'triggering-check'}]})],
 ["(?:your|the) shield prevents you from taking an amount of damage up to the shield's hardness",()=>({effect:{id:'block',type:'reaction.shield-block',data:{prevents:'hardness'}}})],
 ['you and the shield each take any remaining damage, possibly breaking or destroying the shield',()=>({extend:['block',{remainder:'defender-and-shield'}]})],
 ['you avoid being knocked out and remain at 1 hit point, and your wounded condition increases by 1',
  ()=>({effect:{id:'survive',type:'reaction.survive',data:{hitPoints:1,wounded:1}}})],
 ['you avoids being knocked out and remains at 1 hp, but its wounded value increases by 1',
  ()=>({effect:{id:'survive',type:'reaction.survive',data:{hitPoints:1,wounded:1}}})],
 ['when it is wounded ([1-3]), it can no longer use this ability',([,value])=>({extend:['survive',{unusableAtWounded:Number(value)}]})],
 // Talismans affixed to a weapon.
 ['when you activate [a-z\' ]+, the weapon becomes a \\+([123]) (greater |major )?striking weapon on the strike and until the end of this turn, gaining a \\+([123]) item bonus to the attack roll and increasing the damage to (two|three|four) weapon damage dice',
  ([,potency,name='',bonus,dice])=>{const rank=['','greater ','major '].indexOf(name)+1;
   return potency===bonus&&Number(potency)===rank&&['two','three','four'][rank-1]===dice&&{effect:{id:'runes',type:'weapon.fundamental-runes',data:{potency:rank,striking:rank,until:'end-of-turn'}}};}],
 ['when you activate [a-z\' ]+, the weapon deals persistent (bleed) damage equal to the number of weapon damage dice',
  ([,type])=>({effect:{id:'extra',type:'strike.extra-damage',data:{category:'persistent',damageType:type,perWeaponDie:1}}})],
 ['if the strike was a critical success, the persistent bleed damage increases to twice the number of weapon damage dice',()=>({extend:['extra',{perWeaponDieOnCritical:2}]})],
 ['when you activate [a-z\' ]+, you deal an extra ([1-9]d[468]) precision damage on your damage roll',
  ([,formula])=>({effect:{id:'extra',type:'strike.extra-damage',data:{category:'precision',formula}}})],
 ['if you deal sneak attack damage to the creature, you also deal @damage\\[([1-9]d[468])\\[(bleed)\\]\\]',
  ([,formula,damageType])=>({effect:{id:'sneak-extra',type:'strike.extra-damage',data:{category:'persistent',damageType,formula,requires:'sneak-attack'}}})],
 // Talismans affixed to armor.
 ["when you activate [a-z' ]+, you avoid being knocked out and regain @damage\\[\\(([1-9]d[468]\\+[1-9])\\)\\[healing\\]\\] hit points",
  ([,healing])=>({effect:{id:'survive',type:'reaction.survive',data:{healing}}})],
 ['however, this puts a strain on your body and you are enfeebled ([1-4]) until the end of your next turn',([,value])=>({extend:['survive',{enfeebled:Number(value)}]})],
 ['when you activate [a-z\' ]+, you deal an additional ([1-9]d[468]) (spirit) damage with the (holy) trait',
  ([,formula,damageType,trait])=>({effect:{id:'extra',type:'strike.extra-damage',data:{category:'ordinary',damageType,formula,trait}}})],
 ['you then gain weakness ([1-9]) to (unholy) until the end of your next turn',
  ([,value,type])=>({effect:{id:'weakness',type:'self.weakness',data:{type,value:Number(value),until:'end-of-next-turn'}}})],
 ["when you activate [a-z' ]+, the triggering attack gains the weapon's critical specialization effect",()=>({effect:{id:'specialization',type:'strike.critical-specialization',data:{}}})],
 ["when you activate [a-z' ]+, the weapon gains the (forceful) and (sweep) traits on the triggering strike and all other strikes for 1 minute",
  ([,first,second])=>({effect:{id:'traits',type:'weapon.traits',data:{traits:[first,second],seconds:60}}})],
 ['upon activation, the weapon gains the benefit of the (ghost touch) property rune against the triggering (incorporeal) creature for 1 minute',
  ([,rune,trait])=>({effect:{id:'rune',type:'weapon.property-rune',data:{rune:rune.replace(' ','-'),against:'triggering-creature',trait,seconds:60}}})],
 ["when you activate [a-z' ]+, your strikes with the affixed weapon against the triggering creature gain a \\+([1-9]) (status) bonus to damage rolls for 1 minute or until the target dies, whichever comes first",
  ([,value,type])=>({effect:{id:'damage',type:'weapon.damage-bonus',data:{bonus:type,value:Number(value),against:'triggering-creature',seconds:60}}})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
const normal=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const sentences=text=>text.replace(/^Effect /,'').split(/(?<=\.["”]?)\s+/).filter(Boolean);

/** @param {string} text @param {readonly string[]} [flavor] @param {string} [name]
 * Undefined unless the whole text is understood. `flavor` holds exact reviewed
 * sentences without mechanics; each one must be present. */
export function parseEffects(text,flavor=[],name){
 const list=sentences(text),unused=new Set(flavor),effects=[],strike={};
 for(const sentence of list){
  if(unused.delete(sentence))continue;
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(normal(asSelf(sentence,name)));if(match){part=build(match);break;}}
  if(!part)return;
  if(part.effect){
   if(effects.some(e=>e.id===part.effect.id)||part.effect.when&&!effects.some(e=>e.id===part.effect.when.effectId))return;
   effects.push(part.effect);
  }else if(part.extend){
   const before=effects.find(e=>e.id===part.extend[0]);
   if(!before)return;
   Object.assign(before.data,part.extend[1]);
  }else Object.assign(strike,part.strike);
 }
 if(unused.size||!effects.length)return;
 return effects.map(e=>e.id===strikeId?{...e,data:{...e.data,...strike}}:e);
}
/** The effects of using an item, under the same rule: all of the text or none.
 * `unplayed` holds exact reviewed sentences whose mechanics the game does not
 * play; they come back with any the grammar itself leaves out.
 * @param {string} text @param {{flavor?:readonly string[],unplayed?:readonly string[]}} [reviewed]
 * @returns {{effects:any[],unplayed:string[]}|undefined} */
export function parseItemEffects(text,{flavor=[],unplayed:reviewed=[]}={}){
 const mutagen=reviewed.length?undefined:parseMutagen(text,flavor);
 if(mutagen)return {effects:[{id:'mutagen',type:'item.mutagen',data:{target:'drinker',...mutagen}}],unplayed:[]};
 const whole=flavor.length||reviewed.length?undefined:coatingEffects(normal(text));
 if(whole)return {effects:whole.filter(e=>!e.unplayed),unplayed:whole.flatMap(e=>e.unplayed??[])};
 const unused=new Set([...flavor,...reviewed]),effects=[],unplayed=[];
 const keep=part=>part.unplayed?unplayed.push(part.unplayed):effects.push(part);
 for(const sentence of sentences(text)){
  if(unused.delete(sentence)){if(reviewed.includes(sentence))unplayed.push(sentence);continue;}
  const line=normal(sentence),found=treatmentEffects(line)??counteractEffects(line)??doseEffects(line)??talismanEffects(line),timed=effects.find(e=>e.type==='item.timed-effect');
  if(found&&!effects.length)found.forEach(keep);
  else{
   const rider=timed&&doseRider(line,timed.data)||treatmentRider(line,effects[0])||talismanRider(line,effects[0]);
   if(rider?.unplayed)keep(rider);
   else if(!rider&&!doseConfirmation(line,effects))return;
  }
 }
 // A length or amount that no sentence stated leaves the item uncompiled.
 return unused.size||!effects.length||effects.some(e=>e.data.seconds===0&&e.type==='item.timed-effect'||e.data.grants?.some(g=>g.kind==='retaliation'&&!g.formula||g.kind==='chosen-resistance'&&!g.damageTypes.length))?undefined:{effects,unplayed};
}
/** An item that states facts rather than an activity: a bomb's Strike, a
 * rune's grant, a light or a piece of ammunition. The whole text or nothing, as above.
 * @param {'bomb'|'rune'|'light'|'ammunition'|'snare'} kind
 * @param {string} text @param {{flavor?:readonly string[],unplayed?:readonly string[]}} [reviewed]
 * @param {string} [html] The text with its links, for a snare.
 * @returns {{effects:any[],unplayed:string[]}|undefined} */
export function parseItemFacts(kind,text,{flavor=[],unplayed:reviewed=[]}={},html=text){
 if(kind==='snare'){const read=parseSnare(html,[...flavor,...reviewed]);if(!read)return;const {unplayed:open=[],...data}=read;return {effects:[{id:kind,type:'snare.set',data}],unplayed:[...reviewed,...open]};}
 const unused=new Set([...flavor,...reviewed]),list=sentences(text).filter(s=>!unused.delete(s)).map(s=>normal(s).replaceAll('–','-'));
 if(unused.size||!list.length)return;
 const type=kind==='bomb'?'strike.bomb':'item.'+kind;
 if(kind!=='rune'){
  const data=kind==='bomb'?parseBomb(list):kind==='ammunition'?parseAmmunition(list):parseLight(list);
  if(!data)return;
  const {unplayed:open=[],...facts}=data;
  return {effects:[{id:kind,type,data:facts}],unplayed:[...reviewed,...open]};
 }
 const rune=parseRune(list);
 return rune&&{effects:[{id:kind,type,data:rune.data}],unplayed:[...rune.unplayed,...reviewed]};
}
/** @param {string} text @param {readonly string[]} [flavor] True when every sentence is reviewed flavor
 * or a rule about the poison that parseAfflictionEffects reads. */
export const onlyFlavor=(text,flavor=[])=>sentences(text).every(s=>flavor.includes(s)||ignoresRepeatDose(s));
/** An affliction, when nothing but reviewed flavor stands before it.
 * @param {string} text @param {readonly string[]} [flavor] */
export function parseAfflictionEffects(text,flavor=[]){
 const found=parseAffliction(text),all=found?sentences(found.before):[],before=all.filter(s=>!ignoresRepeatDose(s));
 if(!found||found.unplayed.length||found.effect.data.maximumSeconds===undefined||found.effect.data.onsetSeconds!==undefined||before.length!==flavor.length||!before.every(s=>flavor.includes(s)))return;
 return [before.length===all.length?found.effect:{...found.effect,data:{...found.effect.data,repeatExposure:'ignored'}}];
}
/** A creature's disease, which has no maximum duration, with the sentences no
 * live owner plays yet. @param {string} text */
export function parseDiseaseEffects(text){
 const found=parseAffliction(text);
 return found&&!found.before&&found.effect.data.maximumSeconds===undefined?{effects:[{...found.effect,data:{...found.effect.data,kind:'disease'}}],unplayed:found.unplayed}:undefined;
}
/** Foundry's manual form of a triggered bonus: a toggle and one modifier that
 * reads only that toggle. Returns the bonus so it can be matched to the text. */
export function toggledModifier(rules){
 if(rules?.length!==2)return;
 const toggle=rules.find(r=>r?.key==='RollOption'),bonus=rules.find(r=>r?.key==='FlatModifier');
 const only=(r,keys)=>Object.keys(r).every(k=>keys.includes(k));
 if(!toggle||!bonus||!only(toggle,['key','domain','option','toggleable','label'])||toggle.toggleable!==true||
  !only(bonus,['key','predicate','selector','type','value','label'])||toggle.domain!==undefined&&toggle.domain!==bonus.selector||
  typeof toggle.option!=='string'||JSON.stringify(bonus.predicate)!==JSON.stringify([toggle.option]))return;
 return {selector:bonus.selector,type:bonus.type,value:bonus.value};
}
/** @param {string} text @param {string} sentence */
export const hasSentence=(text,sentence)=>sentences(text).includes(sentence);
/** A single Fly action that needs no fly Speed. `rules` is Foundry's own form:
 * a manual toggle and a fly Speed behind it, which must state the same Speed.
 * @param {string} text @param {readonly any[]} rules @param {readonly string[]} [flavor] */
export function parseShortFlight(text,rules,flavor=[]){
 const unused=new Set(flavor),left=sentences(text).filter(s=>!unused.delete(s)).map(normal);
 const speed=/^if you don't normally have a fly speed, you gain a fly speed of ([1-9][0-9]) feet for this movement$/.exec(left[1]??'');
 if(unused.size||left.length!==3||left[0]!=='you fly'||!speed||left[2]!=="if you aren't on solid ground at the end of this movement, you fall")return;
 const [toggle,base]=rules;
 if(rules.length!==2||toggle?.key!=='RollOption'||toggle.toggleable!==true||base?.key!=='BaseSpeed'||base.selector!=='fly'||base.value!==Number(speed[1])||!base.predicate?.includes(toggle.option))return;
 return [{id:'fly',type:'movement.fly',data:{speedFt:Number(speed[1]),scope:'this-movement',endsOn:'solid-ground'}}];
}
