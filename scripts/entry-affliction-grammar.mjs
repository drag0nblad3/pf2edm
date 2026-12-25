// Closed grammar for a staged poison or disease whose stages deal damage of one type,
// impose conditions, slow the victim or take its reactions. Most last as long
// as the stage; frightened, sickened and drained have their own recovery,
// which the live owner knows.
const ranked='clumsy|enfeebled|slowed|stupefied|frightened|sickened|drained',flat='off-guard|fatigued|confused|paralyzed';
const dice='[1-9][0-9]*(?:d(?:4|6|8|10|12))?',types='poison|acid|cold|electricity|fire|sonic|spirit|void';
const units={round:6,minute:60,hour:3600,day:86400};
/** "(1 round)", "(1 minute)" or a rolled "(1d4 hours)". */
function interval(text){
 const fixed=/^([1-9][0-9]*) (round|minute|hour|day)s?$/.exec(text);
 if(fixed)return {seconds:Number(fixed[1])*units[fixed[2]]};
 const rolled=/^(?:\[\[\/(?:gmr|br|r) 1d(4|6|8|10|12)(?: #[^\]]*)?\]\]\{1d\1 (round|minute|hour|day)s\}|1d(4|6|8|10|12) (round|minute|hour|day)s)$/.exec(text);
 return rolled?{seconds:units[rolled[2]??rolled[4]],intervalDie:Number(rolled[1]??rolled[3])}:undefined;
}
function stage(text,unplayed){
 // One printing puts the interval before the last condition.
 const plain=text.replace(/^([^()]+?) (\([^()]+\)) and ([^()]+)$/,'$1 and $3 $2');
 const timed=/^(.+?)(?: for 1 round(?= \(1 round\)))? \(([^()]+)\)[.;,]?$/.exec(plain),time=timed&&interval(timed[2]);
 if(!time)return;
 const out={...time,conditions:[]};
 if(/^(?:no effect|carrier(?: with no (?:ill )?effects?)?)$/.test(timed[1]))return out;
 for(const part of timed[1].replace(/,?(?: (?:plus|and))+ /g,', ').split(', ')){
  const damage=new RegExp('^(?:@damage\\[('+dice+')\\[('+types+')\\]\\]|('+dice+') ('+types+'))(?: damage)?$').exec(part),condition=new RegExp('^(?:('+ranked+') ([1-4])|('+flat+'))$').exec(part);
  const slowed=/^[–-](5|10|15|20|25|30)-foot status penalty to (all speeds|speed)$/.exec(part);
  const clots=/^the dc to recover from persistent bleed is increased by ([1-9])$/.exec(part);
  // Bleeding that comes back hours later has no owner between encounters.
  const seeps=/^you take @damage\[([1-9]d[468])\[bleed\]\](?:\{\1 persistent bleed damage\})? every \[\[\/gmr 1d4 #hours\]\]\{1d4 hours\}$/.exec(part);
  if(clots&&!out.bleedRecovery)out.bleedRecovery=Number(clots[1]);
  else if(seeps)unplayed.push('You take '+seeps[1]+' persistent bleed damage every 1d4 hours.');
  else if(damage&&!out.damage){
   const type=damage[2]??damage[4];
   out.damage=damage[1]??damage[3];
   if(type!=='poison')out.damageType=type;
  }else if(condition)out.conditions.push(condition[1]?{id:condition[1],value:Number(condition[2])}:{id:condition[3]});
  else if(part==='unconscious with no perception check to wake up')out.conditions.push({id:'unconscious'});
  else if(slowed&&!out.speedPenalty)out.speedPenalty={feet:Number(slowed[1]),speeds:slowed[2]==='speed'?'land':'all'};
  else if(/^the creature (?:cannot|can't) use reactions$/.test(part)&&!out.noReactions)out.noReactions=true;
  else return;
 }
 // Damage would wake the victim as it falls asleep.
 if(out.damage&&out.conditions.some(c=>c.id==='unconscious'))return;
 return new Set(out.conditions.map(c=>c.id)).size===out.conditions.length?out:undefined;
}
/** A later dose does nothing: only failed saves against the first one worsen it.
 * @param {string} sentence */
export const ignoresRepeatDose=sentence=>/^further exposure to [a-z' -]+ (?:doesn't|does not) require the target to attempt additional saving throws; only failing an? saving throw against an ongoing exposure can progress its stage\.$/.test(sentence.toLowerCase().replace(/’/g,"'"));
/** Splits text that ends in a whole affliction into what comes before it and
 * the affliction. @param {string} text Plain text.
 * @returns {{before:string,effect:{id:string,type:string,data:Record<string,any>}}|undefined} */
export function parseAffliction(text){
 const at=text.search(/Saving Throw @Check/);
 if(at<0)return;
 const match=/^saving throw @check\[(fortitude|will)\|dc:([1-9][0-9]*)(?:\|(?:showdc:all|basic|options:[a-z:,-]+))*\];?(?: onset ([1-9][0-9]*) (round|minute|hour|day)s?)?(?: maximum duration ([1-9][0-9]*) (round|minute|hour|day)s)? (stage 1 .+)$/.exec(text.slice(at).toLowerCase().replace(/\s+/g,' ').trim());
 if(!match)return;
 const unplayed=[],numbers=[...match[7].matchAll(/(?:^| )stage ([1-9]) /g)].map(m=>Number(m[1])),stages=match[7].split(/(?:^| )stage [1-9] /).slice(1).map(s=>stage(s,unplayed));
 if(!stages.every(Boolean)||numbers.some((n,i)=>n!==i+1))return;
 return {before:text.slice(0,at).trim(),effect:{id:'expose',type:'affliction.expose',data:{target:'struck-creature',kind:'poison',save:match[1],dc:Number(match[2]),...(match[3]?{onsetSeconds:Number(match[3])*units[match[4]]}:{}),...(match[5]?{maximumSeconds:Number(match[5])*units[match[6]]}:{}),stages}},unplayed};
}
