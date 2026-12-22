// Closed grammar for talismans affixed to armor and activated as an action.
/** @param {string} line One normalized sentence. @returns {any[]|undefined} */
export function talismanEffects(line){
 const swim=/^when you activate [a-z' ]+, for 1 minute you gain a swim speed equal to (half )?your land speed$/.exec(line);
 return swim?[{id:'movement',type:'talisman.movement',data:{target:'wearer',mode:'swim',landSpeedShare:swim[1]?0.5:1,seconds:60}}]:undefined;
}
/** The skill a Requirements line asks its user to be trained in.
 * @param {string} text @returns {string|undefined} */
export const trainedRequirement=text=>/^you(?:'re| are) trained in (acrobatics|athletics|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery|arcana|crafting)$/
 .exec(text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,''))?.[1];
