import {HALLOWEEN} from './halloween';
import type {ThemeChoice} from './types';

// Scene numbers are persisted by Theme Studio. Uploaded scenes are URL strings.
export function festival(scene?:ThemeChoice['scene']){
  if(scene===6)return 'christmas';
  if(scene===HALLOWEEN)return 'halloween';
  return undefined;
}
