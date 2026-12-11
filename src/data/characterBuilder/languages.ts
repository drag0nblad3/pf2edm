/** Ordinary character cultural access declarations for the Inner Sea campaign.
 * Access is permission to spend a language choice, never a free language.
 * Regional languages are locally available; unusual exposure must be chosen.
 * This is a bounded campaign catalog, not a claim to enumerate every language. */
export const LANGUAGE_ACCESS = [
 {id:'kelesh',label:'Keleshite culture',languages:['Kelish']},
 {id:'varisia',label:'Varisian culture',languages:['Varisian']},
 {id:'realm-of-mammoth-lords',label:'Northern Kellid culture',languages:['Hallit']},
 {id:'osirion',label:'Osiriani culture',languages:['Osiriani']},
 {id:'vudra',label:'Vudrani culture',languages:['Vudrani']},
 {id:'linnorm-kingdoms',label:'Ulfen culture',languages:['Skald']},
 {id:'tian-xia',label:'Tian culture',languages:['Tien']},
 {id:'mwangi',label:'Mwangi culture',languages:['Mwangi']},
 {id:'cheliax',label:'Cheliax (Diabolic exposure)',languages:['Diabolic']},
 {id:'occult-exposure',label:'Occult study or upbringing (Aklo exposure)',languages:['Aklo']},
] as const;
export const COMMON_LANGUAGES=['Common','Draconic','Dwarven','Elven','Fey','Gnomish','Goblin','Halfling','Jotun','Kholo','Orcish','Sakvroth'] as const;
export const UNCOMMON_LANGUAGE_CHOICES=[...new Set([...LANGUAGE_ACCESS.flatMap(a=>a.languages),'Chthonian','Empyrean','Necril','Petran','Pyric','Sussuran','Thalassic','Utopian'])];
/** Common is Taldane in the Inner Sea setting. Do not spend two choices on it. */
export const languageIdentity=(value:string)=>{const key=value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');return key==='taldane'?'common':key;};
export function culturalLanguageOptions(access:readonly string[]=[]):string[]{
 return LANGUAGE_ACCESS.filter(a=>access.includes(a.id)).flatMap(a=>[...a.languages]);
}
