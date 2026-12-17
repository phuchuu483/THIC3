import type {Product} from './shop-manager';
const coins = (price:number)=>price.toLocaleString('vi-VN')+' xu';
export function ProductPrice({original,sale}:Pick<Product,'original'|'sale'>){
  const discount = sale ? 100*(original-sale)/original : 0;
  return <div className="product-price">
    {sale!==null && <><del>{coins(original)}</del>
      <span>-{discount<0.1?'<0,1':discount>99.9?'>99,9':discount.toLocaleString('vi-VN',{maximumFractionDigits:1})}%</span></>}
    <strong>{coins(sale ?? original)}</strong>
  </div>;
}

