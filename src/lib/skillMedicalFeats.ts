import type { CharacterSheet, ImportedFeat } from '../types/pf2e';

type MedicalActor = { level: number; feats?: ImportedFeat[]; specials?: string[]; className?: string; subclass?: string };
export function medicalFeat(actor: MedicalActor, name: string): boolean {
  return [...(actor.feats ?? []).map(f => f.name), ...(actor.specials ?? [])].some(n => n.trim().toLowerCase() === name.toLowerCase());
}
export function forensicMedicine(actor: MedicalActor): boolean {
  return /investigator/i.test(actor.className ?? '') &&
    (/forensic medicine/i.test(actor.subclass ?? '') || [...(actor.specials ?? []), ...(actor.feats ?? []).map(f => f.name)].some(s => /forensic medicine/i.test(s)));
}
/** Medic and Robust Health grant circumstance bonuses to HP regained; only the largest applies. */
export function medicalHealingBonus(medic: MedicalActor, patient: MedicalActor, dc: number, battle: boolean): number {
  const medicBonus = medicalFeat(medic, 'Medic Dedication') ? (dc >= 40 ? 15 : dc >= 30 ? 10 : dc >= 20 ? 5 : 0) : 0;
  const robust = medicalFeat(patient, 'Robust Health') ? patient.level : 0;
  const godless = medicalFeat(patient, 'Godless Healing') ? 5 : 0;
  return Math.max(medicBonus, robust) + godless + (battle && forensicMedicine(medic) ? medic.level : 0);
}
export function battleMedicineMinutes(medic: MedicalActor, patient: MedicalActor): number {
  return forensicMedicine(medic) || medicalFeat(patient,'Robust Health') || medicalFeat(patient,'Godless Healing') ? 60 : 1440;
}
/** Legacy entries without a deadline remain immune until daily preparations. */
export function battleMedicineImmune(used: string[], until: Record<string,number> | undefined, patientId: string, now: number): boolean {
  if (until?.[patientId] !== undefined) return now < until[patientId];
  return used.includes(patientId);
}
export function treatmentSkills(pc: CharacterSheet): ('medicine' | 'nature')[] {
  const result: ('medicine' | 'nature')[] = [];
  if ((pc.skills.medicine?.profRank ?? 0) >= 2) result.push('medicine');
  if ((pc.skills.nature?.profRank ?? 0) >= 2 && medicalFeat(pc,'Natural Medicine')) result.push('nature');
  return result;
}

/** The dedication's immunity override is one resource per medic, not per patient. */
export function medicOverrideMinutes(medic: MedicalActor, rank: number): number | undefined {
  if (!medicalFeat(medic,'Medic Dedication')) return undefined;
  return rank >= 6 ? 60 : 1440;
}
