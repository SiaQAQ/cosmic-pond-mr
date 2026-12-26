import type { BaitId } from '../types/contracts'
import type { Track } from '../gameplay/WorkshopManager'

// Tiny flat illustrations for the simulator. Shape, price and name are all
// visible together, including on devices with no colour emoji installed.
const art:Record<BaitId|Track,string>={
  rod:'<path d="M12 43 Q22 1 43 12" stroke="#f59a51" stroke-width="5"/><path d="M43 12v15" stroke="#507d84" stroke-width="2"/><circle cx="43" cy="31" r="6" fill="#ff7766"/><path d="M37 31h12" stroke="white" stroke-width="2"/><circle cx="23" cy="34" r="8" fill="#44aaa9"/><circle cx="23" cy="34" r="4" fill="white"/>',
  tuner:'<rect x="14" y="12" width="26" height="35" rx="8" fill="#8f7bc4"/><rect x="17" y="13" width="20" height="31" rx="6" fill="#fffbed"/><circle cx="27" cy="23" r="6" fill="#9e8add"/><circle cx="22" cy="35" r="3" fill="#ffbb40"/><circle cx="32" cy="35" r="3" fill="#ff8073"/><circle cx="36" cy="10" r="8" fill="#56c4cb"/><path d="m23 14 25-8" stroke="#e8a72f" stroke-width="3"/>',
  gummy_worm:'<path d="M9 34q11 11 15-6T43 17" stroke="#ff8887" stroke-width="13"/><path d="M9 34q7 8 12-1" stroke="#ffcc57" stroke-width="13"/><circle cx="40" cy="15" r="9" fill="#ff8f86"/><circle cx="43" cy="13" r="2" fill="#325663"/><path d="m16 33 1 6m5-12 5 1m1-9 4 3" stroke="#fff4db" stroke-width="2"/>',
  cheese_puff:'<circle cx="18" cy="32" r="11" fill="#ffa743"/><circle cx="35" cy="31" r="13" fill="#ffbe51"/><circle cx="24" cy="18" r="12" fill="#ffdb6c"/><path d="M17 15q2-5 7-4" stroke="#fff7c5" stroke-width="3"/><circle cx="29" cy="20" r="2.5" fill="#fab045"/><circle cx="39" cy="36" r="3" fill="#f69736"/>',
  noodle_knot:'<path d="M12 39C26 22 29 5 13 13C-1 26 39 44 43 22S2 27 21 38Q30 44 43 39" stroke="#de9339" stroke-width="8"/><path d="M12 39C26 22 29 5 13 13C-1 26 39 44 43 22S2 27 21 38Q30 44 43 39" stroke="#ffdb70" stroke-width="5"/>',
  catnip_marble:'<circle cx="26" cy="27" r="19" fill="#90ddd1"/><circle cx="29" cy="24" r="15" fill="#b9f1d8"/><path d="M26 36Q5 29 17 20Q25 23 26 36Q26 18 38 16Q41 29 26 36" fill="#48aa8a"/><circle cx="18" cy="16" r="4" fill="white"/>',
  rewind_battery:'<g transform="rotate(32 26 26)"><rect x="21" y="4" width="10" height="7" rx="3" fill="#508088"/><rect x="15" y="8" width="22" height="39" rx="5" fill="#54b6b1"/><rect x="15" y="8" width="22" height="12" rx="4" fill="#ffd46a"/><path d="m29 23-8 10h5l-2 10 8-12h-5z" fill="#fffde1"/></g>',
  mini_duck_lure:'<path d="M8 21h14v7H8z" fill="#ff8b47"/><path d="M14 30q13-9 31-6 2 22-21 20-16-2-10-14" fill="#ffcc3b"/><circle cx="22" cy="19" r="11" fill="#ffdb55"/><circle cx="17" cy="17" r="2.5" fill="#314859"/><path d="M23 32q6 7 14-1" stroke="#fff194" stroke-width="5"/><path d="m39 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ff9750"/>',
}
export function icon(name:BaitId|Track){
  return '<svg class="toy-icon" aria-hidden="true" viewBox="0 0 52 52" style="stroke:none">'+art[name]+'</svg>'
}
