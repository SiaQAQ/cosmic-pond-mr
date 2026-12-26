import { BAIT_IDS, type BaitId } from '../types/contracts'
import { BAITS, RARITY_NAME, ROD_UPGRADES, SPECIES, TUNER_UPGRADES } from '../gameplay/Angling'
import type { Track, Purchase } from '../gameplay/WorkshopManager'
import type { DesktopMRSimulator } from '../sim/DesktopMRSimulator'
import { icon } from './WorkshopIcons'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const transforms=Array.from({length:101},(_,i)=>'scaleX('+(i/100)+')')
const coin='<i class="coin" aria-hidden="true">★</i>'
const messages={
  memory:'存储不可用，进度仅保留到关闭本页。', recovered:'已从上一次完整存档恢复。',
  corrupt:'无法读取旧存档，已启用新进度。', ok:'进度自动保存在这台设备的当前浏览器。'
}

export class DesktopFishingUI {
  private host:DesktopMRSimulator
  private panel=get('workshop') as HTMLDialogElement
  private action=button('action')
  private progress=get('progress')
  private tension=get('tension')
  private confirm=false
  private lastProgress=-1
  private lastStrain=-1
  private held=-1
  private feedback=get('feedback')
  private comfort=get('comfort') as HTMLInputElement
  get open(){return this.panel.open}
  private get game(){return this.host.game}
  constructor(host:DesktopMRSimulator){
    this.host=host
    const game=this.game
    this.action.onpointerdown=e=>{
      if(e.button!==0 || this.held!==-1) return
      e.preventDefault()
      this.held=e.pointerId
      this.action.setPointerCapture(e.pointerId)
      host.press()
    }
    this.action.onpointerup=e=>{
      if(this.held!==e.pointerId) return
      this.held=-1
      host.release()
    }
    this.action.onpointercancel=this.action.onlostpointercapture=()=>{
      if(this.held!==-1) this.cancel()
    }
    this.action.onclick=e=>{
      if(!e.detail){host.press();host.release()}
    }
    button('grab').onclick=()=>host.grab()
    button('keep').onclick=()=>game.send(true)
    button('sell').onclick=()=>game.send(false)
    button('summon').onclick=()=>host.summon()
    button('stow').onclick=()=>host.stow()
    button('cancel').onclick=()=>game.recast()
    button('shop').onclick=()=>this.show()
    button('close').onclick=()=>this.panel.close()
    this.panel.onclose=()=>{this.confirm=false;this.refresh()}
    this.panel.onclick=e=>{
      if(e.target!==this.panel) return
      const r=this.panel.getBoundingClientRect()
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) this.panel.close()
    }
    this.comfort.onchange=()=>{
      game.workshop.setComfort(this.comfort.checked)
      this.feedback.textContent=this.comfort.checked?'已开启自动收线，扬竿后可松手。':'按住空格收线，也可以用滚轮手摇。'
      this.refresh()
    }
    button('visitTank').onclick=()=>{
      this.panel.close()
      host.summon()
    }
    get('tracks').onclick=e=>{
      const track=(e.target as Element).closest('button')?.dataset.track as Track|undefined
      if(track) this.after(game.upgrade(track))
    }
    get('baits').onclick=e=>{
      const bait=(e.target as Element).closest('button')?.dataset.bait as BaitId|undefined
      if(bait) this.after(game.equip(bait))
    }
    get('residents').onclick=e=>{
      const index=(e.target as Element).closest('button')?.dataset.fish
      if(index===undefined) return
      if(game.take(Number(index))) this.panel.close()
      else this.feedback.textContent='先安顿好手里的鱼，再接下一条。'
    }
    button('erase').onclick=()=>{
      if(!this.confirm){
        this.confirm=true
        button('erase').textContent='确认清空'
        this.feedback.textContent='会清空本游戏的鱼、星币、鱼饵和改装。关闭面板可取消。'
        return
      }
      game.resetSave()
      host.reset()
      this.confirm=false
      this.feedback.textContent='已重置这份星塘存档。'
      this.renderShop()
      this.refresh()
    }
    this.refresh()
  }
  cancel(){
    this.held=-1
    this.game.clearInput()
  }
  private after(result:Purchase){
    this.feedback.textContent=result==='insufficient'?'星币还不够，交给啵啵机几条鱼再来吧。':this.game.speech
    this.confirm=false
    this.renderShop()
    this.refresh()
  }
  show(control=-1){
    const game=this.game
    if(game.engine.getPhase()!=='idle' && !game.catchRecord || game.body.transferring) return
    this.cancel()
    this.feedback.textContent=''
    this.confirm=false
    this.renderShop()
    if(!this.panel.open) this.panel.showModal()
    this.panel.scrollTop=0
    const selector=control===0?'[data-track=rod]':control===2?'[data-track=tuner]':control===1?'[data-bait]:enabled':'#close'
    this.panel.querySelector<HTMLButtonElement>(selector)?.focus()
  }

  private renderShop(){
    const w=this.game.workshop,s=w.state
    get('purse').textContent=String(s.starCoins)
    get('tracks').innerHTML=(['rod','tuner'] as const).map(track=>{
      const rod=track==='rod',tier=rod?s.rodTier:s.tunerTier,list=rod?ROD_UPGRADES:TUNER_UPGRADES
      const current=list[tier-1]!,next=tier===4?undefined:list[tier]
      const text=next?'<span class="upgrade">升级至</span>'+next.name+' '+coin+next.price:'已升至最高阶'
      return '<article>'+icon(track)+'<div><small>'+(rod?'钓竿':'调频仪')+'　T'+tier+' / 4</small><strong>'+current.name+
        '</strong></div><p>'+(next??current).benefit+'</p><button data-track="'+track+'" '+(next?'':'disabled')+'>'+text+'</button></article>'
    }).join('')
    get('baits').innerHTML=BAIT_IDS.map(bait=>{
      const data=BAITS[bait],active=bait===s.equippedBait, owned=s.m2.baits.includes(bait)
      return '<button data-bait="'+bait+'" aria-pressed="'+active+'" '+(active?'disabled':'')+'>'+icon(bait)+
        '<span>'+data.name+'<small>'+data.benefit+'</small></span><b>'+(active?'已装上':owned?'换上':coin+data.price)+'</b></button>'
    }).join('')
    get('capacity').textContent=w.tank.length+' / 8　'+(w.tank.length?'点一条鱼取出赏玩':'把鱼放进缸里就能养在这儿')
    get('residents').innerHTML=w.tank.map((r,i)=>{
      const def=SPECIES.get(r.speciesId)!
      return '<button data-fish="'+i+'"><i style="background:'+def.primaryColorHex+'"></i>'+def.nameZh+
        ' <small>'+r.weightKg.toFixed(2)+' kg</small></button>'
    }).join('')
    this.comfort.checked=this.game.auto
    button('erase').textContent='重置存档'
    get('storage').textContent=messages[w.storageStatus]
    get('storage').className=w.storageStatus==='ok'?'':'warning'
  }
  refresh(){
    const g=this.game,f=g.engine,p=f.getPhase(),b=g.body,record=g.catchRecord,table=this.host.atDesk
    const fishing=p!=='idle' && p!=='popped_into_room'
    const fight=p==='reeling_fight',meter=fight || p==='charging_cast' || p==='bite_window'
    const desk=g.draw.desk.visible, held=b.phase==='held'
    const mobile=innerWidth<580
    get('coins').textContent=String(g.workshop.state.starCoins)
    button('shop').disabled=fishing || b.transferring
    get('meter').hidden=!meter
    get('meter').classList.toggle('hot',g.hot)
    get('meterLabel').textContent=fight?'收线':p==='bite_window'?'扬竿时机':'蓄力'
    get('strainLabel').hidden=this.tension.parentElement!.hidden=!fight
    get('haul').hidden=!record || b.transferring
    if(record){
      const def=SPECIES.get(record.speciesId)!
      get('species').textContent=def.nameZh
      const rarity=get('rarity')
      rarity.textContent=RARITY_NAME[def.rarity]
      rarity.className=def.rarity
      get('mass').textContent=record.weightKg.toFixed(2)+' kg'
      get('price').textContent='+'+g.transferValue
      button('keep').textContent=g.full?'缸已满':'入缸 '+g.workshop.tank.length+'/8'
      button('keep').disabled=g.full
      button('grab').textContent=held?'放下':'抓起来'
    }
    const a=this.action
    const acting=fight || p==='idle' || p==='bite_window' || p==='charging_cast'
    a.hidden=!!record
    a.disabled=!acting
    a.className=p
    a.querySelector('span')!.textContent=p==='idle'?'抛竿':p==='charging_cast'?'松开抛竿':p==='bobber_flying'?'飞向星湖':
      p==='waiting_bite'?'等咬钩':p==='bite_window'?'扬竿！':fight?(g.auto?'自动收线':'按住收线'):'断线了'
    a.querySelector('kbd')!.hidden=!acting || fight && g.auto
    a.title=fight?'按住电动收线 (空格或 A)':p==='bite_window'?'及时扬竿 (空格)':'按住蓄力，松开抛竿 (空格)'
    get('cancel').hidden=!fishing || p==='line_snapped'
    get('floor').hidden=fishing || !!record
    get('desk').hidden=fishing || held
    get('summon').hidden=!(table || record && !desk) || fishing || b.transferring
    get('stow').hidden=!desk || fishing || b.transferring
    get('actDivide').hidden=!!record && !desk && !table || fishing
    get('overhead').hidden=!!record || fishing
    get('reset').hidden=fishing || b.transferring
    const hint=get('hint')
    hint.classList.toggle('alert',p==='bite_window' || g.hot)
    let text=mobile?'点水面抛竿　·　拖动画圈':'点水面抛竿　·　拖动画圈　·　右键转视角　·　滚轮缩放'
    if(table) text=desk?'点缸中鱼取出　·　点彩钮改装　·　画圈移位':'在腰高处画小圈，或点「移到面前」'
    else if(desk) text=mobile?'点鱼取出　·　点彩钮改装':'点缸中鱼取出　·　点彩钮改装　·　按空格继续抛竿'
    if(p==='charging_cast') text='松开即可抛竿，落点自动吸附'
    if(p==='bobber_flying' || p==='waiting_bite') text='留意红白浮标，等它下沉'
    if(p==='bite_window') text='咬钩啦！点一下，或向上轻划'
    if(fight) text=g.hot?'线快绷紧了！放慢摇轮或松手':g.auto?'马达正在收线，张力高时会自动减速':
      mobile?'按住收线，或在水面上转圈':'长按空格或 A 收线　·　滚轮或拖动转圈手摇　·　按住 Shift 稳竿'
    if(p==='line_snapped') text='转得太快啦，下次试试慢一点'
    if(p==='idle' && f.missed && g.speech) text='鱼溜走啦！下次浮标一沉就扬竿'
    if(record){
      if(b.transferring) text=b.phase==='to_bot'?'啵啵机正在数星币…':'新住客抵达水族箱…'
      else if(held) text=mobile?'拖动转一转　·　点下方按钮安置':'拖动旋转　·　滚轮放大　·　点鱼缸或啵啵机交鱼'
      else if(table && !desk) text='画个小圈放置水族台，或点「移到面前」'
      else text=desk?'点击抓起，或把鱼拖到水族箱或啵啵机':'点击鱼抓起赏玩，或选择入缸、结算'
    }
    hint.textContent=text
    this.host.showTools()
  }
  update(){
    if(this.game.xr) return
    const f=this.game.engine,p=f.getPhase()
    if(p!=='reeling_fight' && p!=='bite_window' && p!=='charging_cast') return
    const part=Math.round((p==='reeling_fight'?f.progress:p==='bite_window'?f.biteRemaining:f.charge)*100)
    const strain=Math.round(f.getLineTension()*100)
    if(part!==this.lastProgress) this.progress.style.transform=transforms[this.lastProgress=part]!
    if(strain!==this.lastStrain) this.tension.style.transform=transforms[this.lastStrain=strain]!
  }
}
