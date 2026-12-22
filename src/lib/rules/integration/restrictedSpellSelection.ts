import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import type {RestrictedSpellSelection} from './reviewedRestrictedSpellAcquisition';
import {clericDeityBenefits} from './clericDomains';
import {CHAMPION_DEITIES} from '../progression/championDeity';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';

type DraftContext=Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'>;
export interface RestrictedSpellSelectionOption {
 readonly key:string;
 readonly label:string;
 readonly detail:string;
 readonly selection:RestrictedSpellSelection;
}
/** A selection is a request for review, never an acquisition or access grant. */
export function restrictedSpellSelectionOptions(draft:DraftContext):RestrictedSpellSelectionOption[]{
 if(!Number.isSafeInteger(draft.level)||draft.level<1||draft.level>5)return [];
 if(draft.className==='Wizard'){
  return catalog.schools.filter(s=>s.name===draft.subclassName&&s.curriculum!==null).map(s=>({
   key:JSON.stringify([catalog.revision,'curriculum',s.id]),
   label:s.name,detail:'One restricted prepared slot per spell rank and a curriculum cantrip; existing spellbook only.',
   selection:{kind:'curriculum',schoolId:s.id,revision:catalog.revision}
  }));
 }
 if(draft.className==='Cleric'&&['Warpriest','Cloistered Cleric'].includes(draft.subclassName)){
  // A deity whose benefits can't be bound yet (two skills, uncatalogued weapon) is not offered.
  return CHAMPION_DEITIES.filter(d=>clericDeityBenefits(d.id)).flatMap(d=>d.font.filter((c):c is 'heal'|'harm'=>c==='heal'||c==='harm').map(choice=>({
   key:JSON.stringify([catalog.revision,'font',d.id,choice]),label:d.name+' — '+(choice==='heal'?'Heal':'Harm'),
   detail:'Permanent Divine Font choice; separate restricted slots at your highest cleric spell rank.',
   selection:{kind:'font',deityId:d.id,choice,revision:catalog.revision}
  })));
 }
 return [];
}
/** Scope UI selection to the current draft context. Any class, subclass or
 * level change requires a new explicit confirmation. No default selection. */
export function restrictedSpellSelectionScope(draft:DraftContext):string{
 return JSON.stringify([draft.className,draft.subclassName,draft.level,catalog.revision]);
}
export interface RestrictedSpellSelectionToken {readonly scope:string;readonly key:string}
export function resolveRestrictedSpellSelection(draft:DraftContext,token:RestrictedSpellSelectionToken|undefined):RestrictedSpellSelection|undefined{
 if(!token||token.scope!==restrictedSpellSelectionScope(draft))return;
 const matches=restrictedSpellSelectionOptions(draft).filter(o=>o.key===token.key);
 return matches.length===1?{...matches[0].selection}:undefined;
}
