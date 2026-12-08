import type { CampaignState } from '../../../types/pf2e';
import { campaignDefinition, STARSTONE_CAMPAIGN_ID } from '../definitions';

/** Authored relationship rewards apply only to Starstone playthroughs. */
export function starstoneSessionNpcTies(campaign: CampaignState, sessionNumber: number, sessionFlags: string[]): string[] {
  if (campaignDefinition(campaign.campaignDefinitionId).id !== STARSTONE_CAMPAIGN_ID) return [];
  const ties: string[] = [];
  if (
    sessionFlags.includes('valsin_impressed') ||
    sessionFlags.includes('s3_vexen_captured') ||
    sessionFlags.includes('s3_watch_warrant') ||
    sessionNumber === 1
  ) {
    ties.push('Venture-Captain Ambrus Valsin (Friendly)');
  }
  if (sessionFlags.includes('masters_tactics_boon') || sessionFlags.includes('sparring_trial_won')) {
    ties.push('Master Marcos Farabellus (Impressed)');
  }
  if (sessionFlags.includes('kreighton_bypass_rubbing')) {
    ties.push('Master Kreighton Shaine (Friendly)');
  }
  if (
    sessionFlags.includes('tessa_vault_key') ||
    sessionFlags.includes('tessa_scholar_bond') ||
    sessionFlags.includes('s2_cellar_climax_won') ||
    sessionFlags.includes('s3_ledger_intact') ||
    sessionFlags.includes('s3_vault_cipher_known') ||
    sessionFlags.includes('s4_stake_preserved')
  ) {
    ties.push('Archivist Tessa Vane (Friendly)');
  }
  if (
    sessionFlags.includes('secret_stair_discovered') ||
    sessionFlags.includes('s2_bonds_burned') ||
    sessionFlags.includes('s2_bonds_split') ||
    sessionFlags.includes('s2_lantern_key_gained') ||
    sessionFlags.includes('s4_dalen_loyal')
  ) {
    ties.push('Scout Dalen Korr (Helpful)');
  }
  if (sessionFlags.includes('s2_calisro_ally') || sessionFlags.includes('s3_diobel_ship_named') || sessionFlags.includes('s4_act1_complete')) {
    ties.push('Venture-Captain Calisro Benarry (Friendly)');
  }
  if (sessionFlags.includes('s2_lantern_ward_known')) {
    ties.push('Master Sorrina Westyr (Friendly)');
  }
  if (sessionFlags.includes('s2_milo_forgiven') || sessionFlags.includes('s2_milo_tribunal') || sessionFlags.includes('s2_milo_spotter')) {
    ties.push('Courier Milo Fenwick (Grateful)');
  }
  if (sessionFlags.includes('s3_floorplan_secured')) {
    ties.push('Puddles Dockfolk & Barge-Pilots (Friendly)');
  }
  if (sessionFlags.includes('s4_caravan_guild_ally') || sessionFlags.includes('s4_caravan_ambush_cleared')) {
    ties.push('Kortos Pilgrim Caravan Guild (Grateful)');
  }
  if (sessionFlags.includes('s8_admiralty_tribunal') || sessionFlags.includes('s8_mole_named_kest')) {
    ties.push('Escadar Naval Signal Corps (Friendly)');
  }
  if (sessionFlags.includes('s8_stella_fane_advance_warning') || sessionFlags.includes('s9_foundry_climax_won')) {
    ties.push('Venture-Captain Stella Fane (Helpful)');
  }
  if (sessionFlags.includes('s9_bruga_dampener_funded') || sessionFlags.includes('s9_bruga_trust_earned')) {
    ties.push('Master Artificer Bruga Flintgear (Helpful)');
  }
  if (
    sessionFlags.includes('s13_spire_climax_won') ||
    sessionFlags.includes('s13_norden_ward_blessing') ||
    sessionFlags.includes('s16_pillars_climax_won')
  ) {
    ties.push('Venture-Captain Norden Balentiir (Helpful)');
  }
  if (
    sessionFlags.includes('s13_colonnade_mandate') ||
    sessionFlags.includes('s13_spire_archive_linked') ||
    sessionFlags.includes('s16_osirian_ward_pact')
  ) {
    ties.push('High Sun-Scholar Nefreti (Friendly)');
  }
  if (sessionFlags.includes('s17_breakwater_climax_won') || sessionFlags.includes('s20_fleet_recall_ordered')) {
    ties.push('Venture-Captain Calisro Benarry (Helpful)');
  }
  if (sessionFlags.includes('s18_failsafe_codex_recovered') || sessionFlags.includes('s20_absalom_vault_reinforced')) {
    ties.push('Master Sorrina Westyr (Helpful)');
  }
  if (sessionFlags.includes('s19_prime_cipher_claimed')) {
    ties.push('Master Kreighton Shaine (Helpful)');
  }
  if (sessionFlags.includes('s18_failsafe_codex_recovered')) {
    ties.push('Field-Archivist Lyra Morn (Grateful)');
  }
  if (
    sessionFlags.includes('s21_vault_of_keys_saved') ||
    sessionFlags.includes('s21_lodge_militia_mobilized') ||
    sessionFlags.includes('s26_first_age_echo_defeated')
  ) {
    ties.push('Venture-Captain Ambrus Valsin (Helpful)');
  }
  if (sessionFlags.includes('s21_vault_of_keys_saved') || sessionFlags.includes('s22_boon_swords_vanguard')) {
    ties.push('Master Marcos Farabellus (Helpful)');
  }
  if (sessionFlags.includes('s22_boon_scrolls_foresight')) {
    ties.push('Master Kreighton Shaine (Helpful)');
  }
  if (sessionFlags.includes('s23_planar_anchors_secured') || sessionFlags.includes('s22_boon_spells_aegis')) {
    ties.push('Master Sorrina Westyr (Helpful)');
  }
  if (sessionFlags.includes('s26_first_age_echo_defeated')) {
    ties.push('Archivist Tessa Vane (Helpful)');
  }
  if (
    sessionFlags.includes('s24_starstone_chasm_opened') ||
    sessionFlags.includes('s25_subcathedral_secured') ||
    sessionFlags.includes('s26_first_age_echo_defeated')
  ) {
    ties.push('The Decemvirate (Helpful)');
  }
  return ties;
}
