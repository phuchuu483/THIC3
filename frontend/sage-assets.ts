// Keep existing database paths, but give changed image bytes distinct browser cache keys.
export const sagePortrait='/assets/pet-naruto.webp?v=7e314c7d77ed'
export const sageMotion='/assets/shinobi-0.webp?v=f65e3b9e2a0a'
export const restSheet='/assets/action-rest.webp?v=3b9b71d0539d'
export function portraitUrl(url:string){
 if(/^\/assets\/(?:pet-yyy|skin-yyy-[123])\.webp$/.test(url))return url+'?v=spider-v4'
 if(['/assets/pet-minato.webp','/assets/skin-minato-1.webp','/assets/pet-tobirama.webp'].includes(url))return url+'?v=ninja36'
 return url==='/assets/pet-naruto.webp'?sagePortrait:url
}
