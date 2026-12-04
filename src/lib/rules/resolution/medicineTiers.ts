/** Shared proficiency thresholds for Treat Wounds and Battle Medicine. */
export function medicineChoices(rank:number){return [{dc:15,bonus:0,rank:2},{dc:20,bonus:10,rank:4},{dc:30,bonus:30,rank:6},{dc:40,bonus:50,rank:8}].filter(t=>rank>=t.rank);}
