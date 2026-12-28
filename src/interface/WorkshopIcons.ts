import type { BaitId } from '../types/contracts'
import type { ChumId } from '../types/contracts-shop'
import type { Track } from '../gameplay/WorkshopManager'

export type IconName=BaitId|Track|ChumId|'star_pellets'|'bot'|'starbot'|'basket'|'tank'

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
  bot:bot(false),starbot:bot(true),
  basket:'<path d="M11 24Q14 5 26 5t15 19" stroke="#995428" stroke-width="4"/><path d="M6 22h40l-5 24H11z" fill="#eca64f"/><path d="M17 25l2 17m7-17v17m9-17-2 17M11 33h30" stroke="#ffd784" stroke-width="4"/><rect x="3" y="16" width="46" height="9" rx="4" fill="#bd7742"/>',
  tank:'<path d="M11 10Q-3 35 19 44h14q22-9 8-34z" fill="#9de4e4"/><path d="M8 24q9-4 18 0t18 0Q41 44 26 44T8 24" fill="#4fb7c3"/><path d="M9 10h34M14 44h24" stroke="#307e88" stroke-width="6"/><path d="m18 29 7-4q10-2 10 5t-10 5l-7-4-5 4v-9z" fill="#ffdc84"/><circle cx="30" cy="29" r="1.5" fill="#244450"/><circle cx="15" cy="17" r="3" fill="white"/>',
}
export function icon(name:IconName){
  return '<svg class="toy-icon" aria-hidden="true" viewBox="0 0 52 52" style="stroke:none">'+art[name]+'</svg>'
}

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
export function worldIcon(i:number){
  return '<svg class="toy-icon" aria-hidden="true" viewBox="0 0 52 52" style="stroke:none">'+worlds[i]+'</svg>'
}
export function speciesIcon(id:string,color:string){
  const crown=id==='crooked_king'?'<path d="M19 11 16 1l8 5 6-6 2 7 9-3-5 10z" fill="#ffc83e"/>':''
  const cap=id==='orchid_octo'?'<path d="M8 20a18 16 0 0 1 36 0z" fill="#c59bed"/><circle cx="22" cy="11" r="4" fill="white"/>':''
  return '<svg class="toy-icon fish-icon" viewBox="0 0 52 52" aria-hidden="true" style="stroke:none">'+
    '<path d="M13 25Q-1 9 2 27T13 31" fill="#ffac68"/><ellipse cx="29" cy="27" rx="20" ry="17" fill="'+color+'"/>'+
    '<ellipse cx="31" cy="32" rx="14" ry="10" fill="#fff8e4" opacity=".7"/><circle cx="24" cy="24" r="4" fill="#244450"/>'+
    '<circle cx="40" cy="24" r="4" fill="#244450"/><path d="M29 31q3 4 6 0" stroke="#244450"/>'+
    '<path d="M19 30h2m21 0h2" stroke="#ff9499" stroke-width="3"/><circle cx="15" cy="18" r="3" fill="white"/>'+cap+crown+'</svg>'
}
