/** Leaf-only ids of the actions that heritages and ancestry feats give, so that
 * conditions, Strikes and the board can name them without an import cycle. */
export const TAIL_TOXIN_READY='Tail Toxin';
export const HAT_CONJURED='Gamtu Hat';
/** What whoever wears that hat can do with it. */
export const HAT_TRICK='feats:rLP6gkn74KxjqUz6:hat-trick';
/** Ankle Bite. */
/** Tip the Scales, answered right after its owner Escapes. */
export const ESCAPE_ANSWER='feats:Dc5hLCC2qxCDWjX5';
export const GRABBED_ANSWER='feats:PncXj46fgSwTWRl6';
/** Class and archetype feats that answer something that just happened (answeringActions.ts). */
export const CLAW_SNAG='feats:H318YDsDaFomRrjn';
export const TALON_SWEEP='feats:gVx6ZbeNBhxdGECB';
export const TIKLING_TWIRL='feats:ILJBC1tFusaHVYQI';
export const FIGHT_OR_FLIGHT='feats:SVcaYXIj8rmvg096';
export const DISARMING_BLOCK='feats:dSSwRyuhKTq1VubX';
export const DRIVE_BACK='feats:X6nwiA2uJ2UQIOKB';
export const DISARMING_INTERCEPT='feats:HoDs90589eYQwcre';
/** Actions a heritage gives. No feat stands for them, so the board lists them from here. */
export const heritageActions=[
 {id:'actions:hFRHPBj6wjAayNtW',ancestry:'Halfling',heritage:'Jinxed Halfling',name:'Jinx',actions:2,traits:['curse','occult'],
  summary:'Once per day, curse a creature you can see within 30 feet: Will save against your class DC or spell DC, or clumsy 1 for 1 minute (clumsy 2 on a critical failure).'},
 {id:'actions:ev8OHpBO3xq3Zt08',ancestry:'Kobold',heritage:'Venomtail Kobold',name:'Tail Toxin',actions:1,traits:['kobold','poison'],
  summary:'Once per day, envenom a piercing or slashing weapon you wield. If your next Strike with it before the end of your next turn hits, it deals persistent poison damage equal to your level.'},
 {id:'heritages:XeXWsvcWU3Zaj5WC',ancestry:'Gnome',heritage:'Chameleon Gnome',name:'Chameleon Colors',actions:1,traits:[],
  summary:'Shift your colors to match your surroundings: +2 circumstance bonus to Stealth checks until your surroundings change.'},
] as const;
