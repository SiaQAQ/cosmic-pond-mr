import type { FishingSession } from '../gameplay/FishingSession'
import { MOON,RAMEN,SUN,TAPE } from '../gameplay/Voyage'

/** Text is rebuilt only on state changes or a visible countdown tick. */
export function stationCue(g:FishingSession){
  const q=g.rules
  if(g.draw.pond.travelling)return '正在换星'
  if(g.workshop.sleepingBone)return q.timeReversed?'◀◀ REWIND　鱼骨复活中':'鱼骨苏醒还要 '+q.nextReverse+' 秒'
  if(g.catchRecord)return ''
  switch(q.worldId){
    case RAMEN:return q.cue==='contest'?'筷子来啦！快收线':q.cue==='escaped'?'甩开筷子啦！':
      q.ramenHotBubbleActive?'热泡喷发　·　投进金圈':'蛋黄岛在蓄热'
    case SUN:return q.sunScreamState==='screaming'?'太阳尖叫　·　立即松手':
      q.sunScreamState==='inhale_warn'?'太阳吸气　·　'+(15-q.second%18)+' 秒后停摇':'太阳安静　·　'+(12-q.second%18)+' 秒后吸气'
    case MOON:return q.cue==='repelled'?'弹开啦！':q.cue==='impact'?'撞线了！':q.cue==='incoming'?'烤面包机逼近！':
      g.engine.getPhase()==='reeling_fight'?'失重收线　·　注意鱼线':
      g.engine.orbIndex>=0?'空中垂钓':q.floatingBubbleCount?'水球浮空　·　抬头抛竿':'水球正在升起'
    case TAPE:return q.timeReversed?'◀◀ REWIND　'+(20-q.second%20)+' 秒':'倒放倒计时　'+q.nextReverse+' 秒'
    default:return ''
  }
}

export function localHint(g:FishingSession){
  const q=g.rules,cast=g.engine.getPhase()==='reeling_fight'
  if(g.body.fossil&&g.catchRecord)return '保持悬吊，等倒放把鱼骨变回活鱼'
  if(g.catchRecord)return ''
  switch(q.worldId){
    case RAMEN:return cast?q.escaped?'':'在筷子合拢前快摇轮！':
      '装打结拉面团，投进蛋黄岛旁的金圈'
    case SUN:return q.cue==='scream'?'松开收线键，停摇！张力增速 ×3':
      q.cue==='inhale'?(cast?'太阳要叫了，准备停摇':'装膨化芝士球，趁脸红投进金圈'):
      cast?'趁安静快收线':'太阳脸红时准备松手，尖叫时停摇'
    case MOON:return cast?q.cue==='incoming'?(g.xr?'左扳机瞄准烤面包机，弹开它！':'点烤面包机或按 Q，弹开它！'):'':
      g.xr?'右扳机瞄准水球，左扳机弹开烤面包机':'点空中水球破泡钓鱼　·　点烤面包机弹开'
    case TAPE:return q.timeReversed?'松线或反向摇轮，鱼会自己靠近':
      cast?'正放中，正常收线':'挂复古 5 号电池，投进磁带旁的金圈'
    default:return ''
  }
}
