// Closed grammar for a consumable that sheds light for a time.
const units={minute:60,hour:3600},time='([1-9][0-9]*|an) (minute|hour)s?',feet='([1-9][0-9]*)[ ‐-]foot';
const seconds=(n,unit)=>(n==='an'?1:Number(n))*units[unit];
const rows=[
 [`a lit [a-z]+ sheds dim light in a ${feet} radius for ${time}`,([,dim,n,unit])=>({ignition:'fire',bright:0,dim:Number(dim),seconds:seconds(n,unit)})],
 ["this 1-foot-long, gold-tipped rod glows after it's struck on a hard surface",()=>({ignition:'strike'})],
 [`for the next ${time}, it sheds bright light in a ${feet} radius \\(and dim light to the next ([1-9][0-9]*) feet\\)`,([,n,unit,bright,more])=>({seconds:seconds(n,unit),bright:Number(bright),dim:Number(bright)+Number(more)})],
 ['[a-z ,]+, the seeds of these ephemeral plants grow and bloom immediately into flowers when placed in any (?:warm) environment, including [a-z ,]+',()=>({ignition:'warmth'})],
 [`the color of these flowers varies, but each has an internal glow that sheds bright light in a ${feet} radius`,([,bright])=>({bright:Number(bright),dim:Number(bright)})],
 [`the radius of this light shrinks by ([1-9][0-9]*) feet every ${time}`,([,step,n,unit])=>({fadeStep:Number(step),fadeInterval:seconds(n,unit)})],
 [`at the end of ${time}, the plant disintegrates, leaving only a vaguely pleasant scent in the air`,([,n,unit])=>({seconds:seconds(n,unit)})],
 [`a [a-z]+ gives off colorful sparks, burning for ${time}`,([,n,unit])=>({ignition:'activate',seconds:seconds(n,unit)})],
 [`it provides bright light in a ${feet} radius \\(and dim light for the next ([1-9][0-9]*) feet\\)`,([,bright,more])=>({bright:Number(bright),dim:Number(bright)+Number(more)})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** @param {readonly string[]} list Normalized sentences, reviewed ones removed.
 * @returns {Record<string,any>|undefined} */
export function parseLight(list){
 const out={};
 for(const sentence of list){
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match){part=build(match);break;}}
  if(!part||Object.keys(part).some(k=>k in out))return;
  Object.assign(out,part);
 }
 return out.ignition&&out.seconds&&out.dim?out:undefined;
}
