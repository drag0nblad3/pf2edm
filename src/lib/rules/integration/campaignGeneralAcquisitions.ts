import type { CampaignState, CharacterSheet } from '../../../types/pf2e';
import { exactGeneralFeat, generalFeatSlots } from '../../generalFeatSlots';
import { GENERAL_PILOT_SOURCES, INITIATIVE_PILOT_ROOT } from './reviewedGeneralPilotRegistry';
import { collectStampedFeatSources, featSelectionKey, type ReviewedFeatAcquisition } from './persistedFeatSources';
import type { ReviewedInitiativeAuthority } from './reviewedInitiativeReplacement';

/** Campaign-owned acquisition journal, written only by the actual builder
 * completion callback. A character import, sheet sourceLink, or encounter
 * checkpoint cannot mint this record. The offline game's local campaign
 * save/explicit device backup is the persistence trust boundary; this is
 * structural consistency and provenance, not cryptographic anti-tamper. */
export interface CampaignGeneralAcquisition {
 readonly version:1;
 readonly campaignId:string;
 readonly characterId:string;
 readonly className:string;
 readonly ancestry:string;
 readonly heritage:string;
 readonly approvals:readonly ReviewedFeatAcquisition[];
}
type CampaignScope=Pick<CampaignState,'id'|'roster'|'reviewedGeneralAcquisitions'>;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function validRecord(record:unknown,campaign:CampaignScope):record is CampaignGeneralAcquisition{
 if(!object(record)||record.version!==1||record.campaignId!==campaign.id||typeof record.characterId!=='string'||
    !Array.isArray(record.approvals)||!record.approvals.length||record.approvals.length>GENERAL_PILOT_SOURCES.length)return false;
 if(!Array.isArray(campaign.roster)||campaign.roster.some(c=>!object(c)))return false;
 const owners=campaign.roster.filter(c=>c.id===record.characterId);
 if(owners.length!==1)return false;
 const sheet=owners[0];
 if(sheet.source!=='builder'||sheet.className!==record.className||sheet.ancestry!==record.ancestry||
   sheet.heritage!==record.heritage||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20||
   !Array.isArray(sheet.generalFeatSourceChoices)||!Array.isArray(sheet.feats))return false;
 // Persisted JSON is untyped at this boundary; reject malformed elements
 // before the typed source-inventory collector can dereference them.
 if(sheet.generalFeatSourceChoices.some(c=>!object(c)||typeof c.documentId!=='string'||typeof c.slotLabel!=='string'||typeof c.revision!=='string')||
    sheet.feats.some(f=>!object(f)||typeof f.id!=='string'||typeof f.name!=='string'))return false;
 const choices=sheet.generalFeatSourceChoices;
 const slots=generalFeatSlots({level:sheet.level,ancestryName:sheet.ancestry,heritageName:sheet.heritage,selectedFeats:[]});
 const seenSlots=new Set<string>(),seenDocuments=new Set<string>();
 if(choices.length!==record.approvals.length)return false;
 const approvals:ReviewedFeatAcquisition[]=[];
 for(const raw of record.approvals){
   if(!object(raw)||typeof raw.documentId!=='string'||typeof raw.revision!=='string'||typeof raw.fingerprint!=='string'||
     typeof raw.acquisitionId!=='string'||typeof raw.selectionKey!=='string'||raw.ownerId!==sheet.id)return false;
   const source=GENERAL_PILOT_SOURCES.find(s=>s.documentId===raw.documentId);
   const reviewed=exactGeneralFeat(raw.documentId);
   if(!source||!reviewed||source.revision!==raw.revision||source.fingerprint!==raw.fingerprint||
      reviewed.revision!==source.revision||seenDocuments.has(source.documentId))return false;
   const matches=choices.filter(c=>c&&c.documentId===source.documentId&&c.revision===source.revision);
   if(matches.length!==1)return false;
   const choice=matches[0],slot=slots.find(s=>s.label===choice.slotLabel);
   if(!slot||reviewed.level>slot.level||seenSlots.has(slot.label))return false;
   const feats=sheet.feats.filter(f=>f.name===reviewed.name);
   if(feats.length!==1)return false;
   const feat=feats[0];
   if(feat.category!=='General'||feat.actions!==(source.documentId===INITIATIVE_PILOT_ROOT.source.id?'passive':'reaction')||
     feat.level!==slot.level||feat.slot!==slot.label||feat.sourceBook!==reviewed.sourceBook||
     sheet.feats.filter(f=>f.slot===slot.label).length!==1||
     featSelectionKey(feat)!==raw.selectionKey||
     raw.acquisitionId!==JSON.stringify([sheet.id,'general-slot',slot.label,source.documentId]))return false;
   seenSlots.add(slot.label);seenDocuments.add(source.documentId);
   approvals.push({documentId:source.documentId,revision:source.revision,fingerprint:source.fingerprint,
     ownerId:sheet.id,acquisitionId:raw.acquisitionId,selectionKey:raw.selectionKey});
 }
 const stamped=collectStampedFeatSources(sheet,approvals);
 return !stamped.issues.length&&stamped.sources.length===approvals.length;
}
/** Revalidate after every roster change and load; removed or invalid records
 * are discarded, never recreated from a saved feat hint. Duplicate owner
 * records are rejected together. Legacy campaigns simply have no journal. */
export function validCampaignGeneralAcquisitions(campaign:CampaignScope):CampaignGeneralAcquisition[]{
 const raw:unknown=campaign.reviewedGeneralAcquisitions;
 if(!Array.isArray(raw))return [];
 return raw.filter((r):r is CampaignGeneralAcquisition=>validRecord(r,campaign)&&
   raw.filter(x=>object(x)&&x.characterId===r.characterId).length===1);
}
/** The caller is the trusted builder completion, not an import path.
 * The character must already have been added to this campaign roster. */
export function recordGeneralCreation(campaign:CampaignScope,sheet:CharacterSheet,
 approvals:readonly ReviewedFeatAcquisition[]):CampaignGeneralAcquisition[]{
 const current=validCampaignGeneralAcquisitions(campaign);
 if(!approvals.length||current.some(r=>r.characterId===sheet.id))return current;
 const candidate:CampaignGeneralAcquisition={version:1,campaignId:campaign.id,characterId:sheet.id,
   className:sheet.className,ancestry:sheet.ancestry,heritage:sheet.heritage,
   approvals:approvals.map(a=>({...a}))};
 return validRecord(candidate,campaign)?[...current,candidate]:current;
}
/** Rehydrate authority only from the separately retained campaign journal
 * and the current actual roster. The reviewed root is code-owned, never
 * supplied by a save, import, journal entry or raw compiler report. */
export function campaignInitiativeAuthority(campaign:CampaignScope,party:readonly CharacterSheet[]):ReviewedInitiativeAuthority[]{
 if(!Array.isArray(party)||party.some(p=>!object(p)))return [];
 const current=validCampaignGeneralAcquisitions(campaign);
 return current.filter(r=>r.approvals.some(a=>a.documentId===INITIATIVE_PILOT_ROOT.source.id)&&
   party.filter(p=>p.id===r.characterId).length===1&&
   validRecord(r,{...campaign,roster:party.filter(p=>p.id===r.characterId)}))
   .map(r=>({characterId:r.characterId,approvals:r.approvals,root:INITIATIVE_PILOT_ROOT}));
}
