import type {Question} from './frontend/types';
export function choiceCount(q:Question):number;
export function decodeChoice(q:Question,index:number):number[];
export function encodeChoice(q:Question,values:number[]):number;
export function fixedColumns(spec:NonNullable<Question['interaction']>):number[]|null;
