// Closed grammar for a thrown bomb or splash vial: what its Strike deals and
// leaves behind. Every sentence must match a row, or be reviewed.
const cap=word=>word.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join('-');
const dice='([1-9][0-9]*(?:d[0-9]+)?)',bonus='an? \\+([1-3]) item bonus to attack rolls';
const again='until the start of your next turn';
/** The Strike's damage, once any attack bonus before it has been read. */
const deals=new RegExp(`^(?:${dice} ([a-z]+) damage(?:, | and ))?(?:${dice} persistent ([a-z]+) damage,? and )?([1-9][0-9]*) ([a-z]+) splash damage(.*)$`);
const tails=[
 ['',()=>({})],
 [' as the mixture suddenly turns into solid crystals flying at high speeds',()=>({})],
 [' from a (cold iron) source',([,material])=>({material:material.replace(' ','-')})],
 [', though as usual for vitality damage, this damage harms only undead and creatures with void healing',()=>({harmsOnly:'vitality'})],
 [`, and the target is (enfeebled) ([1-4]) ${again}`,([,name,value])=>({rider:{on:'hit',name:cap(name),value:Number(value),until:'thrower-turn-start'}})],
 [', and each creature within ([1-9]0) feet of the space in which the stone exploded must succeed at a @check\\[(fortitude)\\|dc:([1-9][0-9])[^\\]]*\\] saving throw with the listed dc or be (deafened) until the end of its next turn',
  ([,feet,save,dc,name])=>{const fail=[{name:cap(name),until:'own-turn-end'}];return {save:{save,dc:Number(dc),radiusFt:Number(feet),outcomes:{failure:fail,criticalFailure:fail}}};}],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
function damage(text){
 const found=deals.exec(text);
 if(!found)return;
 const [,formula,type,lasting,lastingType,splash,splashType,rest]=found;
 if(!formula&&!lasting||[type,lastingType].some(t=>t&&t!==splashType))return;
 for(const [pattern,build] of tails){const tail=pattern.exec(rest);if(tail)return {splash:Number(splash),damageType:splashType,...(formula?{formula}:{}),...(lasting?{persistent:{formula:lasting,type:lastingType}}:{}),...build(tail)};}
}
const outcome=(degree,conditions)=>({outcome:[degree,conditions]});
const sick=(value,rest=[])=>[{name:'Sickened',value:Number(value)},...rest],slow=value=>({name:'Slowed',value:Number(value),while:'Sickened'});
const rows=[
 [`you gain ${bonus}(?: with (?:this|the) bomb)?`,([,n])=>({attackBonus:Number(n)})],
 [`[a-z' ]+? (?:grants|gives) ${bonus}(?:,| and) deals (.+)`,([,n,rest])=>{const read=damage(rest);return read&&{attackBonus:Number(n),...read};}],
 ["(?:[a-z' ]+?|when the bomb explodes, it) deals (.+)",([,rest])=>damage(rest)],
 [`on a hit, the target takes an? -([1-9][0-9]*)-foot status penalty to its speeds until the end of its next turn`,([,feet])=>({rider:{on:'hit',name:'Speed penalty',value:Number(feet),until:'own-turn-end'}})],
 [`on a hit, the target becomes (off-guard) ${again}`,([,name])=>({rider:{on:'hit',name:cap(name),until:'thrower-turn-start'}})],
 ['on a hit, the target becomes (frightened) ([1-4]), or \\1 ([1-4]) on a critical hit',([,name,value,critical])=>({rider:{on:'hit',name:cap(name),value:Number(value),critical:Number(critical)}})],
 [`a primary target that takes damage from [a-z ]+ becomes (enfeebled) ([1-4]) ${again}`,([,name,value])=>({rider:{on:'damage',name:cap(name),value:Number(value),until:'thrower-turn-start'}})],
 [`on a hit, the target takes ${dice} persistent (bleed) damage from the crystals embedded in its flesh`,([,formula,type])=>({persistent:{formula,type}})],
 ['as long as the bleed damage persists, the target also takes an? -([1-9]0?)-foot penalty to its speed',([,feet])=>({extend:['persistent',{speedPenaltyFt:-Number(feet)}]})],
 ['the target can spend an interact action to remove the crystals, reducing the dc to stop the bleeding',()=>({extend:['persistent',{recoveryInteract:true}]})],
 ['all damage from the bomb is treated as (silver) for the purposes of weaknesses, resistances, and the like',([,material])=>({material})],
 ["you activate a vial of [a-z ]+ by throwing it as a strike",()=>({})],
 ["it's a simple thrown weapon with a range increment of ([1-9]0) feet",([,feet])=>({rangeFt:Number(feet)})],
 ['[a-z ]+ can damage only creatures with the (holy|unholy) trait',([,harmsOnly])=>({harmsOnly})],
 // A save that everyone the bomb splashes must attempt.
 ['any creature hit by the bomb or in its splash area must attempt a @check\\[(fortitude|reflex|will)\\|dc:([1-9][0-9])\\] saving throw',([,save,dc])=>({save:{save,dc:Number(dc),radiusFt:5,outcomes:{}}})],
 ['creatures in the splash area treat the results of their saving throw as one step better',()=>({extend:['save',{splashedImprove:true}]})],
 ['critical success the target is unaffected',()=>outcome('criticalSuccess',[])],
 ['success the target is sickened ([1-4])',([,value])=>outcome('success',sick(value))],
 ['failure the target is sickened ([1-4]) and slowed ([1-3]) while sickened',([,value,slowed])=>outcome('failure',sick(value,[slow(slowed)]))],
 ['critical failure the target is blinded for 1 round, sickened ([1-4]), and slowed ([1-3]) while sickened',([,value,slowed])=>outcome('criticalFailure',sick(value,[slow(slowed),{name:'Blinded',until:'own-turn-end'}]))],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** Inline damage reads like the plain sentence it stands for. */
const spoken=s=>s.replace(/@damage\[\(([1-9][0-9]*)\[splash\]\)\[([a-z]+)\]\]\{\1 \2 splash damage\}/g,'$1 $2 splash damage').replace(/@damage\[([0-9d]+)\[persistent,([a-z]+)\]\]/g,'$1 persistent $2').replace(/@damage\[([0-9d]+)\[([a-z]+)\]\]/g,'$1 $2');

/** @param {readonly string[]} list Normalized sentences, reviewed ones removed.
 * @returns {Record<string,any>|undefined} */
export function parseBomb(list){
 const out={};
 for(const sentence of list){
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(spoken(sentence));if(match&&(part=build(match)))break;}
  if(!part)return;
  const {extend,outcome:degree,...facts}=part;
  // Two sentences that state the same fact would hide one of them.
  if(Object.keys(facts).some(k=>k in out)||extend&&!out[extend[0]]||degree&&(!out.save||degree[0] in out.save.outcomes))return;
  Object.assign(out,facts);
  if(extend)Object.assign(out[extend[0]],extend[1]);
  if(degree)out.save.outcomes[degree[0]]=degree[1];
 }
 return out.splash&&(!out.save||Object.keys(out.save.outcomes).length)?out:undefined;
}
