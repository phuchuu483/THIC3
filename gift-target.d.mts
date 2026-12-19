type Item={id:string;kind:string;category:string};
export function productGroup(p:Item):string;
export function groupName(key:string):string;
export function matchesTarget(target:string|null,p:Item):boolean;
export function discountLabel(g:{percent:number;product:string|null;title:string|null}):string;
