import type {ThemeChoice} from './types';

// Persisted scene IDs in Theme Studio. Custom uploads do not inherit a built-in skin.
const packs=['spring','summer','autumn','winter','tet','moon','christmas','halloween','orbit','reef','castle','dino'] as const;
export function skin(scene?:ThemeChoice['scene']){
  return typeof scene==='number'?packs[scene]:undefined;
}
export function kit(scene?:ThemeChoice['scene']){
  return scene===6||scene===7?undefined:skin(scene);
}
// Only the two original holidays change navigation and lesson counts.
export function festival(scene?:ThemeChoice['scene']){
  return scene===6||scene===7?skin(scene):undefined;
}
