// Closed grammar for a staged poison whose stages deal poison damage and
// impose conditions that last as long as the stage. Conditions with their own
// recovery (frightened, sickened, drained, doomed) are not read here.
const ranked='clumsy|enfeebled|slowed|stupefied',flat='off-guard|fatigued|confused';
const dice='[1-9][0-9]*d(?:4|6|8|10|12)';
function stage(text){
 const timed=/^(.+?) \(1 round\)[.;,]?$/.exec(text);
 if(!timed)return;
 const out={seconds:6,conditions:[]};
 for(const part of timed[1].replace(/,?(?: (?:plus|and))+ /g,', ').split(', ')){
  const damage=new RegExp('^(?:@damage\\[('+dice+')\\[poison\\]\\]|('+dice+') poison)(?: damage)?$').exec(part),condition=new RegExp('^(?:('+ranked+') ([1-4])|('+flat+'))$').exec(part);
  if(damage&&!out.damage)out.damage=damage[1]??damage[2];
  else if(condition)out.conditions.push(condition[1]?{id:condition[1],value:Number(condition[2])}:{id:condition[3]});
  else return;
 }
 return new Set(out.conditions.map(c=>c.id)).size===out.conditions.length?out:undefined;
}
/** Splits text that ends in a whole affliction into what comes before it and
 * the affliction. @param {string} text Plain text.
 * @returns {{before:string,effect:object}|undefined} */
export function parseAffliction(text){
 const at=text.search(/Saving Throw @Check/);
 if(at<0)return;
 const match=/^saving throw @check\[fortitude\|dc:([1-9][0-9]*)(?:\|showdc:all)?\] maximum duration ([1-9][0-9]*) rounds (stage 1 .+)$/.exec(text.slice(at).toLowerCase().replace(/\s+/g,' ').trim());
 if(!match)return;
 const numbers=[...match[3].matchAll(/(?:^| )stage ([1-9]) /g)].map(m=>Number(m[1])),stages=match[3].split(/(?:^| )stage [1-9] /).slice(1).map(stage);
 if(!stages.every(Boolean)||numbers.some((n,i)=>n!==i+1))return;
 return {before:text.slice(0,at).trim(),effect:{id:'expose',type:'affliction.expose',data:{target:'struck-creature',kind:'poison',save:'fortitude',dc:Number(match[1]),maximumSeconds:Number(match[2])*6,stages}}};
}
