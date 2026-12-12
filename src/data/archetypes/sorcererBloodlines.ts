import type {DedicationOption} from './dedications';

export const SORCERER_BLOODLINES: DedicationOption[] = [
  { name: 'Aberrant', skills: ['intimidation', 'occultism'], tradition: 'occult' },
  { name: 'Angelic', skills: ['diplomacy', 'religion'], tradition: 'divine' },
  { name: 'Demonic', skills: ['intimidation', 'religion'], tradition: 'divine' },
  { name: 'Diabolic', skills: ['deception', 'religion'], tradition: 'divine' },
  { name: 'Draconic (Arcane)', skills: ['intimidation','arcana'], tradition:'arcane' },
  { name: 'Draconic (Divine)', skills: ['intimidation','religion'], tradition:'divine' },
  { name: 'Draconic (Occult)', skills: ['intimidation','occultism'], tradition:'occult' },
  { name: 'Draconic (Primal)', skills: ['intimidation','nature'], tradition:'primal' },
  { name: 'Elemental', skills: ['intimidation', 'nature'], tradition: 'primal' },
  { name: 'Fey', skills: ['deception', 'nature'], tradition: 'primal' },
  { name: 'Hag', skills: ['deception', 'occultism'], tradition: 'occult' },
  { name: 'Imperial', skills: ['arcana', 'society'], tradition: 'arcane' },
  { name: 'Undead', skills: ['intimidation', 'religion'], tradition: 'divine' },
  { name: 'Aesir', skills: ['intimidation', 'religion'], tradition: 'divine' },
];
