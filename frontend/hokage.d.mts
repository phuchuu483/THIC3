import type {Fighter} from '../pixel-pets.mjs'
export type HokageMember={fighter:Fighter;row:number;lane:number;cycle:(shown:number)=>boolean}
export function mountHokage(root:HTMLElement,members:()=>HokageMember[],signal:AbortSignal,reduced:boolean,quality:number):Promise<void>
export function previewHokage(c:CanvasRenderingContext2D,sheet:string,row:number,mode:string):Promise<(t:number)=>void>
