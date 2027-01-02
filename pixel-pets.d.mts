export type Fighter={spirit?:string;id:string;name:string;sheet:string;team:'classic'|'ninja'|'fusion'|'solo'|'yokai'|'friends'|'founders'|'kaiju';skill:string;color:string}
export const fighters:readonly Fighter[]
export type Skin={id:string;owner:string;name:string;title:string;row:number;requires:string[]}
export const skins:readonly Skin[]
export function missingSkinRequirement(id:string,owns:(id:string)=>unknown):string|undefined
export function petCardName(id:string):string|undefined
export function petCardRequirement(id:string,owns:(id:string)=>unknown):string|undefined
export function petCardNote(id:string,text:string):string

export function canDuel(a:Fighter,b:Fighter):boolean
