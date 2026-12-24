// What a snare says beyond "a save, damage and results": which form it was
// built in, where it points, what it leaves on the ground, or that it only
// makes itself noticed. Each row is one whole printed sentence, matched after
// links are replaced by their words. A row states facts, and may leave a
// plainer sentence for the save reader (entry-snare-grammar.mjs).
const n=Number;
/** One use of these never harms anyone by itself. */
const quiet=[
 [/^When (?:a Small or larger|a) creature enters (?:the|a) square(?: of a signaling snare)?, (?:the snare makes a noise loud enough that it can be heard by all creatures in the range you designated|this flare shoots into the sky|nothing happens to the creature, but instead it causes a small, unobtrusive disruption to the terrain that allows the snare's creator or another creature who knows what to look for to determine whether a creature of the appropriate size entered the square)\.$/,
  (m)=>({trigger:'enter',alert:/noise/.test(m[0])?'noise':/flare/.test(m[0])?'flare':'mark'})],
 [/^The Tiny clockwork remains immobile and silent until a Small or larger creature enters the square beneath its perch, at which point it springs into action\.$/,()=>({trigger:'enter',alert:'noise'})],
 [/^It's activated once a creature moves adjacent to the square it sits in, at which point it leaps on the creature, scurrying about on its agile hind legs while it pounds on its instrument, riding the creature and raising a racket\.$/,()=>({trigger:'adjacent',alert:'noise'})],
];
const ground=[
 [/^The square with this snare, as well as three adjacent squares \(to form a (?:@Template\[square\|distance:10\]\{)?10-foot-by-10-foot area\}?\), become difficult terrain when the first creature enters the snare's square\.$/,()=>({trigger:'enter',aim:'corner',ground:{difficult:true}})],
 [/^The difficult terrain affects the creature's movement right away, including its movement into the triggering square, and it lasts for \[\[\/gmr (1d4) #rounds\]\]\{1d4 rounds\} after the snare is triggered\.$/,m=>({rounds:m[1]})],
 [/^When a creature enters the snare's square, it is plunged into an unnatural darkness for 1 minute\.$/,()=>({trigger:'enter',ground:{darkness:true},rounds:'10'})],
 [/^Light can't enter the square, any non-magical light sources within the square do not emanate any light, and magical light emanating from a spell of rank 2 or below is suppressed\.$/,()=>({})],
 [/^Those outside the area can't see directly into or through the darkness, and all adjacent squares are reduced to dim light\.$/,()=>({})],
];
const scattered=[
 [/^When the snare is triggered, it flings the caltrops into either the snare's square or a square adjacent to the snare\.$/,()=>({trigger:'enter',scatters:'caltrops'})],
 [/^You choose which square when you set up the snare\.$/,()=>({aim:'square'})],
 [/^If the caltrops scatter into the same square as a creature, that creature must attempt the Acrobatics check immediately\.$/,()=>({})],
 // Caltrops themselves, as an item.
 [/^You can scatter caltrops in an empty square adjacent to you with an Interact action\.$/,()=>({scattered:true,trigger:'enter'})],
 [/^The first creature that moves into that square must succeed at a @Check\[acrobatics\|dc:(\d+)\|name:Avoid Caltrops\|showDC:all\] check or take @Damage\[(1d4)\[(piercing)\]\] damage and (1) persistent (bleed) damage\.$/,
  m=>({skill:'acrobatics',dc:n(m[1]),damage:[{formula:m[2],type:m[3]}],persistent:{formula:m[4],type:m[5]}})],
 [/^A creature taking persistent bleed damage from caltrops takes a [-–](5)-foot penalty to its Speed\.$/,m=>({speedFt:-n(m[1])})],
 [/^Spending an Interact action to pluck the caltrops free reduces the DC to stop the bleeding\.$/,()=>({plucked:true})],
 [/^Once a creature takes damage from caltrops, enough are ruined that other creatures moving into the square are safe\.$/,()=>({ruinedBy:'damage'})],
];
/** A snare whose whole text is quiet, ground or scatter rows; else undefined.
 * @param {readonly string[]} list Sentences, flavor and unplayed ones removed.
 * @returns {Record<string,any>|undefined} */
export function readPlainSnare(list){
 for(const rows of [quiet,ground,scattered]){
  const facts={};
  if(!list.length||!list.every(s=>rows.some(([p,build])=>{const m=p.exec(s);if(m)Object.assign(facts,build(m));return !!m;})))continue;
  const {rounds,speedFt,plucked,persistent,ruinedBy,...rest}=facts;
  if(!rest.trigger||!!rest.ground!==!!rounds||!!rest.scatters!==(rest.aim==='square')||!!rest.scattered!==!!(rest.skill&&persistent&&speedFt&&plucked&&ruinedBy))return;
  const fell={damageMultiplier:1,conditions:[]},safe={damageMultiplier:0,conditions:[]};
  return {...rest,...(rounds?{ground:{...rest.ground,rounds}}:{}),
   ...(rest.scattered?{outcomes:{criticalSuccess:safe,success:safe,failure:fell,criticalFailure:fell},bleeds:{...persistent,speedPenaltyFt:speedFt,recoveryInteract:true}}:{})};
 }
}

/** Sentences of a snare that also asks for a save. `say` is what the save
 * reader sees instead; nothing when the sentence is fully read here. */
const forms=[
 [/^You affix a trip line or other trigger to a group of either stones or wooden stakes to strike a creature that enters the snare's square\.$/,()=>({say:"A creature that enters the snare's square activates it.",facts:{}})],
 [/^The first creature to enter the square must attempt a (@Check\[[^\]]*\]) save with the following effects\.$/,m=>({say:'The first creature to enter the square must attempt a '+m[1]+' save.',facts:{}})],
 [/^If you choose (stones), the snare deals (@Damage\[9d8\[bludgeoning\]\]) damage; if you choose (spikes), it deals @Damage\[9d8\[(piercing)\]\] damage\.$/,m=>({say:'The snare deals '+m[2]+' damage.',facts:{choices:[{name:m[1],damageType:'bludgeoning'},{name:m[3],damageType:m[4]}]}})],
 [/^When a creature enters its square,? the snare activates, causing the [a-z]+ to (?:let loose|spit) a (?:gout of fire in a )?@Template\[type:(line|cone)\|distance:(\d+)\](?: of frost)? in the direction from which the creature entered(?: the square)?\.$/,m=>({say:'When a creature enters its square, the snare activates.',facts:{area:{shape:m[1],feet:n(m[2])}}})],
 [/^Those within the (?:line|cone) take (@Damage\[[^\]]*\]\|options:area-damage\]) damage with a (@Check\[[^\]]*\]) save\.$/,m=>({say:'The creature takes '+m[1]+' damage with a '+m[2]+' save.',facts:{}})],
 [/^You determine the direction of the blast of water when crafting the snare\.$/,()=>({facts:{aim:'direction'}})],
 [/^When a creature enters the snare's square, a powerful blast of water deals (@Damage\[[^\]]*\]\]) damage to the creature and potentially pushes them\.$/,m=>({say:"When a creature enters the snare's square, it deals "+m[1]+' damage.',facts:{}})],
 [/^When an (incorporeal) creature enters its square, the device lets loose an ectoplasmic web that lashes around the creature's spectral form\.$/,m=>({say:'When a creature enters its square, it activates.',facts:{needs:m[1]}})],
 [/^You set this snare up in a @Template\[square\|distance:10\]\{10-foot-by-10-foot\} area\.$/,()=>({facts:{aim:'corner',wide:true}})],
 [/^The first creature with the (spirit) trait that steps into the area must attempt a (@Check\[[^\]]*\]) save\.$/,m=>({say:"The first creature that enters the snare's square must attempt a "+m[2]+' save.',facts:{needs:m[1]}})],
 [/^You create a snare that causes three 3rd-level moderate alchemical bombs of the same type to explode when a creature triggers the snare\.$/,()=>({say:"When a creature enters the snare's square, it activates.",facts:{bombs:3}})],
 [/^The target and all creatures in adjacent squares must attempt a (@Check\[[^\]]*\]) save, as the snare deals damage equal to three times the direct hit damage from one of the component bombs \(for example, 6d6 electricity damage from three moderate bottled lightnings\) with no splash damage or other effects\.$/,m=>({say:'The creature must attempt a '+m[1]+' save.',facts:{radiusFt:5}})],
 [/^After the initial trigger, the spines retract and protrude again repeatedly for 1 minute, forcing any creature that enters the space or ends its turn in the space to take damage from the spines \(attempting the same basic Reflex save\)\.$/,()=>({facts:{again:{seconds:60,on:['enter','end']}}})],
 [/^When a creature enters the square, the magnets and ropes deploy, weighing down the creature's weapons and limbs\.$/,()=>({say:'When a creature enters the square, it activates.',facts:{}})],
 [/^When a creature enters the snare's square, several strands of strong wires ending in jagged hooks latch onto it before hauling it to the ground\.$/,()=>({say:"When a creature enters the snare's square, it activates.",facts:{}})],
 [/^The first creature to enter the snare's square crushes the statuette, releasing an incorporeal figure of chilly mist that grabs at the triggering creature, dealing (@Damage\[[^\]]*\]\]) damage\.$/,m=>({say:"When the first creature enters the snare's square, it deals "+m[1]+' damage.',facts:{}})],
];
/** Explosive mines: anyone can prime one, and it lies in the open. */
const mine=[
 [/^When you Activate an explosive mine, you place it on the ground in a square within your reach, priming it to explode when a creature steps on that square\.$/,()=>({facts:{mine:true}})],
 [/^If you don't Conceal the mine, its position is obvious at a glance\.$/,()=>({facts:{}})],
 [/^Once activated, the mine is primed to explode when enough pressure is placed on the square where it's located\.$/,()=>({say:"When a creature enters the snare's square, it activates.",facts:{}})],
 [/^Once triggered, the mine explodes, dealing (@Damage\[[^\]]*\]\|options:area-damage\]) damage to any creatures in (?:a|an) (@Template\[type:emanation\|distance:\d+\]) with a (@Check\[[^\]]*\]) save\.$/,m=>({say:'Creatures in a '+m[2]+' take '+m[1]+' damage with a '+m[3]+' save.',facts:{}})],
];
/** Take every form out of a snare's paragraphs.
 * @param {string} s @returns {{say?:string,facts:Record<string,any>}|undefined} */
export function readForm(s){
 for(const [pattern,build] of [...forms,...mine]){const m=pattern.exec(s);if(m)return build(m);}
}
