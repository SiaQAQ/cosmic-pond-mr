import { FISH_CATALOG_SUMMARY } from '../types/contracts'
import type { IconName } from '../types/contracts-m35'
import type { ChumId } from '../types/contracts-shop'

export const FOOD_TAGS:Record<ChumId,readonly [IconName,string]>={
  bubble_chum:['clock','÷2'], calm_mint_drops:['shield','防断'],
  giant_puff_treat:['crown','大金↑'], rainbow_shiny_flakes:['shiny_pastel','×1.6'],
}
export const BAIT_TITLES=['软糖虫','芝士球','拉面团','猫薄荷','倒带电池','小鸭饵']
export const BAIT_TAGS=['通用','芝士鱼','咬钩 +1.2s','章鱼↑','等待 −45%','闪光↑']
export const SHORT_WORLDS=['蘑菇星湖','拉面汤池','芝士湾','水泡月球','倒带池','澡堂海']
export const GEAR_TAGS=[['稳线','加速','强力收线','满级'],['大鱼塘','声纳','稀有↑','满级']]
// Tiny flat illustrations for the simulator. Shape, price and name are all
// visible together, including on devices with no colour emoji installed.
const art:Record<IconName,string>={
  rod:'<path d="M12 43 Q22 1 43 12" stroke="#f59a51" stroke-width="5"/><path d="M43 12v15" stroke="#507d84" stroke-width="2"/><circle cx="43" cy="31" r="6" fill="#ff7766"/><path d="M37 31h12" stroke="white" stroke-width="2"/><circle cx="23" cy="34" r="8" fill="#44aaa9"/><circle cx="23" cy="34" r="4" fill="white"/>',
  tuner:'<rect x="14" y="12" width="26" height="35" rx="8" fill="#8f7bc4"/><rect x="17" y="13" width="20" height="31" rx="6" fill="#fffbed"/><circle cx="27" cy="23" r="6" fill="#9e8add"/><circle cx="22" cy="35" r="3" fill="#ffbb40"/><circle cx="32" cy="35" r="3" fill="#ff8073"/><circle cx="36" cy="10" r="8" fill="#56c4cb"/><path d="m23 14 25-8" stroke="#e8a72f" stroke-width="3"/>',
  gummy_worm:'<path d="M9 34q11 11 15-6T43 17" stroke="#ff8887" stroke-width="13"/><path d="M9 34q7 8 12-1" stroke="#ffcc57" stroke-width="13"/><circle cx="40" cy="15" r="9" fill="#ff8f86"/><circle cx="43" cy="13" r="2" fill="#325663"/><path d="m16 33 1 6m5-12 5 1m1-9 4 3" stroke="#fff4db" stroke-width="2"/>',
  cheese_puff:'<circle cx="18" cy="32" r="11" fill="#ffa743"/><circle cx="35" cy="31" r="13" fill="#ffbe51"/><circle cx="24" cy="18" r="12" fill="#ffdb6c"/><path d="M17 15q2-5 7-4" stroke="#fff7c5" stroke-width="3"/><circle cx="29" cy="20" r="2.5" fill="#fab045"/><circle cx="39" cy="36" r="3" fill="#f69736"/>',
  noodle_knot:'<path d="M12 39C26 22 29 5 13 13C-1 26 39 44 43 22S2 27 21 38Q30 44 43 39" stroke="#de9339" stroke-width="8"/><path d="M12 39C26 22 29 5 13 13C-1 26 39 44 43 22S2 27 21 38Q30 44 43 39" stroke="#ffdb70" stroke-width="5"/>',
  catnip_marble:'<circle cx="26" cy="27" r="19" fill="#90ddd1"/><circle cx="29" cy="24" r="15" fill="#b9f1d8"/><path d="M26 36Q5 29 17 20Q25 23 26 36Q26 18 38 16Q41 29 26 36" fill="#48aa8a"/><circle cx="18" cy="16" r="4" fill="white"/>',
  rewind_battery:'<g transform="rotate(32 26 26)"><rect x="21" y="4" width="10" height="7" rx="3" fill="#508088"/><rect x="15" y="8" width="22" height="39" rx="5" fill="#54b6b1"/><rect x="15" y="8" width="22" height="12" rx="4" fill="#ffd46a"/><path d="m29 23-8 10h5l-2 10 8-12h-5z" fill="#fffde1"/></g>',
  mini_duck_lure:'<path d="M8 21h14v7H8z" fill="#ff8b47"/><path d="M14 30q13-9 31-6 2 22-21 20-16-2-10-14" fill="#ffcc3b"/><circle cx="22" cy="19" r="11" fill="#ffdb55"/><circle cx="17" cy="17" r="2.5" fill="#314859"/><path d="M23 32q6 7 14-1" stroke="#fff194" stroke-width="5"/><path d="m39 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ff9750"/>',
  star_pellets:'<rect x="11" y="13" width="30" height="31" rx="8" fill="#5bc8be"/><rect x="15" y="8" width="22" height="8" rx="4" fill="#ffd567"/><path d="M26 20l2.8 6 6.5.8-4.8 4.4 1.2 6.5-5.7-3.2-5.7 3.2 1.2-6.5-4.8-4.4 6.5-.8z" fill="#fff4b8"/>',
  bubble_chum:'<path d="M10 19h32l-2 23q-1 6-14 6t-14-6z" fill="#42b6ae"/><rect x="7" y="13" width="38" height="9" rx="4" fill="#30777c"/><path d="M10 15h31" stroke="#99efe1" stroke-width="3"/><circle cx="26" cy="33" r="10" fill="#b9fff0"/><circle cx="24" cy="30" r="3" fill="white"/><circle cx="31" cy="37" r="3" fill="#76dcc8"/><circle cx="16" cy="11" r="5" fill="#8ce5cd"/><circle cx="29" cy="7" r="6" fill="#52cbbb"/><circle cx="39" cy="4" r="3" fill="#fffdf3"/>',
  calm_mint_drops:'<circle cx="24" cy="29" r="19" fill="#47b296"/><circle cx="23" cy="26" r="17" fill="#80dfb3"/><path d="M9 29q4-19 18-14t7 17q-9 10-16 0t6-9" stroke="#fff9dd" stroke-width="4"/><path d="M27 16Q20 4 25 2q8 1 7 11Q36 2 47 5q-1 13-20 11" fill="#257f73"/><circle cx="40" cy="38" r="9" fill="#4fc096"/><circle cx="37" cy="35" r="3" fill="#d2ffe3"/>',
  giant_puff_treat:'<g transform="rotate(-12 26 26)"><path d="M25 5 33 18l15 3-10 12 1 14-14-7-13 7 1-15L3 21l15-3z" fill="#f3a43a" stroke="#e59633" stroke-width="3"/><path d="M25 5 33 18l15 3-12 9 2 12-13-6-12 6 2-13L3 21l15-3z" fill="#ffda59"/><path d="m23 15 3-4m-13 12 6-1" stroke="#fff2b0" stroke-width="4"/><path d="M21 25v2m9-2v2" stroke="#824826" stroke-width="3"/><path d="M23 30q2 3 5 0" stroke="#824826"/><circle cx="9" cy="9" r="4" fill="#ffad44"/><circle cx="43" cy="10" r="5" fill="#ffc33c"/></g>',
  rainbow_shiny_flakes:'<path d="M4 20a22 22 0 0 1 44 0" stroke="#f8888c" stroke-width="5"/><path d="M9 20a17 17 0 0 1 34 0" stroke="#ffd160" stroke-width="5"/><path d="M14 20a12 12 0 0 1 24 0" stroke="#69cebc" stroke-width="5"/><path d="M7 21q4 27 19 27t19-27z" fill="#9171ca"/><path d="M5 24h42" stroke="#b09ce6" stroke-width="7"/><path d="m26 27 2 6 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#fff2a1"/><circle cx="10" cy="16" r="5" fill="white"/><circle cx="43" cy="18" r="6" fill="#fffced"/>',
  crown:'<path d="M8 37 4 14l13 8 9-15 9 15 13-8-4 23z" fill="#ffca48" stroke="#ba721c" stroke-width="3"/><path d="M11 43h30" stroke="#c58529" stroke-width="5"/><path d="m26 20 4 6-4 6-4-6z" fill="#ff826b"/>',
  clock:'<path d="M21 5h10M26 6v8M40 11l4 4" stroke="#186766" stroke-width="5"/><circle cx="26" cy="30" r="18" fill="#fffcdd" stroke="#258d8c" stroke-width="4"/><path d="M26 18v12l9 3" stroke="#d35048" stroke-width="4"/>',
  shield:'<path d="M26 3 6 11C5 32 12 41 26 49 40 41 47 32 46 11z" fill="#259d87"/><path d="m15 25 8 8 14-16" stroke="#f8ffe3" stroke-width="6"/>',
  oddity:'<path d="M16 35 9 49h34l-8-15z" fill="#fadb76"/><ellipse cx="26" cy="29" rx="25" ry="10" fill="#7e6ac3"/><path d="M9 29Q11 4 26 4t17 25q-16 7-34 0" fill="#62d7c7"/><path d="M19 18v4m14-4v4" stroke="#284c55" stroke-width="5"/><path d="M16 12q2-4 7-4" stroke="white" stroke-width="3"/>',
  book:'<circle cx="26" cy="26" r="24" fill="#72dcc4"/><circle cx="26" cy="26" r="20" fill="#1e5966"/><path d="M17 25 9 17v18l8-6c8 12 25 5 25-2S25 13 17 25" fill="#ffd66d"/><circle cx="35" cy="25" r="4" fill="white"/><circle cx="36" cy="25" r="2" fill="#184959"/><path d="M18 37q8 6 16 1" stroke="#abe7d2" stroke-width="2"/>',
  star:'<path d="m26 2 7 15 17 2-12 12 3 17-15-8-15 8 3-17L2 19l17-2z" fill="#feb932" stroke="#d3852b" stroke-width="2"/>',
  bounty:'<circle cx="26" cy="26" r="23" fill="#f68d73"/><circle cx="26" cy="26" r="15" fill="#fff3cd"/><circle cx="26" cy="26" r="8" fill="#ff885e"/>',
  line:'<path d="M26 4v44M10 19l16-15 16 15" stroke="#138b80" stroke-width="7"/>',
  ticket:'<path d="M3 9h46v10a8 8 0 0 0 0 15v9H3v-9a8 8 0 0 0 0-15z" fill="#ffa55e"/><path d="M31 12v28" stroke="#fff4e0" stroke-width="4" stroke-dasharray="3 5"/>',
  tools:'<path d="M10 7a14 14 0 0 0 15 22l18 18q7 1 4-7L29 22A14 14 0 0 0 16 4l9 9-8 7z" fill="#568699"/>',
  monday_blues:'<circle cx="26" cy="26" r="22" fill="#69b7ec"/><path d="m11 18 9 4m12 0 9-4M19 36q7-8 14 0" stroke="#214b68" stroke-width="4"/>',
  socially_anxious:'<circle cx="26" cy="26" r="22" fill="#ffacaf"/><path d="m11 15 8 7-8 6m30-13-8 7 8 6M22 35h8" stroke="#823c57" stroke-width="4"/>',
  just_woke_up:'<path d="M32 46Q3 49 4 22T24 3q-12 30 23 30z" fill="#8375d0"/><path d="M31 6h13L32 20h13" stroke="#4f449a" stroke-width="4"/>',
  static_fuzzy:'<path d="M30 2 8 29h15l-4 21 25-30H29z" fill="#ffca29" stroke="#c28024" stroke-width="3"/>',
  shiny_pastel:'<path d="M5 38a21 24 0 0 1 42 0" stroke="#f6818e" stroke-width="8"/><path d="M12 38a14 17 0 0 1 28 0" stroke="#ffbf3f" stroke-width="7"/><path d="M19 38a7 10 0 0 1 14 0" stroke="#3cbcae" stroke-width="7"/>',
  bot:bot(false),starbot:bot(true),
  basket:'<path d="M11 24Q14 5 26 5t15 19" stroke="#995428" stroke-width="4"/><path d="M6 22h40l-5 24H11z" fill="#eca64f"/><path d="M17 25l2 17m7-17v17m9-17-2 17M11 33h30" stroke="#ffd784" stroke-width="4"/><rect x="3" y="16" width="46" height="9" rx="4" fill="#bd7742"/>',
  tank:'<path d="M11 10Q-3 35 19 44h14q22-9 8-34z" fill="#9de4e4"/><path d="M8 24q9-4 18 0t18 0Q41 44 26 44T8 24" fill="#4fb7c3"/><path d="M9 10h34M14 44h24" stroke="#307e88" stroke-width="6"/><path d="m18 29 7-4q10-2 10 5t-10 5l-7-4-5 4v-9z" fill="#ffdc84"/><circle cx="30" cy="29" r="1.5" fill="#244450"/><circle cx="15" cy="17" r="3" fill="white"/>',
}
function svg(markup:string){
  return '<svg class="toy-icon" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="104" height="104" fill="none" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 52 52" style="stroke:none">'+markup+'</svg>'
}
export function icon(name:IconName){return svg(art[name])}

function bot(star:boolean){
  return '<path d="m15 19-4-12m26 12 4-12" stroke="#326469" stroke-width="3"/>'+
    '<circle cx="11" cy="6" r="4" fill="#ff988b"/><circle cx="41" cy="6" r="4" fill="#ffcf4f"/>'+
    '<rect x="1" y="21" width="50" height="16" rx="7" fill="#77decb"/><rect x="5" y="12" width="42" height="34" rx="10" fill="#fff4d8"/>'+
    '<rect x="9" y="16" width="34" height="24" rx="7" fill="#254c59"/>'+
    (star?'<path d="m18 19 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1zm16 0 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#ffcf4f"/>':
    '<path d="M18 24v4m16-4v4" stroke="#b4ffe8" stroke-width="4"/><path d="M14 32h3m18 0h3" stroke="#ff9a94" stroke-width="2.5"/>')+
    '<path d="M23 32q3 4 6 0" stroke="#a5f4e1"/>'
}
const worlds=[
  '<path d="M21 18h10l4 24H17z" fill="#ffefc2"/><path d="M5 26A21 21 0 0 1 47 26Q25 32 5 26" fill="#ff8589"/><circle cx="17" cy="17" r="5" fill="#fff0d0"/><circle cx="33" cy="14" r="4" fill="white"/><path d="M23 33v2m6-2v2" stroke="#254855" stroke-width="2.5"/>',
  '<path d="M33 25 44 5m-6 22L50 9" stroke="#b26338" stroke-width="3"/><path d="M6 22Q14 7 24 14t20 8" stroke="#ffbd45" stroke-width="7"/><circle cx="19" cy="18" r="10" fill="#fffae9"/><circle cx="19" cy="18" r="6" fill="#ffab31"/><path d="M4 21q4 25 22 25t22-25z" fill="#ef7561"/><path d="M4 22h44M11 35h30M19 46h14" stroke="#fff8d9" stroke-width="3"/><path d="M20 28v2m12-2v2" stroke="#7e353b" stroke-width="3"/>',
  '<path d="m26 1 6 9 11-2 1 11 8 7-8 7-1 11-11-2-6 9-6-9-11 2-1-11-8-7 8-7L9 8l11 2z" fill="#ee9747"/><circle cx="26" cy="26" r="17" fill="#ffd867"/><path d="M19 20v4m14-4v4" stroke="#733f38" stroke-width="4"/><ellipse cx="26" cy="32" rx="4" ry="5" fill="#733f38"/>',
  '<circle cx="24" cy="27" r="21" fill="#968fdb"/><circle cx="17" cy="18" r="6" fill="#6d67a9"/><circle cx="33" cy="32" r="4" fill="#766db3"/><circle cx="17" cy="36" r="3" fill="#7465a8"/><circle cx="39" cy="10" r="9" fill="#60d7e5"/><circle cx="36" cy="7" r="3" fill="white"/>',
  '<rect x="2" y="8" width="48" height="36" rx="8" fill="#62b8a7"/><rect x="6" y="12" width="40" height="20" rx="5" fill="#fff1cb"/><circle cx="16" cy="22" r="6" fill="#274d58"/><circle cx="36" cy="22" r="6" fill="#274d58"/><path d="M16 37h20" stroke="#205a65" stroke-width="4"/>',
  art.mini_duck_lure,
]
export function worldIcon(i:number){return svg(worlds[i]??art.oddity)}

const sheets=import.meta.glob<string>('./fish-*.webp',{query:'?inline',import:'default',eager:true})
if(typeof document!=='undefined'){
  // Keep the large embedded URLs local to four portrait rules. Inheriting
  // them as root properties also attached them to every HUD element.
  const style=document.createElement('style')
  style.textContent=Object.entries(sheets).map(([name,url])=>{
    const index=name.match(/fish-(\d+)/)![1]
    return '.portrait.fish-'+index+'{background-image:url("'+url+'")}'
  }).join('\n')
  document.head.append(style)
}
const tiles=new Map<string,number>(FISH_CATALOG_SUMMARY.map((f,i)=>[f.id,i]))
const sheet=(n:number)=>sheets['./fish-'+Math.floor(n/9)+'.webp']!
export function speciesIcon(id:string,shadow=false){
  const n=tiles.get(id)!
  return '<i class="portrait fish-'+Math.floor(n/9)+(shadow?' silhouette':'')+'" aria-hidden="true" '+
    'style="--col:'+n%3+';--row:'+Math.floor(n%9/3)+'"></i>'
}

// Inline URLs work in the single-file build and never leave the device.
// Sheets and SVGs decode once. Only the shared canvas is ever uploaded.
const cache=new Map<string,HTMLImageElement>()
function preload(){
  if(typeof Image==='undefined')return
  const items=Object.entries(art).map(([id,path])=>[id,svg(path)] as const)
  worlds.forEach((v,i)=>items.push(['world-'+i,svg(v)]))
  for(const [id,path] of items){
    const im=new Image()
    im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(path)
    cache.set(id,im)
  }
  for(const url of Object.values(sheets)){
    const im=new Image()
    im.src=url
    cache.set(url,im)
  }
  return Promise.all([...cache.values()].map(im=>im.decode()))
}
export const iconsReady=preload()
export function drawIcon(c:CanvasRenderingContext2D|null,key:IconName|number,x:number,y:number,size:number){
  const im=cache.get(typeof key==='number'?key<0?'oddity':'world-'+key:key)
  if(im?.naturalWidth)c?.drawImage(im,x,y,size,size)
}
export function drawPortrait(c:CanvasRenderingContext2D|null,id:string,x:number,y:number,size:number,shadow=false){
  const n=tiles.get(id)!,im=cache.get(sheet(n))
  if(!c||!im?.naturalWidth)return
  if(shadow)c.filter='brightness(0) saturate(0) opacity(.44)'
  c.drawImage(im,n%3*170,Math.floor(n%9/3)*170,170,170,x,y,size,size)
  if(shadow)c.filter='none'
}
