/** Pinned Divine Mysteries deities with single associated skills.
 * Keep deity identity and sanctification in the explicit advancement choice. */
export const CLERIC_DEDICATION_DEITIES = [
 {id:'deities:d56paSkcwvll2OhR',name:'Abadar',skill:'society',sanctification:['None','Holy','Unholy']},
 {id:'deities:QRkcFciCOmFoxF1B',name:'Asmodeus',skill:'deception',sanctification:['Unholy']},
 {id:'deities:AlL9GtlTldbqNoVm',name:'Calistria',skill:'deception',sanctification:['None','Holy','Unholy']},
 {id:'deities:v67fHklTZ6LoU54q',name:'Cayden Cailean',skill:'athletics',sanctification:['None','Holy']},
 {id:'deities:JgqH3BhuEuA4Zyqs',name:'Desna',skill:'acrobatics',sanctification:['None','Holy']},
 {id:'deities:mm1j6UbHqFCI8fwB',name:'Erastil',skill:'survival',sanctification:['None','Holy']},
 {id:'deities:swwwP7eVmlNuWTb7',name:'Gozreh',skill:'survival',sanctification:['None']},
 {id:'deities:eErEiVmBqltYXFJ6',name:'Iomedae',skill:'intimidation',sanctification:['Holy']},
 {id:'deities:qqqrbq4uCrelQvgH',name:'Irori',skill:'athletics',sanctification:['None','Holy','Unholy']},
 {id:'deities:9EKyWmjLUu42evxC',name:'Nethys',skill:'arcana',sanctification:['None','Holy','Unholy']},
 {id:'deities:QZD0u1jxwz0kj8uI',name:'Pharasma',skill:'medicine',sanctification:['None']},
 {id:'deities:BNycwu3I21dTh4D9',name:'Sarenrae',skill:'medicine',sanctification:['None','Holy']},
 {id:'deities:22n3N47sqbqbDxbp',name:'Urgathoa',skill:'intimidation',sanctification:['Unholy']},
] as const;

/** Rank-one deity spell grants, pinned to the archive spell identity.
 * Abadar's Illusory Object is DNI and intentionally excluded. */
export const CLERIC_DEDICATION_RANK_ONE:Readonly<Record<string,{name:string;sourceId:string;rank:1}>>={
 'deities:22n3N47sqbqbDxbp':{name:'Goblin Pox',sourceId:'spells:zJQnkKEKbJqGB3iB',rank:1},
 'deities:9EKyWmjLUu42evxC':{name:'Force Barrage',sourceId:'spells:gKKqvLohtrSJj3BM',rank:1},
 'deities:AlL9GtlTldbqNoVm':{name:'Charm',sourceId:'spells:vLA0q0WOK2YPuJs6',rank:1},
 'deities:BNycwu3I21dTh4D9':{name:'Breathe Fire',sourceId:'spells:y6rAdMK6EFlV6U0t',rank:1},
 'deities:JgqH3BhuEuA4Zyqs':{name:'Sleep',sourceId:'spells:o4lRVTwSxnOOn5vl',rank:1},
 'deities:QRkcFciCOmFoxF1B':{name:'Charm',sourceId:'spells:vLA0q0WOK2YPuJs6',rank:1},
 'deities:QZD0u1jxwz0kj8uI':{name:'Mindlink',sourceId:'spells:D442XMADp01qJ7Cs',rank:1},
 'deities:eErEiVmBqltYXFJ6':{name:'Sure Strike',sourceId:'spells:Gb7SeieEvd0pL2Eh',rank:1},
 'deities:mm1j6UbHqFCI8fwB':{name:'Sure Strike',sourceId:'spells:Gb7SeieEvd0pL2Eh',rank:1},
 'deities:qqqrbq4uCrelQvgH':{name:'Jump',sourceId:'spells:Q7QQ91vQtyi1Ux36',rank:1},
 'deities:swwwP7eVmlNuWTb7':{name:'Gust of Wind',sourceId:'spells:g8QqHpv2CWDwmIm1',rank:1},
 'deities:v67fHklTZ6LoU54q':{name:'Fleet Step',sourceId:'spells:aEM2cttJ2eYcLssW',rank:1},
};
