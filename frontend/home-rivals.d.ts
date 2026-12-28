export type SkinControls={rows:number[];cycle:(index:number)=>boolean;update?:()=>void}
export function mountRivals(root: HTMLDivElement, enabled: boolean, signal: AbortSignal, overControl: (x:number,y:number)=>boolean, team: 'classic' | 'ninja' | 'fusion' | 'solo',rows:number[],controls?:SkinControls): Promise<void>
export function soloAtlas(team:string,sheet:string,row:number):Promise<HTMLCanvasElement>
export type FormChange={advance:(seconds:number)=>boolean;draw:(ctx:CanvasRenderingContext2D,size:number)=>void}
export function soloChange(sheet:string,choice:number,from:HTMLCanvasElement,to:HTMLCanvasElement,commit:()=>void):FormChange
