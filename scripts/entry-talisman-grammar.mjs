// Closed grammar for talismans that take an action to activate.
const preciousMetals=['adamantine','cold-iron','dawnsilver','silver'];
/** @param {string} line One normalized sentence. @returns {any[]|undefined} */
export function talismanEffects(line){
 const swim=/^when you activate [a-z' ]+, for 1 minute you gain a swim speed equal to (half )?your land speed$/.exec(line);
 // "adamantine, cold iron, or dawnsilver": the player selects one.
 const metal=/^when you activate the alloy orb ?, select ([a-z ,]+)$/.exec(line),options=metal?.[1].split(/,? or |, /).map(name=>name.replace(' ','-'));
 if(options)return options.length>1&&options.every(id=>preciousMetals.includes(id))?[{id:'material',type:'weapon.material',data:{options,seconds:0}}]:undefined;
 return swim?[{id:'movement',type:'talisman.movement',data:{target:'wearer',mode:'swim',landSpeedShare:swim[1]?0.5:1,seconds:60}}]:undefined;
}
/** Sentences that complete an action already read.
 * @param {string} line @param {any} effect @returns {boolean} */
export function talismanRider(line,effect){
 if(effect?.type!=='weapon.material')return false;
 if(line==='the affixed weapon functions as the chosen material for 1 minute, suppressing its original material'&&!effect.data.seconds){effect.data.seconds=60;return true;}
 const level=/^this orb (?:only )?works on weapons of (?:([1-9][0-9]?)th level or lower|any level)$/.exec(line);
 if(!level||effect.data.maxWeaponLevel!==undefined)return false;
 effect.data.maxWeaponLevel=level[1]?Number(level[1]):null;
 return true;
}
/** The skill a Requirements line asks its user to be trained in.
 * @param {string} text @returns {string|undefined} */
export const trainedRequirement=text=>/^you(?:'re| are) trained in (acrobatics|athletics|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery|arcana|crafting)$/
 .exec(text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,''))?.[1];
