// Closed grammar for a staged poison whose stages deal damage of one type and
// impose conditions. Most last as long as the stage; frightened, sickened and
// drained have their own recovery, which the live owner knows.
const ranked='clumsy|enfeebled|slowed|stupefied|frightened|sickened|drained',flat='off-guard|fatigued|confused|paralyzed';
const dice='[1-9][0-9]*d(?:4|6|8|10|12)',types='poison|acid|cold|electricity|fire|sonic|spirit|void';
function stage(text){
 const timed=/^(.+?)(?: for 1 round(?= \(1 round\)))? \(([1-9]) rounds?\)[.;,]?$/.exec(text);
 if(!timed)return;
 const out={seconds:Number(timed[2])*6,conditions:[]};
 for(const part of timed[1].replace(/,?(?: (?:plus|and))+ /g,', ').split(', ')){
  const damage=new RegExp('^(?:@damage\\[('+dice+')\\[('+types+')\\]\\]|('+dice+') ('+types+'))(?: damage)?$').exec(part),condition=new RegExp('^(?:('+ranked+') ([1-4])|('+flat+'))$').exec(part);
  if(damage&&!out.damage){
   const type=damage[2]??damage[4];
   out.damage=damage[1]??damage[3];
   if(type!=='poison')out.damageType=type;
  }else if(condition)out.conditions.push(condition[1]?{id:condition[1],value:Number(condition[2])}:{id:condition[3]});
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
 const match=/^saving throw @check\[fortitude\|dc:([1-9][0-9]*)(?:\|(?:showdc:all|basic|options:[a-z:,-]+))*\];? maximum duration ([1-9][0-9]*) rounds (stage 1 .+)$/.exec(text.slice(at).toLowerCase().replace(/\s+/g,' ').trim());
 if(!match)return;
 const numbers=[...match[3].matchAll(/(?:^| )stage ([1-9]) /g)].map(m=>Number(m[1])),stages=match[3].split(/(?:^| )stage [1-9] /).slice(1).map(stage);
 if(!stages.every(Boolean)||numbers.some((n,i)=>n!==i+1))return;
 return {before:text.slice(0,at).trim(),effect:{id:'expose',type:'affliction.expose',data:{target:'struck-creature',kind:'poison',save:'fortitude',dc:Number(match[1]),maximumSeconds:Number(match[2])*6,stages}}};
}
