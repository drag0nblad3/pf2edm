import type {Dispatch,SetStateAction} from 'react';
import type {CharacterBuilderDraft} from '../lib/characterBuilderDraft';
import {FIGHTER_WEAPON_GROUPS,isFighterWeaponGroup} from '../lib/pf2eClassProgression';
export function FighterWeaponMasteryField({draft,setDraft}:{draft:CharacterBuilderDraft;setDraft:Dispatch<SetStateAction<CharacterBuilderDraft>>}){
 return <>{draft.className === 'Fighter' && draft.level >= 5 && (
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1" htmlFor="fighter-weapon-group">Fighter Weapon Mastery — choose one group</label>
                  <select id="fighter-weapon-group" value={draft.fighterWeaponGroup ?? ''}
                    onChange={(e) => { const group = e.target.value; if (isFighterWeaponGroup(group)) setDraft(prev => ({...prev, fighterWeaponGroup: group})); }}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="" disabled>Choose a group</option>
                    {FIGHTER_WEAPON_GROUPS.map(group => <option key={group} value={group}>{group}</option>)}
                  </select>
                  <p className="text-xs text-[#B4BAC6] mt-1">Applies to this group only, even when your equipped weapon changes.</p>
                </div>
              )}</>;
}
