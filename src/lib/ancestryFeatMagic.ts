import type {ImportedFeat,ProficiencyRank,SpellcasterProfile} from '../types/pf2e';
import {ancestryIdentity} from './ancestryFeatSlots';
import {heritageCantripOptions,resolveHeritageMagic,type HeritageMagicChoice} from './ancestryHeritageRules';
import {normalizeRulesName,lookupCompendiumSpell} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
import {hasNativeAncestryFeat,ownedFixedAncestrySource} from './ancestryAcquisition';
import {isDniCompendiumSpell} from './compendium/contentDni';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Tradition='arcane'|'divine'|'occult'|'primal';
// Published fixed-tradition, at-will cantrip acquisitions. Keep selection
// dependent grants out until the builder can record the required choices.
export const fixedAncestryCantrips=[
 {feat:'Icy Influence',sourceId:'feats:CNljtxbhWMEGrHVr',tradition:'primal',spell:'Frostbite'},
 {feat:"Storm's Lash",sourceId:'feats:bWyY9NtLU5wXr03y',tradition:'primal',spell:'Electric Arc'},
 {feat:'Primal Guidance',sourceId:'feats:d3RZo7V2lQNZ4bRv',tradition:'primal',spell:'Guidance'},
 {feat:'Appraiser’s Eye',sourceId:'feats:NgPNbMSlcuYOXZRW',tradition:'primal',spell:'Read Aura'},
 {"feat":"Mariner's Fire","sourceId":"feats:TmaxLWraJrvSQOkY","tradition":"primal","spell":"Ignition"},
 {"feat":"Undead Hunter","sourceId":"feats:gYfUa0h1Xp9r1GmT","tradition":"divine","spell":"Vitality Lash"},
] as const;
export const chosenAncestryCantrips=[
 {feat:'Awakened Magic',sourceId:'feats:LaThPZtOGJ1VTNxl',tradition:'primal'},
 {feat:'Pantheon Magic',sourceId:'feats:O8FRS2PI66r73fBZ',tradition:'divine'},
 {feat:'Dramatic Magic',sourceId:'feats:PjC2GPVLbtwypo39',tradition:'occult'},
 {feat:'Shrouded Magic',sourceId:'feats:gsDDw5KAb7qlPkms',tradition:'occult'},
 {feat:'Studious Magic',sourceId:'feats:jNDjLsqpq13RqzD4',tradition:'arcane'},
 {feat:'Open Mind',sourceId:'feats:mAAlean6DuWd3wDT',tradition:'occult'},
 {feat:'Touch of the Sea',sourceId:'feats:va2ftf1UpJ01LXVD',tradition:'primal',options:['Gale Blast','Spout']},
] as const;
export const ancestryMagicFeats=['Otherworldly Magic','First World Magic',...chosenAncestryCantrips.map(r=>r.feat)] as const;
export type AncestryMagicFeat=typeof ancestryMagicFeats[number];
export type AncestryMagicChoices=Partial<Record<AncestryMagicFeat,string>>;
export function ancestryFeatMagicTradition(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice):Tradition{
 const row=chosenAncestryCantrips.find(r=>r.feat===feat);
 if(row)return row.tradition;
 if(feat==='Otherworldly Magic')return 'arcane';
 const wellspring=heritage==='Wellspring Gnome'?resolveHeritageMagic(ancestry,heritage,heritageChoice):undefined;
 return wellspring?.required&&wellspring.complete?wellspring.tradition:'primal';
}
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 const row=chosenAncestryCantrips.find(r=>r.feat===feat);
 const options=heritageCantripOptions(ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice));
 return row&&'options' in row?options.filter(s=>row.options.some(n=>normalizeRulesName(n)===normalizeRulesName(s.n))):options;
}
export function ancestryFeatInnateCasters(feats:readonly ImportedFeat[],ancestry:string,heritage:string,choices:AncestryMagicChoices|undefined,heritageChoice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile[]{
 const profile=(feat:string,spell:string,tradition:Tradition):SpellcasterProfile=>{
   const attackBonus=level+Math.max(2,rank)+cha;
   return {name:feat+' (Innate)',tradition,castingType:'innate',ability:'cha',attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(spell,0,tradition,level,false,true)]};
 };
 const fixed=[{feat:'Moon May',spell:'Guidance'},{feat:'Virga May',spell:'Electric Arc'}]
   .filter(r=>ancestryIdentity(heritage)==='changeling'&&hasNativeAncestryFeat(feats,r.feat))
   .map(r=>profile(r.feat,r.spell,'occult'));
 for(const row of fixedAncestryCantrips){
   if(!ownedFixedAncestrySource(feats,level,row,revision))continue;
   const hit=lookupCompendiumSpell(row.spell);
   if(!hit||isDniCompendiumSpell(hit)||hit.fo||!(hit.r===0||hit.t.includes('cantrip')))continue;
   // A published fixed grant can be outside the normal tradition list.
   fixed.push(profile(row.feat,hit.n,row.tradition));
 }
 return [...fixed,...ancestryMagicFeats.flatMap(feat=>{
   const row=chosenAncestryCantrips.find(r=>r.feat===feat);
   if(row?!ownedFixedAncestrySource(feats,level,row,revision):!hasNativeAncestryFeat(feats,feat))return [];
   const tradition=ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice);
   const choice=ancestryFeatCantripOptions(feat,ancestry,heritage,heritageChoice).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choices?.[feat]??''));
   return choice?[profile(feat,choice.n,tradition)]:[];
 })];
}
