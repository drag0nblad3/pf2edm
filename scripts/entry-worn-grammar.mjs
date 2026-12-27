// Which passive check, save and DC bonuses, and which resistances, a worn item's own text states.
// compile-entries.ts compiles a worn item's rule only when a sentence here
// states the same bonus for the same statistics and the same circumstances.
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves=['fortitude','reflex','will'];
const act=slug=>({options:['action:'+slug]}),trait=(...names)=>({options:names.map(n=>'item:trait:'+n)}),only=(...options)=>({options}),none={};
/** Words after "bonus to". A statistic, a circumstance, or nothing. */
const phrases=Object.entries({
 ...Object.fromEntries(skills.map(s=>[s,{selectors:[s]}])),
 ...Object.fromEntries(saves.flatMap(s=>[[s,{selectors:[s]}],[s+' dc',{selectors:[s+'-dc']}]])),
 perception:{selectors:['perception']},'perception dc':{selectors:['perception-dc']},
 'saving throws':{saves},'saving throw':{saves},saves:{saves},save:{saves},ac:{selectors:['ac']},
 speed:{selectors:['land-speed']},'land speed':{selectors:['land-speed']},speeds:{selectors:['all-speeds']},'climb or swim speeds you have':{selectors:['climb-speed','swim-speed']},
 'skill checks':{selectors:skills},'skill check':{selectors:skills},
 ...Object.fromEntries(['climb','swim','grapple','reposition','escape','force open','high jump','long jump','leap','balance','maneuver in flight','tumble through','disable a device','pick a lock','make an impression','request','make a request','coerce','demoralize','lie','feint','impersonate','bon mot','create a diversion','palm an object','conceal an object','steal','craft','repair','earn income','recall knowledge','decipher writing','identify magic','sense direction','track','subsist','seek','sense motive','hide','sneak','shove','trip','disarm','gather information','treat wounds','treat disease','treat poison','administer first aid','squeeze','learn a spell','perform'].map(a=>[a,act({request:'request','make a request':'request'}[a]??a.replace(/ /g,'-'))])),
 'trip you':act('trip'), 'lift a heavy object':act('lift-heavy-object'),'lift heavy objects':act('lift-heavy-object'),"tumble through an enemy's space":act('tumble-through'),
 dance:act('perform:dance'),acting:act('perform:acting'),orating:act('perform:orating'),'performing comedy':act('perform:comedy'),singing:act('perform:singing'),sing:act('perform:singing'),
 visual:trait('visual'),'involving sight':trait('visual'),'that involve sight':trait('visual'),'based on sight':trait('visual'),
 auditory:trait('auditory'),'involving sound':trait('auditory'),'with the auditory trait':trait('auditory'),olfactory:trait('olfactory'),light:trait('light'),
 emotion:trait('emotion'),fear:trait('fear'),mental:trait('mental'),illusions:trait('illusion'),disease:trait('disease'),poison:trait('poison'),
 death:trait('death'),'void energy':trait('void'),void:trait('void'),morph:trait('morph'),polymorph:trait('polymorph'),sonic:trait('sonic'),linguistic:trait('linguistic'),
 'inhaled poisons':trait('inhaled','poison'),'inhaled diseases':trait('inhaled','disease'),'forced movement':only('forced-movement'),
 'knock you prone':only('inflicts:prone'),'could inflict the dazzled condition':only('inflicts:dazzled'),
 'make you confused':only('inflicts:confused'),controlled:only('inflicts:controlled'),frightened:only('inflicts:frightened'),stupefied:only('inflicts:stupefied'),
 undead:only('target:trait:undead'),dwarves:only('target:trait:dwarf'),humans:only('target:trait:human'),giants:only('target:trait:giant'),orcs:only('target:trait:orc'),
 'alchemical items':only('item:trait:alchemical'),
 ...Object.fromEntries(['attempts','checks','check','skill','dcs','your','all','any','the','made','to','for','on','against','while','when','attempting','effects','creatures','that','would','with','from','of',"regardless of the skill",'trait','traits'].map(w=>[w,none])),
}).sort(([a],[b])=>b.length-a.length);
/** What may follow the last target without narrowing it. */
const harmless=/^(?:while (?:wearing|you wear|the stone is invested)|as the \w+|, (?:such as|which)\b)/;
/** Phrases that only say the item is worn. Any other condition is a
 * circumstance this grammar does not read. */
const worn=/\b(?:while|when|as long as) (?:wearing|worn|invested|using this|you wear|you are wearing|you have|these|fastened|your (?:cloak|eye)|wielding (?:the|this|a) staff(?: of [a-z]+)?)/g;
const conditional=/\b(?:if|while|when|whenever|once|until|unless|during|after|in areas?|as long as|resonant|each ally|eidolon|companion)\b/;

/** Clauses of "bonus to ...": each names statistics, circumstances or both. A
 * clause that ends in unread words is dropped; the ones before it stand. */
function targets(tail){
 const groups=[];
 let text=tail,group,joined=false,apart=false;
 while(text&&!harmless.test(text)){
  const [join,next]=/^(?:, (?:and |or )?|and |or |as well as )(to |any |all )?/.exec(text)??[''],rest=text.slice(join.length);
  joined||=!!join;
  // "Society and to Stealth checks to ..." starts a clause; "Deception and Diplomacy" does not.
  apart||=!!next;
  const lore=/^((?:[a-z]+ )?)lore\b ?/.exec(rest);
  if(lore){groups.push(group={selectors:new Set([lore[1].trim().replace(/ /g,'-')+'-lore']),options:new Set()});group=undefined;joined=false;text=rest.slice(lore[0].length);continue;}
  const found=phrases.find(([p])=>rest.startsWith(p)&&!/^[a-z'-]/.test(rest.slice(p.length)));
  if(!found){
   // "and the ability to ..." starts something else; "with creatures of that group" narrows this clause.
   if(!joined)groups.pop();
   break;
  }
  const {selectors,saves:all,options}=found[1];
  if(selectors||all){
   // A statistic after a circumstance starts the next clause; "visual Perception" does not.
   if(!group||group.selectors.size&&(apart||group.options.size))groups.push(group={selectors:new Set(),options:new Set()});
   for(const s of selectors??all)group.selectors.add(s);
  }else if(options){
   if(!group)groups.push(group={selectors:new Set(),options:new Set()});
   for(const o of options)group.options.add(o);
  }
  if(selectors||all||options)joined=apart=false;
  text=rest.slice(found[0].length).trimStart();
 }
 return groups;
}
export const passiveSentences=text=>{
 const passive=text.split(/\bActivate\b/)[0].toLowerCase().replace(/[–−]/g,'-').replace(/’/g,"'").replace(/\[\[\/act ([a-z-]+)[^\]]*\]\]/g,(_,a)=>a.replace(/-/g,' ')).replace(/\s+([,.])/g,'$1');
 return passive.split(/(?<=[.!?])\s+/);
};
/** Every constant bonus or penalty the item states outside its activations. */
export function statedBonuses(text){
 return passiveSentences(text).flatMap(sentence=>{
  const found=[...sentence.matchAll(/([+-]\d+)(?:-foot)? (?:(item|status|circumstance) )?(?:bonus|penalty) (?:to|on) /g)];
  if(conditional.test(sentence.slice(0,found[0]?.index).replace(worn,'')))return [];
  return found.flatMap((m,i)=>{
   const groups=targets(sentence.slice(m.index+m[0].length,found[i+1]?.index).replace(/(?:,? (?:and|but)(?: \w+){0,4})? an?\s*$/,'').replace(/[.;!]\s*$/,'').trim());
   return groups.length?[{value:Number(m[1]),type:m[2],groups}]:[];
  });
 });
}
const optionsOf=(raw,out=new Set())=>{
 if(typeof raw==='string')out.add(raw);
 else if(raw&&typeof raw==='object')for(const v of Object.values(raw))optionsOf(v,out);
 return out;
};
const same=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
const expand=s=>s==='saving-throw'?saves:s==='skill-check'?skills:[s];
/** "Grants you a climb Speed equal to half your land Speed."
 * @param {string} text @param {{selector?:unknown,landFraction?:unknown}} rule */
export function statesSpeed(text,{selector,landFraction}){
 return passiveSentences(text).some(s=>{
  const m=/^(?<before>.*?)\b(?:grants you|you gain) a (?<mode>climb|swim) speed equal to (?<half>half )?your (?:land )?speed(?:[.;]|$| and )/.exec(s);
  return !!m&&!conditional.test(m.groups.before.replace(worn,''))&&m.groups.mode===selector&&landFraction===(m.groups.half?.5:1);
 });
}
/** "You gain a claw unarmed attack that deals 1d4 slashing damage. These claws
 * are in the brawling group and have the agile and finesse traits."
 * @param {string} text @param {any} rule */
export function statesUnarmedAttack(text,{slug,damage:{base},traits}){
 const lines=passiveSentences(text),at=lines.indexOf(`you gain a ${slug} unarmed attack that deals ${base.dice}${base.die} ${base.damageType} damage.`);
 const group=/^th(?:is|ese) [a-z]+ (?:is|are) in the brawling group(?: and ha(?:s|ve) the ([a-z]+(?: and [a-z]+)*) traits?)?\.$/.exec(lines[at+1]??'');
 return at>=0&&!!group&&same(new Set([...(group[1]?.split(' and ')??[]),'unarmed']),new Set(traits));
}
/** "When making Strikes with alchemical bombs, you ignore lesser cover." */
export const statesBombCover=text=>passiveSentences(text).includes('when making strikes with alchemical bombs, you ignore lesser cover.');
export const statesBombSplash=(text,value)=>passiveSentences(text).includes("if your strike with an alchemical bomb fails (but doesn't critically fail), you gain a +"+value+' item bonus to the splash damage the target of the strike takes.');
export const statesHealSpellBonus=(text,value)=>passiveSentences(text).some(s=>s.endsWith(' grants a +'+value+' item bonus to the hit points you restore anytime you cast the heal spell using your own spell slots or charges from the staff.'));
/** @param {string} text @param {{damageType?:unknown,dc?:unknown}} rule */
export const statesPersistentRecovery=(text,{damageType,dc})=>passiveSentences(text).some(s=>s.endsWith(' you reduce the dc of your flat checks to overcome persistent '+damageType+' damage from 15 to '+dc+'.'));
/** The same bonus, but only while the stone sits in a wayfinder.
 * @param {string} text @param {object} rule */
export const statesResonance=(text,rule)=>passiveSentences(text).some(s=>s.startsWith('the resonant power grants you ')&&statesRule(s.replace('the resonant power','it'),rule));
/** "When you pull up the hood of this cloak (an Interact action), you become drab, gaining ..." */
export const statesHood=(text,rule)=>passiveSentences(text).some(s=>{
 const m=/^when you pull up the hood of this [a-z ]+ \(an interact action\), you become [a-z ]+, gaining (.*)$/.exec(s);
 return !!m&&statesRule('You gain '+m[1].replace(/ a forgettable background character, such as a servant, but also taking a /,', and a '),rule);
});
export const statesDexterityCap=(text,value)=>passiveSentences(text).some(s=>!conditional.test(s)&&s.includes('a maximum dexterity modifier of +'+value+' as armor'));
/** Whether one sentence states this Rule Element: its value, type, every
 * statistic, and exactly the circumstances its predicate names. */
export function statesRule(text,rule){
 const mine=new Set([rule.selector].flat().flatMap(expand)),options=optionsOf(rule.predicate);
 return statedBonuses(text).some(b=>{
  if(b.value!==rule.value||b.type!==undefined&&b.type!==(rule.type??'untyped'))return false;
  // "+2 to Force Open" names no statistic, so the rule may.
  const groups=b.groups.filter(g=>(!g.selectors.size||[...g.selectors].some(s=>mine.has(s)))&&(options.size?[...g.options].some(o=>options.has(o)):!g.options.size));
  return [...mine].every(s=>groups.some(g=>!g.selectors.size||g.selectors.has(s)))&&same(new Set(groups.flatMap(g=>[...g.options])),options);
 });
}
const physical=['bludgeoning','piercing','slashing'];
const damage='(?:acid|bludgeoning|cold|electricity|fire|force|mental|persistent bleed|persistent|physical|piercing|poison|precision|slashing|sonic|spirit|unholy|vitality|void)';
const amounts=[new RegExp('\\bresistance (?<value>\\d+) to (?<types>'+damage+'(?:,? (?:and )?'+damage+')*)(?: damage)?(?<rest>.*)$'),
 new RegExp('\\b(?<types>'+damage+') resistance (?<value>\\d+)(?<rest>.*)$')];
/** Every constant resistance the item states outside its activations. A
 * sentence that goes on to narrow one, in words not read here, states none. */
export function statedResistances(text){
 return passiveSentences(text).flatMap(sentence=>{
  const found=[];
  for(let rest=sentence,m;m=amounts.map(a=>a.exec(rest)).filter(Boolean).sort((a,b)=>a.index-b.index)[0];rest=m.groups.rest){
   if(conditional.test(sentence.slice(0,sentence.length-rest.length+m.index).replace(worn,'')))return [];
   const tail=/^(?<swarm> from swarm creatures)?(?: \(except (?<except>[a-z]+)\))?(?: when wearing this [a-z]+)?(?:[.;]|$|,? and (?:an? |you gain |gain |can |[a-z]+ resistance \d|attacks by [a-z]+\.))/.exec(m.groups.rest);
   if(!tail)return [];
   const {swarm,except}=tail.groups;
   if(except&&(m.groups.types!=='physical'||!physical.includes(except)))return [];
   found.push({value:Number(m.groups.value),types:m.groups.types.replace('persistent bleed','bleed').match(/[a-z]+/g).filter(t=>t!=='and').map(t=>t==='persistent'?'persistent-damage':t),except,swarm:!!swarm});
  }
  return found;
 });
}
/** Whether one sentence states this Resistance: value, every type, its
 * exception, and exactly the circumstance its predicate names. */
export function statesResistance(text,rule){
 const types=new Set([rule.type].flat()),options=optionsOf(rule.predicate),except=new Set(rule.exceptions);
 return statedResistances(text).some(r=>r.value===rule.value&&same(new Set(r.types),types)&&same(new Set(r.except?[r.except]:[]),except)&&same(new Set(r.swarm?['origin:trait:swarm']:[]),options));
}
/** "Resistance 5 against one type of energy damage: acid, cold, or fire." */
export function statesChosenResistance(text,value,types){
 return passiveSentences(text).some(s=>{
  const m=/^(.*?)\bgrants you resistance (\d+) against one type of energy damage: ([a-z, ]+)\.$/.exec(s);
  return !!m&&!conditional.test(m[1])&&Number(m[2])===value&&same(new Set(m[3].match(/[a-z]+/g).filter(t=>t!=='or')),new Set(types));
 });
}
/** "Physical (except bludgeoning)" is resistance to the other two types and bleed. */
export function withoutExceptions(rule){
 const {exceptions,...rest}=rule;
 return exceptions===undefined?rule:rule.type==='physical'&&Array.isArray(exceptions)&&exceptions.length&&exceptions.every(t=>physical.includes(t))?{...rest,type:[...physical,'bleed'].filter(t=>!exceptions.includes(t))}:rule;
}
