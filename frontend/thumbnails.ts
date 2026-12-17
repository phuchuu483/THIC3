// Keep product URLs and badge identifiers unchanged in storage.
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
};
export const thumbnail=(url:string)=>thumbnails[url]??url;
