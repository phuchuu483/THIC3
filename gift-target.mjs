// Gift options store a shop ID for one product, or a namespaced key for a live group.
export function productGroup(p){
 return p.category?'category:'+p.category:'kind:'+p.kind;
}
export function groupName(key){
 if(key.startsWith('category:'))return key.slice(9);
 return {'kind:game':'Trò chơi','kind:avatar':'Avatar','kind:item':'Vật phẩm'}[key]??'';
}
export function matchesTarget(target,p){
 return !target||target===p.id||target===productGroup(p);
}
export function discountLabel(g){
 const target=g.product&&(groupName(g.product)||g.title||'sản phẩm đã chọn');
 return 'Giảm '+g.percent+'%'+(target?' cho '+target:'');
}
