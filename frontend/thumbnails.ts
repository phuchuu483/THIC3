import {portraitUrl} from './sage-assets'
// Keep product URLs and badge identifiers unchanged in storage.
const friends:Record<string,string>={
  '/assets/pet-doraemon.webp':'/assets/friend-doraemon.webp?v=closet2',
  '/assets/pet-nobita.webp':'/assets/friend-nobita.webp?v=closet2',
}
const thumbnails:Record<string,string>={
  '/assets/hv-avatar.png':'/assets/opt-hv-avatar-original-f6db7f5876d2.webp',
  '/assets/hv-badge-coin-collector.png':'/assets/opt-hv-badge-coin-collector-original-9a2d4dac1329.webp',
  '/assets/hv-badge-effort.png':'/assets/opt-hv-badge-effort-original-d927539f4a24.webp',
  '/assets/hv-badge-excellent.png':'/assets/opt-hv-badge-excellent-original-95dfed1ef700.webp',
  '/assets/hv-badge-inbound.png':'/assets/opt-hv-badge-inbound-original-7d9079e0790f.webp',
  '/assets/hv-badge-inventory.png':'/assets/opt-hv-badge-inventory-original-7e85e7744491.webp',
  '/assets/hv-badge-racking.png':'/assets/opt-hv-badge-racking-original-a5a6c28853dc.webp',
  '/assets/hv-badge-stocktake.png':'/assets/opt-hv-badge-stocktake-original-d81352023b34.webp',
  '/assets/hv-badge-streak.png':'/assets/opt-hv-badge-streak-original-0c23c5f5cdf4.webp',
  '/assets/hv-book.png':'/assets/opt-hv-book-original-dbd2e8a583a8.webp',
  '/assets/hv-clock.png':'/assets/opt-hv-clock-original-ec5158fb4f11.webp',
  '/assets/hv-coins.png':'/assets/opt-hv-coins-original-b9f2e5e0a66b.webp',
  '/assets/hv-ic3-conversion.png':'/assets/opt-hv-ic3-conversion-original-379f70c66731.webp',
  '/assets/hv-ic3-puzzle.png':'/assets/opt-hv-ic3-puzzle-original-5aae4916b388.webp',
  '/assets/hv-rank-1.png':'/assets/opt-hv-rank-1-original-9cc6ae0ed588.webp',
  '/assets/hv-rank-2.png':'/assets/opt-hv-rank-2-original-c8553b38ed16.webp',
  '/assets/hv-rank-3.png':'/assets/opt-hv-rank-3-original-ea9d75d1f642.webp',
  '/assets/warehouse-docks.webp':'/assets/opt-warehouse-docks-web-2776a6689ea7.webp',
  '/assets/theme-scenes.webp':'/assets/opt-theme-scenes-web-ba393a9f5974.webp',
  '/assets/theme-winter.webp':'/assets/opt-theme-winter-web-db8acbc38a75.webp',
  '/assets/theme-spring.webp':'/assets/opt-theme-spring-web-111b3cf472ae.webp',
  '/assets/theme-summer.webp':'/assets/opt-theme-summer-web-34406605b369.webp',
  '/assets/theme-autumn.webp':'/assets/opt-theme-autumn-web-ff3788080316.webp',
  '/assets/hv-warehouse.webp':'/assets/opt-hv-warehouse-web-cbcaa964c3f5.webp',
  '/assets/hv-lab.webp':'/assets/opt-hv-lab-web-e7202521ca60.webp',
  '/assets/hv-warehouse-cover.webp':'/assets/opt-hv-warehouse-cover-web-75de115b3656.webp',
  '/assets/hv-list-logistics.webp':'/assets/opt-hv-list-logistics-web-197d2c2f4a00.webp',
  '/assets/hv-catalog-logistics.webp':'/assets/opt-hv-catalog-logistics-web-4ae6880ca1f8.webp',
  '/assets/hv-ic3.webp':'/assets/opt-hv-ic3-web-36c8b2bfa6ef.webp',
  '/assets/notice-postcat.png':'/assets/opt-notice-postcat-web-c8abf76db14d.webp',
  '/assets/admin-profile-avatar.png':'/assets/opt-admin-profile-avatar-web-1a778971b293.webp',
  '/assets/admin-daylight.jpg':'/assets/opt-admin-daylight-web-9af6a94431b8.webp',
  '/assets/admin-warehouse.jpg':'/assets/opt-admin-warehouse-web-c9add5a18b8a.webp',
  '/assets/hv-champion.png':'/assets/opt-hv-champion-web-5bab45359512.webp',
  '/assets/hv-charts.png':'/assets/opt-hv-charts-web-144c411f8ace.webp',
  '/assets/hv-computer.png':'/assets/opt-hv-computer-web-9ea4b3ddb0e4.webp',
  '/assets/hv-ic3-goggles.png':'/assets/opt-hv-ic3-goggles-web-f7cbfb25566c.webp',
  '/assets/hv-ic3-headphones.png':'/assets/opt-hv-ic3-headphones-web-eb7c8bce8404.webp',
  '/assets/hv-laptop.png':'/assets/opt-hv-laptop-web-8da3688390a5.webp',
  '/assets/hv-scanner.png':'/assets/opt-hv-scanner-web-b5b36522def6.webp',
  '/assets/hv-shop-cat.png':'/assets/opt-hv-shop-cat-web-f3575ff185be.webp',
  '/assets/hv-stock.png':'/assets/opt-hv-stock-web-8d9c79266e57.webp',
  '/assets/hv-tech.png':'/assets/opt-hv-tech-web-d1a42054e6b1.webp',
  '/assets/harbor.webp':'/assets/opt-harbor-original-da953ac1d355.webp',
};
export const thumbnail=(url:string)=>friends[url.split('?')[0]]??thumbnails[url]??portraitUrl(url);

declare const __PORTRAIT_THUMBS__:Record<string,string>;
const portraits=typeof __PORTRAIT_THUMBS__==='undefined'?{}:__PORTRAIT_THUMBS__;
export function listThumbnail(url:string){
 const path=url.split('?')[0]
 return friends[path]??portraits[path]??thumbnail(url);
}
