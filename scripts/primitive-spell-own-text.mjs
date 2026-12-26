/** Spells that say something no other spell says, each read whole from its own
 * text. A sentence, number or overlay that differs stops the generator. The
 * programs they give are made of the same steps as every other spell's. */
const row=(s,fingerprint,extra)=>{
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip');
 return {sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:sys.level.value,cost:Number(sys.time.value),rangeFt:Number.parseInt(sys.range.value),cantrip,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,...extra};
};
const own=(sources,excluded,mark)=>[...sources.values()].filter(s=>s.type==='spell'&&s.parentId===null&&!excluded.has(s.id)&&s.publication.remaster&&(s.system?.description?.value??'').includes(mark));

/** Several rays or splinters, each its own attack at its own target. The
 * multiple attack penalty rises only after the last roll (`volley`). */
export function volleyRows(sources,excluded,fingerprint,checkProgram){
 const splinters=/^<p>[^.]+\. Make a spell attack roll against a single creature\. On a hit, the \w+ deal (\d+)d(\d+) (\w+) damage\. The \w+ deal double damage on a critical hit and @Damage\[\(floor\(@item\.level\/2\)\)\[bleed\]\] damage\. You can spend a third action while casting this spell to fire \w+ at two different targets instead of one\. These attacks each increase your multiple attack penalty, but you don't increase your multiple attack penalty until after you make both spell attack rolls for <em>[^<]+<\/em>\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> Increase the damage dealt to each target by (\d+)d(\d+) and the persistent bleed damage by 1\.<\/p>$/;
 const rays=/^<p>[^.]+\. Make a spell attack roll against a single creature\. On a hit, the target takes (\d+)d(\d+) (\w+) damage, and on a critical hit, the target takes double damage\.<\/p>\s*<p>For each additional action you use when Casting the Spell, you can fire an additional ray at a different target, to a maximum of three rays targeting three different targets for 3 actions\. These attacks each increase your multiple attack penalty, but you don't increase your multiple attack penalty until after you make all the spell attack rolls for <em>[^<]+<\/em>\. If you spend 2 or more actions Casting the Spell, the damage increases to (\d+)d(\d+) (\w+) damage on a hit, and it still deals double damage on a critical hit\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage to each target increases by (\d+)d(\d+) for the 1-action version, or by (\d+)d(\d+) for the 2-action and 3-action versions\.<\/p>$/;
 return own(sources,excluded,"but you don't increase your multiple attack penalty until after you make").map(s=>{
  const sys=s.system,html=sys.description.value,one=splinters.exec(html),many=rays.exec(html),base=sys.level.value,overlays=Object.values(sys.overlays??{});
  const packet=(damage,heightening,interval)=>{const [[id,p]=[],...rest]=Object.entries(damage??{});return !rest.length&&p&&p.category===null&&heightening?.interval===interval?[p.formula,p.type,heightening.damage?.[id]]:[];};
  let casts;
  if(one){
   const [,n,die,type,more,again]=one,data=packet(sys.damage,sys.heightening,2);
   if(sys.time.value!=='2 or 3'||sys.target.value!=='1 or 2 creatures'||data.join()!==[n+'d'+die,type,more+'d'+again].join()||die!==again)throw Error('Unread volley '+s.id);
   const at=rank=>({formula:Number(n)+Math.floor((rank-base)/2)*Number(more)+'d'+die,type,bleed:Math.floor(rank/2)});
   casts=[[2,1,at],[3,2,at]];
  }else if(many){
   const [,n,die,type,n2,die2,type2,more,moreDie,more2,moreDie2]=many,at=t=>overlays.find(o=>o.overlayType==='override'&&o.system.time.value===t)?.system,single=at('1'),more1=at('2 or 3');
   if(sys.time.value!=='1 to 3'||overlays.length!==2||new Set([die,die2,moreDie,moreDie2]).size!==1||type!==type2||packet(single?.damage,single?.heightening,1).join()!==[n+'d'+die,type,more+'d'+die].join()||packet(more1?.damage,more1?.heightening,1).join()!==[n2+'d'+die,type,more2+'d'+die].join())throw Error('Unread volley '+s.id);
   const grown=(first,step)=>rank=>({formula:Number(first)+(rank-base)*Number(step)+'d'+die,type});
   casts=[[1,1,grown(n,more)],[2,2,grown(n2,more2)],[3,3,grown(n2,more2)]];
  }
  if(!casts||sys.defense||sys.area||sys.duration.value)throw Error('Unread volley '+s.id);
  const [first,...others]=casts.map(([cost,targets,at])=>{
   const profiles={};
   for(let rank=base;rank<=10;rank++){
    const {formula,type,bleed}=at(rank),hit=multiplier=>({primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll',...(bleed&&multiplier===2?{persistent:[{formula:String(bleed),type:'bleed'}]}:{})}});
    const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',...(targets>1?{volley:true}:{})}},
     {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[hit(1)],criticalSuccess:[hit(2)]}}}];
    checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
   }
   return {cost,rangeFt:Number.parseInt(sys.range.value),target:'enemy',targetText:targets>1?targets+' creatures':'1 creature',traits:sys.traits.value,profiles,...(targets>1?{exactTargets:targets,targetRanks:Object.fromEntries(Object.keys(profiles).map(r=>[r,targets]))}:{})};
  });
  return row(s,fingerprint,{...first,actionCasts:[first,...others]});
 });
}

/** A thrown or spat attack its caster makes again on later turns: by the first
 * Sustain of each (Spectral Blade), or by an action of its own (Camel Spit, Biting Words). */
export function repeatedAttackRows(sources,excluded,fingerprint,checkProgram){
 const blade=/^<p>[^.]+\. You throw the blade when you Cast this Spell and the first time you Sustain this spell on subsequent turns, making a ranged spell attack against the AC of a creature within (\d+) feet\. On a hit, you deal (\d+)d(\d+) (\w+) damage \(or double damage on a critical hit\)\. These attacks ignore any circumstance bonuses the target has to AC\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 const again=/^<p>[^.]+\. You can (?:spit at a foe once you finish|attack with your words once when you finish) Casting the Spell,? and can repeat the attack once on each of your subsequent turns by taking a single action, which has the ([a-z]+), ([a-z]+), and ([a-z]+) traits\. After your third (?:spit attack|attack total), the spell ends\.(?:<\/p>\s*<p>)? ?When you attack with [a-z ]+, make a ranged spell attack roll against a creature within (\d+) feet, dealing (\d+)d(\d+) (\w+) damage(?: and causing the target to be @UUID\[[^\]]+\.(Dazzled)\] for 1 round if you hit\. On a critical hit, you deal double damage and the target takes @Damage\[@item\.level\[persistent,(\w+)\]\] damage| if you hit \(or double damage on a critical hit\))\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d(\d+)(, and the persistent damage on a critical hit is increased by 1)?\.<\/p>$/;
 return [...own(sources,excluded,'You throw the blade when you Cast this Spell and the first time you Sustain'),...own(sources,excluded,'can repeat the attack once on each of your subsequent turns')].map(s=>{
  const sys=s.system,html=sys.description.value,thrown=blade.exec(html),said=again.exec(html),base=sys.level.value,profiles={},[[id,part]=[],...rest]=Object.entries(sys.damage??{});
  const [range,dice,die,type,...tail]=thrown?.slice(1)??said?.slice(4)??[],[dazzles,lasting,more,moreDie,grows]=thrown?[,,...tail]:tail,traits=said?.slice(1,4);
  if(!range||!!dazzles!==!!grows||dazzles&&lasting!==type||traits?.some(t=>!sys.traits.value.includes(t))||die!==moreDie||rest.length||part?.formula!==dice+'d'+die||part.type!==type||part.category!==null||sys.heightening?.interval!==1||sys.heightening.damage?.[id]!==more+'d'+die||sys.range.value&&sys.range.value!==range+' feet'||!['','1 creature'].includes(sys.target.value)||sys.area||sys.defense||sys.duration.value!=='1 minute'||!sys.traits.value.includes('attack')||sys.duration.sustained)throw Error('Unread repeated attack '+s.id);
  const dazzled={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:TkIyaNPgTZFBCCuh',name:'Dazzled',value:null,duration:{value:1,unit:'round'}}};
  for(let rank=base;rank<=10;rank++){
   const hit=multiplier=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:Number(dice)+(rank-base)*Number(more)+'d'+die,type}],multiplier,rounding:'whole-roll',...(dazzles&&multiplier===2?{persistent:[{formula:String(rank),type}]}:{})}},...(dazzles?[dazzled]:[])];
   const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',...(thrown?{reduceCircumstanceAC:4}:{})}},
    {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:hit(1),criticalSuccess:hit(2)}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{rangeFt:Number(range),rangeText:sys.range.value,target:'enemy',targetText:sys.target.value,profiles,sustainRepeat:{rounds:10,...(thrown?{onceATurn:true}:{casts:{count:2,traits}})}});
 });
}

/** Loose Time's Arrow: an extra action for its targets, for the named actions only. */
export function quickeningRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. All affected targets are @UUID\[[^\]]+\.Quickened\]\. They can use the extra action only to (Step|Stride|Strike) or (Step|Stride|Strike)\.<\/p>$/;
 return own(sources,excluded,'They can use the extra action only to').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),many=/^up to ([2-9]) creatures$/.exec(sys.target.value),profiles={};
  if(!m||!many||sys.area||sys.defense||sys.requirements||Object.keys(sys.damage??{}).length||sys.heightening||!/^\d+ feet$/.test(sys.range.value)||sys.duration.value!=='until the end of your next turn'||sys.duration.sustained)throw Error('Unread quickening spell '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:nlCjDvLMf2EkV2dl',name:'Quickened',value:null,extraActions:m.slice(1).map(a=>a.toLowerCase()),duration:{boundary:'end',owner:'origin',turn:'next'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles,directCondition:true,targetRanks:Object.fromEntries(Object.keys(profiles).map(r=>[r,Number(many[1])]))});
 });
}

/** Tidal Surge: a wave that carries its target where the caster points. */
export function tidalRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. You move the target up to (\d+) feet in any direction along the ground or (\d+) feet through a body of water\. An unwilling target can attempt a Fortitude save, and it avoids being moved if it succeeds\.<\/p>$/;
 return own(sources,excluded,'feet in any direction along the ground or').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),profiles={};
  if(!m||sys.area||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic||sys.requirements||Object.keys(sys.damage??{}).length||sys.heightening||!/^\d+ feet$/.test(sys.range.value)||sys.target.value!=='1 creature'||sys.duration.value)throw Error('Unread wave spell '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:false}},
    ...['criticalFailure','failure'].map(degree=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'movement.forced',input:{recipient:'recipient',direction:'chosen',feet:Number(m[1]),waterFeet:Number(m[2])}}]}}))];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,directionChoice:'forced-movement',manualFollowups:['Moving a willing ally, who needs no save, is not offered; move that token by hand.']});
 });
}

/** Protector Tree: an object in one square that takes damage for its neighbours. */
export function guardianTreeRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>A Medium tree suddenly grows in an unoccupied square within range\. The tree has AC 10 and (\d+) Hit Points\. Whenever an ally adjacent to the tree is hit by a Strike, the tree interposes its branches and takes the damage first\. Any additional damage beyond what it takes to reduce the tree to 0 Hit Points is dealt to the original target\. The tree isn't large enough to impede movement through its square\. If the tree is in soil and survives to the end of the spell's duration, it remains as an ordinary, non-magical tree and continues to grow and thrive\. The GM might determine that the tree disappears immediately in certain inhospitable situations\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The tree has an additional (\d+) Hit Points\.<\/p>$/;
 return own(sources,excluded,'the tree interposes its branches').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),profiles={};
  if(!m||sys.area||sys.defense||sys.duration.value!=='1 minute'||sys.duration.sustained||sys.target.value||Object.keys(sys.damage??{}).length)throw Error('Unread guardian tree '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.guardian-tree',input:{anchor:'cast-area',armorClass:10,hitPoints:Number(m[1])+(rank-sys.level.value)*Number(m[2]),duration:{value:10,unit:'round'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:5},areaSquare:true,areaTerrain:true});
 });
}

/** Avenging Wildwood: a tree in one square that Strikes at the cast and at each Sustain. */
export function animatedTreeRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>A Medium tree sprouts in an unoccupied square within range, its branches capable of striking out at your foes\. This animated tree uses your spell attack modifier for its attack rolls and your spell DC for its AC\. Its saving throw modifiers are equal to your spell DC – 10, and it has (\d+) Hit Points\. Other creatures can't occupy its space, but allies can pass through its space\. When you Cast the Spell and each time you Sustain it, you can have the tree make a branches Strike against a creature within (\d+) feet of it, dealing (\d+)d(\d+) (\w+), (\w+), or (\w+) damage\. You choose the damage type each time\.<\/p>\s*<p>If the tree is in soil and survives to the end of the spell's duration, it remains as an ordinary, non-magical tree and continues to grow and thrive\. The GM might determine that the tree disappears immediately in certain inhospitable situations\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+2\)<\/strong> The animated tree has (\d+) additional Hit Points, and its branches Strike deals (\d+)d(\d+) additional damage\.<\/p>$/;
 return own(sources,excluded,'you can have the tree make a branches Strike').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),overlays=Object.values(sys.overlays??{}),profiles={};
  if(!m||sys.area||sys.defense||sys.target.value||Object.keys(sys.damage??{}).length||sys.duration.value!=='1 minute'||sys.duration.sustained!==true)throw Error('Unread animated tree '+s.id);
  const [,hp,reach,dice,die,a,b,c,moreHp,more,moreDie]=m,types=[a,b,c];
  if(die!==moreDie||overlays.length!==3||types.some(type=>!overlays.some(o=>{const [[id,part]=[],...rest]=Object.entries(o.system.damage??{});return !rest.length&&part?.formula===dice+'d'+die&&part.type===type&&part.category===null&&o.system.heightening?.interval===2&&o.system.heightening.damage?.[id]===more+'d'+die;})))throw Error('Unread animated tree damage '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=Math.floor((rank-sys.level.value)/2),program=[{primitive:'effect.guardian-tree',input:{anchor:'cast-area',armorClass:'spell-dc',hitPoints:Number(hp)+steps*Number(moreHp),strike:{formula:Number(dice)+steps*Number(more)+'d'+die,types,reachFt:Number(reach)},duration:{value:10,unit:'round',sustained:true}}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:5},areaSquare:true,areaTerrain:true,manualFollowups:['Enemies can Strike the tree. Areas and effects that call for a save do not reach it by themselves.']});
 });
}

/** Tacky Pine Sap: difficult ground that burns up, with whoever stands on it, at the first fire. */
export function ignitingGroundRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. This area becomes difficult terrain\. When a creature within the area uses a fire effect or receives fire damage, the sap ignites, dealing @Damage\[floor\(@item\.rank \/2\)d6\[persistent,fire\]\] damage to anyone standing on it; this burns up the sap, removing it and its difficult terrain\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The persistent fire damage increases by 1d6\.<\/p>$/;
 return own(sources,excluded,'the sap ignites').map(s=>{
  const sys=s.system,packets=Object.values(sys.damage??{}),profiles={};
  if(!said.test(sys.description.value)||packets.length!==1||packets[0].formula!=='1d6'||packets[0].type!=='fire'||packets[0].category!=='persistent'||sys.area?.type!=='burst'||sys.duration.value!=='1 minute'||sys.duration.sustained||sys.defense)throw Error('Unread igniting ground '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,ignites:{by:'fire',persistent:{formula:Math.floor(rank/2)+'d6',type:'fire'}},duration:{value:10,unit:'round'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:sys.area.value},areaTerrain:true,manualFollowups:['A creature inside that uses a fire effect without taking fire damage does not light the sap by itself.']});
 });
}

/** Mindlink and Thoughtful Gift: a message, or one held object, for one willing creature. */
export function deliveryRows(sources,excluded,fingerprint,checkProgram){
 const mind=/^<p>You link your mind to the target's mind and mentally impart to that target an amount of information in an instant that could otherwise be communicated in 10 minutes\.<\/p>$/;
 const gift=/^<p>You teleport one object of light or negligible Bulk held in your hand to the target\. The object appears instantly in the target's hand if they have a free hand, or at their feet if they don't\. The target knows what object you're attempting to send them\. If the target is Unconscious or refuses to accept your gift, or if the spell would teleport a creature \(even if the creature is inside an extradimensional container\), the spell fails\.<\/p>\s*(?:<hr \/>)?\s*<p><strong>Heightened \(3rd\)<\/strong> The spell's range increases to 500 feet\.<\/p>\s*<p><strong>Heightened \(5th\)<\/strong> As 3rd rank, and the object's maximum Bulk increases to 1\./;
 const plain=html=>html.replace(/@UUID\[[^\]]*\.([A-Za-z]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).trim();
 const rows=(mark,said,step,more={})=>own(sources,excluded,mark).map(s=>{
  const sys=s.system,profiles={};
  if(!said.test(plain(sys.description.value))||sys.target.value!=='1 willing creature'||sys.area||sys.defense||sys.duration.value||Object.keys(sys.damage??{}).length)throw Error('Unread delivery '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){const steps=[step(rank)];checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;}
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,delivery:true,profiles,...(sys.range.value==='touch'?{rangeFt:5,rangeText:'touch'}:{}),...more});
 });
 return [...rows('mentally impart to that target',mind,()=>({primitive:'effect.communicate',input:{recipient:'recipient'}})),
  ...rows('You teleport one object of light',gift,rank=>({primitive:'effect.send-held-item',input:{recipient:'recipient',maxBulk:rank>=5?1:.1}}),{farther:{rank:3,rangeFt:500}})];
}

/** Seven low-level and focus occult-only spells read whole from their pinned text:
 * Liberating Command, Ill Omen, Hypercognition, Jealous Hex, Malicious Shadow, Astral Rain, Ghostly Shift. */
export function tacticalOccultRows(sources,excluded,fingerprint,checkProgram){
 const out=[];
 const save=(statistic,basic)=>({primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}});
 const branch=(on,branches)=>({primitive:'composition.branch',input:{on,branches}});
 // 1. Liberating Command: recipient spends its reaction to Escape if held.
 for(const s of own(sources,excluded,'immediately use a reaction to attempt to [[/act escape]]')){
  const sys=s.system,said=/^<p>[^.]+\. If the target is @UUID\[[^\]]+\.Grabbed\], @UUID\[[^\]]+\.Immobilized\], or @UUID\[[^\]]+\.Restrained\], it can immediately use a reaction to attempt to \[\[\/act escape\]\]\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value!=='60 feet'||sys.target.value!=='1 creature'||sys.area||sys.defense||sys.duration.value)throw Error('Unread liberating command '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'escape.granted-reaction',input:{recipient:'recipient'}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles}));
 }
 // 2. Ill Omen: Will save misfortune on first (fail) or every (crit fail) attack roll or skill check for 1 round.
 for(const s of own(sources,excluded,'The target is struck with misfortune')){
  const sys=s.system,said=/^<p>The target is struck with misfortune, which throws it off balance\. The target must attempt a Will save\.<\/p>\s*<p><strong>Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Failure<\/strong> The first time during the duration that the target attempts an attack roll or skill check, it must roll twice and use the worse result\.<\/p>\s*<p><strong>Critical Failure<\/strong> Every time during the duration that the target attempts an attack roll or skill check, it must roll twice and use the worse result\.<\/p>\s*<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.Spell Effect: Ill Omen\]<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.defense?.save?.statistic!=='will'||sys.duration.value!=='1 round')throw Error('Unread ill omen '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[save('will',false),branch('save-degree',{criticalSuccess:[],success:[],
    failure:[{primitive:'effect.misfortune',input:{recipient:'recipient',mode:'once',skills:true,rounds:1}}],
    criticalFailure:[{primitive:'effect.misfortune',input:{recipient:'recipient',mode:'all',skills:true,rounds:1}}]})];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles}));
 }
 // 3. Hypercognition: instantly use up to 6 Recall Knowledge actions without triggers.
 for(const s of own(sources,excluded,'instantly use up to 6 Recall Knowledge actions')){
  const sys=s.system,said=/^<p>[^.]+\. You can instantly use up to 6 Recall Knowledge actions as part of Casting this Spell\. For these actions, you can't use any special abilities, reactions, or free actions that trigger when you Recall Knowledge\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value||sys.target.value||sys.area||sys.defense||sys.duration.value)throw Error('Unread hypercognition '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'knowledge.recall-burst',input:{count:6}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{rangeFt:0,rangeText:'',target:'self',targetText:'',profiles}));
 }
 // 4. Jealous Hex: Will save curse matching target's highest attribute modifier (1 on fail, 2 on crit fail).
 for(const s of own(sources,excluded,'cursed with an adverse condition depending on its highest attribute modifier')){
  const sys=s.system,said=/^<p>[^.]+\. The target is cursed with an adverse condition depending on its highest attribute modifier: Strength \(@UUID\[[^\]]+\.Enfeebled\]\); Dexterity \(@UUID\[[^\]]+\.Clumsy\]\); Constitution \(@UUID\[[^\]]+\.Drained\]\); or Intelligence, Wisdom, or Charisma \(@UUID\[[^\]]+\.Stupefied\]\)\. On a tie, the creature decides which of the conditions associated with the tied attributes to take\. The target must attempt a Will save\. At the start of each of your turns, the target can attempt another Will save, ending the effect on a success\.<\/p><hr \/><p><strong>Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Failure<\/strong> The condition's value is 1\.<\/p>\s*<p><strong>Critical Failure<\/strong> The condition's value is 2<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.defense?.save?.statistic!=='will'||sys.duration.value!=='1 minute')throw Error('Unread jealous hex '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[save('will',false),branch('save-degree',{criticalSuccess:[],success:[],
    failure:[{primitive:'condition.by-highest-attribute',input:{recipient:'recipient',value:1,rounds:10}}],
    criticalFailure:[{primitive:'condition.by-highest-attribute',input:{recipient:'recipient',value:2,rounds:10}}]})];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,manualFollowups:['The target can attempt another Will save at the start of each of your turns to end the curse early.']}));
 }
 // 5. Malicious Shadow: sustained melee spell attack with chosen B/P/S damage, repeated on Sustain.
 for(const s of own(sources,excluded,'The shadow\'s Strikes are melee spell attacks')){
  const sys=s.system,said=/^<p>[^.]+\. The shadow moves along with the target, always remaining within reach\. When you Cast the Spell, and each time you Sustain it, the shadow Strikes the target\. The shadow's Strikes are melee spell attacks that deal 2d10 damage\. You choose the type of damage \(bludgeoning, piercing, or slashing\) when you Cast the Spell\. The shadow uses and contributes to your multiple attack penalty\. The shadow doesn't take up space, grant flanking, or have any other attributes a creature would\. The shadow can't make any attacks other than its Strike\.<\/p>\s*<p>The shadow vanishes if the target ceases to cast a shadow \(usually if it moves into complete darkness or light\)\. If another effect is controlling the target's shadow when you cast <em>malicious shadow<\/em>, you can attempt to counteract that effect to temporarily take control of the shadow for <em>malicious shadow<\/em>'s duration\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The Strike damage increases by 1d10\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.duration.value!=='1 minute'||!sys.duration.sustained)throw Error('Unread malicious shadow '+s.id);
  const types=['bludgeoning','piercing','slashing'],profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const dice=2+Math.floor((rank-sys.level.value)/2),alternatives={};
   for(const type of types){
    const hit=m=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:dice+'d10',type}],multiplier:m,rounding:'whole-roll'}}];
    const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'melee'}},
     branch('attack-degree',{criticalFailure:[],failure:[],success:hit(1),criticalSuccess:hit(2)})];
    checkProgram(steps,s.id,rank);alternatives[type]=steps;
   }
   profiles[String(rank)]={alternatives};
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,castChoice:{alternatives:types.map(k=>({key:k,sourceLabel:k[0].toUpperCase()+k.slice(1)}))},variantRanges:Object.fromEntries(types.map(k=>[k,30])),profiles,sustainRepeat:{rounds:10,onceATurn:true}}));
 }
 // 6. Astral Rain: 5-ft square (cube), bludgeoning or piercing choice, basic Reflex on cast and entry until next turn start.
 for(const s of own(sources,excluded,'takes 4d4 bludgeoning or piercing damage (your choice), with a basic Reflex saving throw')){
  const sys=s.system,said=/^<p>[^.]+\. Any creature that's in the area or enters the area before the start of your next turn takes 4d4 bludgeoning or piercing damage \(your choice\), with a basic Reflex saving throw\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The damage increases by 1d4\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='60 feet'||sys.area?.type!=='cube'||sys.area.value!==5||sys.defense?.save?.statistic!=='reflex'||!sys.defense.save.basic)throw Error('Unread astral rain '+s.id);
  const types=['bludgeoning','piercing'],profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const formula=4+(rank-sys.level.value)+'d4',alternatives={};
   for(const type of types){
    const hit=m=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier:m,valueBinding:'prior-shared-roll'}}];
    const steps=[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},
     save('reflex',true),branch('save-degree',{criticalSuccess:[],success:hit(.5),failure:hit(1),criticalFailure:hit(2)}),
     {primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:false,damage:{formula,type,trigger:'enter-area',save:{statistic:'reflex',basic:true}},duration:{boundary:'start',owner:'origin',turn:'next'}}}];
    checkProgram(steps,s.id,rank);alternatives[type]=steps;
   }
   profiles[String(rank)]={alternatives};
  }
  out.push(row(s,fingerprint,{target:'area',targetText:'',area:{type:'burst',value:5},areaSquare:true,areaTerrain:true,areaTerrainDamage:true,castChoice:{alternatives:types.map(k=>({key:k,sourceLabel:k[0].toUpperCase()+k.slice(1)}))},profiles}));
 }
 // 7. Ghostly Shift: sustained 1-minute resistance 2 (+1/+2) to all damage except force.
 for(const s of own(sources,excluded,'You gain resistance 2 to all damage (except force)')){
  const sys=s.system,said=/^<p>Your body becomes insubstantial as you partially phase out\. You gain resistance 2 to all damage \(except force\)\.<\/p>\s*<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.Spell Effect: Ghostly Shift\]<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The resistance increases by 1\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.duration.value!=='1 minute'||!sys.duration.sustained)throw Error('Unread ghostly shift '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'resistance',damageType:'all-damage',value:Math.ceil(rank/2),exceptTypes:['force']}],duration:{kind:'maximum',value:1,unit:'minute'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{rangeFt:0,rangeText:sys.range.value,target:'self',targetText:sys.target.value,profiles}));
 }
 return out;
}
