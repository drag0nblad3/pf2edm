/** Temporary fundamental runes on one weapon wielded by a willing recipient,
 * from the published text and its rank-keyed heightened entries. */
export function weaponRuneProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const names={'+1 striking':[1,1],'+2 greater striking':[2,2],'+3 major striking':[3,3]},tiers=[[baseRank,'+1 striking']];
 const base=/The target becomes a \+1 striking weapon/.test(text);
 for(const m of text.matchAll(/Heightened \((\d+)(?:st|nd|rd|th)\) The weapon is (\+\d (?:greater |major )?striking) ?\./g))tiers.push([Number(m[1]),m[2]]);
 requireThat(review.target==='ally'&&review.weaponRunes===true&&base&&tiers.length===3&&tiers.every(([,n])=>names[n])&&!cantrip&&!focus&&sys.range.value==='touch'&&sys.target.value==='1 weapon that is unattended or wielded by a willing creature'&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===2&&
  sys.duration?.value==='1 minute'&&!sys.duration.sustained&&!sys.heightening&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported weapon rune source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const [potency,striking]=names[tiers.filter(([from])=>rank>=from).at(-1)[1]];
  const steps=[{primitive:'effect.weapon-rune-upgrade',input:{recipient:'recipient',potency,striking,durationRounds:10,expires:'origin-turn-start'}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,rangeText:'touch',cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,weaponChoice:'recipient-wielded-weapon',profiles};
}
/** What a spell adds to Strikes with one weapon, for a round or for the next
 * Strike with it. The text and the linked effect have to agree on every number. */
export function weaponInfusionProgramRow(s,effects,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),self=sys.target.value==="1 weapon you're wielding";
 const next=/On your next Strike with that weapon before the start of your next turn, you gain a \+1 status bonus to the attack roll and the weapon deals an additional (\d)(d\d+) ([a-z]+) damage, and the Strike gains the sanctified trait\. Weapon surge ends once you complete this Strike or the weapon leaves your possession\./.exec(text),
  round=/Strikes with the target weapon deal an additional (\d)(d\d+) ([a-z]+) damage until the start of your next turn\./.exec(text),told=next??round;
 const effect=effects.get(review.dependencies?.[0]?.id),rules=effect?.system.rules??[],dice=rules.find(r=>r.key==='DamageDice'),bonus=rules.find(r=>r.key==='FlatModifier');
 const fixed=[...text.matchAll(/Heightened \((\d+)(?:st|nd|rd|th)\) The attack deals (\d)(d\d+) additional ([a-z]+) damage\./g)].map(m=>[Number(m[1]),Number(m[2]),m[3],m[4]]),step=/Heightened \(\+(\d)\) The extra damage increased by (\d)(d\d+)\./.exec(text);
 requireThat(told&&!cantrip&&focus&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===1&&sys.range.value==='touch'&&(self&&review.target==='self'||sys.target.value==='1 metal weapon'&&review.target==='ally')&&
  !sys.duration?.value&&!sys.duration.sustained&&!Object.keys(sys.heightening?.damage??{}).length&&!sys.heightening?.type&&!Object.keys(sys.overlays??{}).length&&review.dependencies?.length===1&&dice?.dieSize===told[2]&&dice.damageType===told[3]&&(next?bonus?.type==='status'&&bonus.value===1:!bonus)&&
  (text.match(/Heightened/g)??[]).length===fixed.length+(step?1:0)&&fixed.every(([, ,die,type])=>die===told[2]&&type===told[3])&&(!step||step[3]===told[2]),'Unsupported weapon infusion source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const n=step?Number(told[1])+Math.floor((rank-baseRank)/Number(step[1]))*Number(step[2]):fixed.filter(([from])=>rank>=from).at(-1)?.[1]??Number(told[1]);
  const steps=[{primitive:'effect.weapon-infusion',input:{recipient:'recipient',name:s.name,formula:n+told[2],damageType:told[3],...(next?{attackBonus:1,sanctified:true,nextStrike:true}:{}),durationRounds:1,expires:'origin-turn-start'}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,rangeText:'touch',cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,weaponChoice:'recipient-wielded-weapon',profiles,...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})};
}
/** A spell attack that hurls the caster's held melee weapon and deals that
 * weapon's melee Strike damage (Hand of the Apprentice). The published row
 * is the attack and an empty degree table; the runtime lowers the chosen
 * weapon's damage and critical specialization into existing leaves
 * (src/lib/rules/integration/weaponStrikeProgram.ts). */
export function weaponStrikeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 requireThat(review.target==='enemy'&&review.weaponStrike==='spellcasting'&&attack&&focus&&!cantrip&&cost===1&&sys.target.value==='1 creature'&&sys.range.value===rangeFt+' feet'&&
  !sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!sys.heightening&&!sys.duration?.value&&!Object.keys(sys.overlays??{}).length&&
  text.includes('You hurl a held melee weapon with which you are trained at the target, making a spell attack roll.')&&
  text.includes("you deal the weapon's damage as if you had hit with a melee Strike, but adding your spellcasting ability modifier to damage, rather than your Strength modifier")&&
  text.includes("On a critical success, you deal double damage, and you add the weapon's critical specialization effect.")&&review.dependencies?.length===1,'Unsupported weapon Strike spell source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',reduceCircumstanceAC:0}},
   {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[],criticalSuccess:[]}}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,weaponChoice:'origin-held-weapon',weaponStrike:review.weaponStrike,profiles};
}
