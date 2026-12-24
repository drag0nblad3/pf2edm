// Which equipment documents the catalog admits (user, 2026-12-24): all ORC
// content, and OGL content that ORC content neither replaces nor contradicts.
// DNI still applies afterwards, at runtime.
// Foundry renames a remastered item in place, so an OGL document is normally one
// that was never reprinted. The exceptions are listed here by source ID.

/** OGL item, then the ORC item that took over its effect. The breath potions,
 * feather tokens and Liar's Demise follow Foundry's Remaster Changes journal,
 * the rest matching text. */
export const replacedByOrc=new Map([
 ['qNIv0owESzOzo1s0','vPcDIowg3LAqZYAE'], // Black Dragon's Breath Potion (Young) -> Energy Breath Potion (Acid, Lesser)
 ['x04huvOBBXmExTDl','2VC7FLItVrFWNe4L'], // Black Dragon's Breath Potion (Adult) -> Energy Breath Potion (Acid, Moderate)
 ['LR7Ke2V8vHjQYBni','2JXUER4xY8s36HUv'], // Black Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Acid, Greater)
 ['TqX34x9CijryfrlM','3fSc2e5xRjJ7w4g3'], // Brass Dragon's Breath Potion (Young) -> Energy Breath Potion (Fire, Lesser)
 ['rOQlcAV4m8Zaebue','NqNwLeqto2isVWNL'], // Brass Dragon's Breath Potion (Adult) -> Energy Breath Potion (Fire, Moderate)
 ['idtIMGkFmIe958Et','KZbAqbt7qxJPPkii'], // Brass Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Fire, Greater)
 ['TzXNMv7tnFy1FYgg','xpVHMxLcwgXzL39e'], // Bronze Dragon's Breath Potion (Young) -> Energy Breath Potion (Electricity, Lesser)
 ['vXLZfi5iCSKb96tW','zQnidYCmLCBPfdii'], // Bronze Dragon's Breath Potion (Adult) -> Energy Breath Potion (Electricity, Moderate)
 ['lJTl2SuUaluMzPBl','ltILKAEnrZ8vKwY0'], // Bronze Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Electricity, Greater)
 ['vvgCQzWkScCzte7K','vPcDIowg3LAqZYAE'], // Green Dragon's Breath Potion (Young) -> Energy Breath Potion (Acid, Lesser)
 ['eV0owvv0lYQph0nn','2VC7FLItVrFWNe4L'], // Green Dragon's Breath Potion (Adult) -> Energy Breath Potion (Acid, Moderate)
 ['OJvCWeJPHEc7GpFG','2JXUER4xY8s36HUv'], // Green Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Acid, Greater)
 ['fkGHYeGVK6O2VW1s','3fSc2e5xRjJ7w4g3'], // Red Dragon's Breath Potion (Young) -> Energy Breath Potion (Fire, Lesser)
 ['Bn1o5foPq1kqZKf0','NqNwLeqto2isVWNL'], // Red Dragon's Breath Potion (Adult) -> Energy Breath Potion (Fire, Moderate)
 ['d2sU6nOtBdIVJMVI','KZbAqbt7qxJPPkii'], // Red Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Fire, Greater)
 ['LKwI47eeJC0Y4hGu','xRrMmFzpa0WU9uV4'], // Silver Dragon's Breath Potion (Young) -> Energy Breath Potion (Cold, Lesser)
 ['t9wFCiFkCRcSLtaG','WwWssHoEhyh7Yrrw'], // Silver Dragon's Breath Potion (Adult) -> Energy Breath Potion (Cold, Moderate)
 ['PW3H8TnouiLaTC8G','OiQDcUMrlrYXDgEf'], // Silver Dragon's Breath Potion (Wyrm) -> Energy Breath Potion (Cold, Greater)
 ['BUZ8yiAXgXH8otmM','Dn2KQgIeWNijaUzL'], // Feather Token (Chest) (Ammunition) -> Marvelous Miniature (Chest)
 ['RmVh6urcDFWrcLxq','3cWko20JPnjeoofV'], // Feather Token (Ladder) (Ammunition) -> Marvelous Miniature (Ladder)
 ['BbhoGheRSwcfQ5z2','WzsKbMMewXbf1nws'], // Feather Token (Swan Boat) (Ammunition) -> Marvelous Miniature (Boat)
 ['ChIhgRwtnhTukICY','vAEQsYQbOYmqfIc0'], // Liar's Demise -> Fraudslayer Oil
 ['6m9niDjhA6tBfp5x','L7FuscHIuzQ7FjnB'], // Staff of Power -> Staff of Arcane Might (Greater)
 ['nI9shR1EG3P09I8r','w2AxS7q8bjh77pp2'], // Staff of the Magi -> Staff of Arcane Might (Major)
 ['62vH66XLehPiRwwo','as84dZ5Hliru148n'], // Cassock of Devotion -> Devoted Vestments
 ['87IvbaQnkUOBgdD0','NARrXbTyQ2X6hA7e'], // Frost Brand -> Icicle
 ['9ZGkQo739t9utj37','kHLvz8icxAW9EAIj'], // Arrow-Catching Shield -> Lodestone Shield
 ['6cV9Kpwc7aiuhqbH','5lpBiEqrxiyj48JB'], // Necklace of Fireballs I -> Frozen Lava
 ['Zun8aKbODnBFeut6','bh3HJkgWC05VSXgs'], // Necklace of Fireballs II -> Frozen Lava of Blackpeak
 ['IufO3dNPhC1c2ZcL','QGgTedo2uMi6e9PR'], // Necklace of Fireballs III -> Frozen Lava of Pale Mountain
 ['Dr9b08JhDThUenF9','QGgTedo2uMi6e9PR'], // Necklace of Fireballs IV -> Frozen Lava of Pale Mountain
 ['hDO0vRS8r9K2Zw87','YS7LJSvooG7mfwH1'], // Necklace of Fireballs V -> Frozen Lava of Droskar's Crag
 ['ZZcIhgiKuptXRGyK','gJboDbIGscCvSlFc'], // Necklace of Fireballs VI -> Frozen Lava of Ka
 ['mOY0STwY5hx4UPCN','lvsQe0qLzhnWYqa0'], // Necklace of Fireballs VII -> Frozen Lava of Sakalayo
 ['MNBnZn0b80Q7yHJM','0HvjITehMdaFYUkb'], // Cloak of Elvenkind -> Cloak of Illusions
 ['ZelCRLDI6M5IfjAI','I0XiBnHFCXi64XiD'], // Cloak of Elvenkind (Greater) -> Cloak of Illusions (Greater)
 ['T00Xa9aDwHxd60Zh','amJW9azNUSJLmWGP'], // Boots of Elvenkind -> Arboreal Boots
 ['8NgA4PFFXZPZ9SSg','rRAx62TLPTZSiaLD'], // Boots of Elvenkind (Greater) -> Arboreal Boots (Greater)
 ['AdJgj7vVvNGvPIEj','h9sZfo6UmHIOU5wb'], // Mail of Luck -> Life-Saver Mail
 ['6wVWwpL9pYr3yQtt','bL7HnxNYGq6nTpgp'], // Rod of Wonder -> Madcap Top
 ['7utuH8VJjKEzKtNw','WOiCJSS2MicKCMVs'], // Belt of Giant Strength -> Bracers of Strength
 ['9IwSktj0Xj7A2Ruh','C3SwBSW8XzzBPDVT'], // Anklets of Alacrity -> Cloak of Swiftness
 ['hrG2w4IfF1QZhSzw','hjfoSyfsGSTLpPMr'], // Phylactery of Faithfulness (Greater) -> Headwrap of Wisdom
 ['cBKrXbxM02MlycpV','dvHvLFTbjnsE0xoN'], // Ring of Counterspells -> Countering Charm
 ['cTBmQgWUyf50x3dY','zXcCVIzDCq3P1pqT'], // Black Smear Poison -> Darkening Poison
 ['3TQ9oSETsOHcHRBF','IUZT7A6QZteLyHZI'], // Bravery Baldric (Restoration) -> Bravery Baldric (Healthful)
 ['byIihT9MMpTFvyYT','7ER2xl3PKcvaVqNI'], // Bravery Baldric (Restoration, Greater) -> Bravery Baldric (Greater Healthful)
 ['VSxLv1JRSo10waL0','VOmOhm3Rc3VUkIu0'], // Ghast Stiletto -> Ghoul Stiletto
 ['SQrkh42q3EYgygx8','Blo642O1qsgsvYEB'], // Dragontooth Club -> Dragontooth Leiomano
 ['4jZqYIyouoK7xe8u','ZsmASTxnrtZX9JDH'], // Dragonscale Staff -> Dragonscale Bo Staff
 ['r81OfbBRPTXi0Fwd','QoVy8KXGBMn0OZaO'], // Wyrm Claw -> Wyrm Spindle
 ['lSpoAPC5VeGcSoDG','MclG7HTygDNKH9Mk'], // Wyrm Claw (Greater) -> Wyrm Spindle (Greater)
 ['orChmPy2wJ6DWwHU','j2IDa7wVQdNrPnDl'], // Wyrm Claw (Major) -> Wyrm Spindle (Major)
 ['JnGeiRdprh1j0qnT','VrZiS4hVpzWk2p2z'], // Fearcracker -> Ghostcracker
 ['tO5zXmyoBsa0lIDd','YzHntHUBfw5MdZ9o'], // Bound Guardian -> Fauna Guardian
 ['QyzNxesxaSdPo3Pd','TIq0xuvRpIdPglsA'], // Alghollthu Lash -> Alghollthu Whip
 ['C35j9PXcyDdrTsat','Kmf5F06GucKhY6hK'], // Dragon Throat Scale -> Dragon Breath Scale
 ['RoySt3EKFgcicm7D','iZSGA67xqjk68PHm'], // Wand of Shattering Images -> Wand of Shocking Haze
 ['HuGZspUvJqR09Y8u','W8Vh7KTl3Ux7VYVU'], // Rod of Cancellation -> Cloth of Nullification
 ['atB2ewbcBMWvhjNT','dNrfbRe2S51q8Fja'], // Guiding Star -> Guiding Starknife
 ['R8ZmXOfbfrp54VVB','XQjGhnBWOIh1uB2w'], // Garrote Bolt -> Garrote Shot
 ['WvDbdESFJY6Be2u1','7tqSRAuOgqt3CFhM'], // Blackfinger Blight -> Astringent Venom
]);
/** OGL items whose main effect needs a rule that the remaster removed. */
export const removedRule=new Map([
 ['RtQwbPiJs2FRyfNE','spell-schools'], // Specialist's Ring
 ['FTTrNjLsSlrPvkLi','spell-schools'], // Specialist's Ring (Abjuration)
 ['nE12I5dTvJFPr9at','spell-schools'], // Specialist's Ring (Conjuration)
 ['nyLV5YVh90kYGaBd','spell-schools'], // Specialist's Ring (Divination)
 ['gKlxurDeLS95zuuY','spell-schools'], // Specialist's Ring (Enchantment)
 ['6MswPHUwvqPLtN5H','spell-schools'], // Specialist's Ring (Evocation)
 ['H44rJpMzx6JyoKoa','spell-schools'], // Specialist's Ring (Illusion)
 ['PjCowzEMV2aJnHkV','spell-schools'], // Specialist's Ring (Necromancy)
 ['Jt3q4i2FlRPZ14VV','spell-schools'], // Specialist's Ring (Transmutation)
 ['uZvIIfZ04Q0S8UBE','spell-schools'], // Festrem Mortu
 ['nv1OBtriMXhjQdmk','spell-schools'], // In the Shadows of Toil
 ['Wkh5rQx3IqInEKdT','alignment'], // Robe of the Archmagi
 ['7ynjS9llFg7tPMoj','alignment'], // Robe of the Archmagi (Greater)
 ['TmH7coBHz9pjoDvP','alignment'], // Lawbringer's Lasso
 ['NCE7g1U3q3RYwCY2','alignment'], // Hopeful
 ['znWf2DgWyElwzQwJ','alignment'], // Detector Stone
 ['z5u7z3zBHZcCxfyX','alignment'], // Busine of Divine Reinforcements
]);
/** Why a source document stays out of the catalog, or undefined when it is in.
 * @param {string} sourceId @param {string|undefined} license */
export function equipmentExclusion(sourceId,license){
 if(license==='ORC')return;
 if(license!=='OGL')return 'license';
 return replacedByOrc.has(sourceId)?'replaced-by-orc':removedRule.has(sourceId)?'removed-rule':undefined;
}
