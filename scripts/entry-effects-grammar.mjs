// Closed grammar for published effect text. An ability compiles only when every
// sentence matches a row or is reviewed flavor; otherwise nothing compiles.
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
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
const normal=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const sentences=text=>text.replace(/^Effect /,'').split(/(?<=\.)\s+/).filter(Boolean);

/** @param {string} text @param {readonly string[]} [flavor]
 * Undefined unless the whole text is understood. `flavor` holds exact reviewed
 * sentences without mechanics; each one must be present. */
export function parseEffects(text,flavor=[]){
 const list=sentences(text),unused=new Set(flavor),effects=[],strike={};
 for(const sentence of list){
  if(unused.delete(sentence))continue;
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(normal(sentence));if(match){part=build(match);break;}}
  if(!part)return;
  if(part.effect){
   if(effects.some(e=>e.id===part.effect.id)||part.effect.when&&!effects.some(e=>e.id===part.effect.when.effectId))return;
   effects.push(part.effect);
  }else Object.assign(strike,part.strike);
 }
 if(unused.size||!effects.length)return;
 return effects.map(e=>e.id===strikeId?{...e,data:{...e.data,...strike}}:e);
}
/** @param {string} text @param {string} sentence */
export const hasSentence=(text,sentence)=>sentences(text).includes(sentence);
