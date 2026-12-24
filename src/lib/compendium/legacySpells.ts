/** Legacy (OGL) spells whose effect an ORC spell took over. OGL content is
 * allowed unless ORC content replaces it (user, 2026-12-24), so these are not
 * offered in any spell list. A character who already has one keeps it, and a
 * feat whose text names one still grants it. Reviewed up to rank 4. */
const replaced=new Set([
 'spells:gISYsBFby1TiXfBt', // Acid Splash -> Caustic Blast
 'spells:atlgGNI1E1Ox3O3a', // Ghost Sound -> Figment
 'spells:gYjPm7YwGtEa1oxh', // Ray of Frost -> Frostbite
 'spells:r3NeUnsgt9mS03Sn', // Shocking Grasp -> Thunderstrike
 'spells:f8hRqLJaxBVhF1u0', // Acid Arrow -> Acid Grip
 'spells:rdTEF1hfAWbN58NE', // Enhance Victuals -> Cleanse Cuisine
 'spells:HRb2doyaLtaoCfi3', // Faerie Fire -> Revealing Light
 'spells:SnaLVgxZ9ryUFmUr', // Restoration -> Clear Mind and Sound Body
 'spells:Fq9yCbqI2RDt6Orw', // Spiritual Weapon -> Spiritual Armament
 'spells:tlcrVRqW1MSKJ5IC', // Phantasmal Killer -> Vision of Death
]);
export const isReplacedLegacySpell=(sourceId:string|undefined):boolean=>!!sourceId&&replaced.has(sourceId);
