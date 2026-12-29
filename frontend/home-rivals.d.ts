export type SkinControls={classicNames?:string[];rows:number[];forms:number[][];cycle:(index:number,shown?:number)=>boolean;update?:()=>void;spirit?:(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,time:number)=>void}
export function mountRivals(root: HTMLDivElement, enabled: boolean, signal: AbortSignal, overControl: (x:number,y:number)=>boolean, team: 'classic' | 'ninja' | 'fusion' | 'solo',rows:number[],controls?:SkinControls): Promise<void>
export function soloAtlas(team:string,sheet:string,row:number):Promise<HTMLCanvasElement>
export type FormChange={advance:(seconds:number)=>boolean;draw:(ctx:CanvasRenderingContext2D,size:number)=>void}
export function soloChange(sheet:string,choice:number,from:HTMLCanvasElement,to:HTMLCanvasElement,commit:()=>void):FormChange
