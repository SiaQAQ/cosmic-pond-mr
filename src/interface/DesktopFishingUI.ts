import { BAIT_IDS, type BaitId, type CaughtFishInstance, type PondWorldId } from '../types/contracts'
import { CHUM_IDS, STAR_PASS_IDS, type ChumId, type ShopTab, type StarPassId } from '../types/contracts-shop'
import {
  BAITS, RARITY_NAME, ROD_UPGRADES, SPECIES, STAGE_BY_ID, TUNER_UPGRADES,
} from '../gameplay/Angling'
import { MOON, PARTS, titleOf, worldClue } from '../gameplay/Voyage'
import { localHint, stationCue } from './WorldHints'
import { CHUM, ROUTE, localDiversity } from '../gameplay/BoopMart'
import type { Track, Purchase } from '../gameplay/WorkshopManager'
import type { DesktopMRSimulator } from '../sim/DesktopMRSimulator'
import { icon, speciesIcon, worldIcon } from './WorkshopIcons'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const coin='<i class="coin" aria-hidden="true">★</i>'
const messages={
  memory:'存储不可用，进度仅保留到关闭本页。', recovered:'已从上一次完整存档恢复。',
  corrupt:'无法读取旧存档，已启用新进度。', ok:'本机浏览器自动存档'
}
const disable=(off:boolean)=>off?' disabled':''
const pageSize=4

export class DesktopFishingUI {
  private host:DesktopMRSimulator
  private panel=get('workshop') as HTMLDialogElement
  private action=button('action')
  private confirm=false
  private held=-1
  private feedback=get('feedback')
  private comfort=get('comfort') as HTMLInputElement
  private tab:ShopTab='market'
  private page=0
  private lures=false
  private entries:readonly CaughtFishInstance[]=[]
  private receipt?:object
  private get game(){return this.host.game}
  get open(){return this.panel.open}
  private get body(){return this.panel.querySelector<HTMLElement>('.shop-body')!}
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
    button('tune').onclick=()=>{
      if(game.workshop.state.unlockedPonds.length<2)this.show('pass')
      else if(game.cycle(1))host.stow()
    }
    button('nudge').onclick=()=>game.nudge()
    button('grab').onclick=()=>host.grab()
    button('keep').onclick=()=>game.send(true)
    button('basket').onclick=()=>game.send(false)
    button('summon').onclick=()=>host.summon()
    button('stow').onclick=()=>host.stow()
    button('cancel').onclick=()=>game.recast()
    button('shop').onclick=()=>this.show()
    button('close').onclick=()=>this.panel.close()
    this.panel.onclose=()=>{this.confirm=false;this.receipt=undefined;this.refresh()}
    this.panel.onclick=e=>{
      if(e.target!==this.panel) return
      const r=this.panel.getBoundingClientRect()
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) this.panel.close()
    }
    this.panel.onkeydown=e=>{
      if(e.code==='KeyK'){e.preventDefault();e.stopPropagation();this.panel.close();return}
      if(!(e.target as Element).matches('[role=tab]') || !['ArrowLeft','ArrowRight'].includes(e.code)) return
      e.preventDefault()
      const tabs=Array.from(this.panel.querySelectorAll<HTMLButtonElement>('[role=tab]'))
      const next=tabs[(tabs.indexOf(e.target as HTMLButtonElement)+(e.code==='ArrowRight'?1:-1)+tabs.length)%tabs.length]!
      next.focus()
      next.click()
    }
    this.panel.querySelector('.shop-tabs')!.addEventListener('click',e=>{
      const tab=(e.target as Element).closest<HTMLButtonElement>('[data-tab]')?.dataset.tab as ShopTab|undefined
      if(tab) this.selectTab(tab)
    })
    this.comfort.onchange=()=>{
      game.workshop.setComfort(this.comfort.checked)
      this.refresh()
      this.notice(this.comfort.checked?'已开启自动收线，扬竿后可松手。':'按住空格收线，也可以用滚轮手摇。')
    }
    button('visitTank').onclick=()=>{
      this.panel.close()
      host.summon()
    }
    button('sellAll').onclick=()=>{
      const w=game.workshop,q=w.quote()
      if(!q.count) return
      this.receipt=w.state
      this.notice('')
      get('receipt').textContent='共 '+q.count+' 条，含缸中 '+q.tankCount+' 条。获得 '+q.coins+' 星币'+(q.dust?'、'+q.dust+' 星尘':'')+'。'
      get('checkOut').hidden=true
      get('verify').hidden=false
      button('backSale').focus()
    }
    button('backSale').onclick=()=>this.clearConfirm()
    button('confirmSale').onclick=e=>{
      if(e.detail>1) return
      if(this.receipt!==game.workshop.state){
        this.renderShop()
        this.notice('清单已更新，请再看一眼金额。')
        return
      }
      this.sell()
    }
    get('residents').onclick=e=>{
      const el=(e.target as Element).closest<HTMLButtonElement>('button')
      if(!el || el.disabled || e.detail>1) return
      const row=this.entries[Number(el.dataset.row)]
      if(!row) return
      const id=row.instanceId
      if(el.hasAttribute('data-lock')){
        game.lock(id)
        this.renderShop()
        this.notice(game.workshop.isLocked(id)?'已收藏。单卖和批量出售都会保留它。':'已解除收藏。')
      }else if(el.hasAttribute('data-sell-fish')) this.sell(id)
      else if(el.hasAttribute('data-fish')){
        if(game.take(game.workshop.tank.indexOf(row))) this.panel.close()
      }else if(el.hasAttribute('data-to-tank')){
        if(game.moveToTank(id)) this.panel.close()
      }
    }
    get('pages').onclick=e=>{
      const el=(e.target as Element).closest<HTMLButtonElement>('[data-turn]')
      if(!el) return
      this.page+=Number(el.dataset.turn)
      this.renderShop()
      get('residents').scrollIntoView({block:'nearest'})
    }
    button('special').onclick=()=>this.selectTab('food')
    button('lures').onclick=()=>this.selectTab('food',true)
    get('foods').onclick=e=>{
      const el=(e.target as Element).closest<HTMLButtonElement>('[data-food]')
      if(!el || e.detail>1) return
      const result=game.scatter(el.dataset.food as ChumId,el.hasAttribute('data-dust'))
      if(result==='unlocked'){
        this.panel.close()
        if(game.autoPlaced) host.stow()
      }else this.after(result)
    }
    get('passes').onclick=e=>{
      const el=(e.target as Element).closest<HTMLButtonElement>('button')
      if(!el || e.detail>1) return
      if(el.dataset.travel){
        if(game.travel(el.dataset.travel as PondWorldId)){
          host.stow()
          this.panel.close()
        }
      }else if(el.dataset.pass){
        const result=game.issue(el.dataset.pass as StarPassId)
        this.after(result)
        if(result==='unlocked'){
          get('passes').querySelector('.p'+el.dataset.pass.slice(-1)+' .stamp')?.classList.add('issued')
          get('mascot').innerHTML=icon('starbot')
        }
      }
    }
    get('tracks').onclick=e=>{
      const track=(e.target as Element).closest('button')?.dataset.track as Track|undefined
      if(track && e.detail<2) this.after(game.upgrade(track))
    }
    get('tankFood').onclick=e=>{
      if((e.target as Element).closest('button') && e.detail<2) this.after(game.buyFood('star_pellets'))
    }
    get('baits').onclick=e=>{
      const bait=(e.target as Element).closest('button')?.dataset.bait as BaitId|undefined
      if(bait) this.after(game.equip(bait))
    }
    button('erase').onclick=e=>{
      if(!this.confirm){
        this.confirm=true
        button('erase').textContent='确认清空'
        this.notice('会清空鱼篓、鱼缸、星币、鱼食、通行证和改装。关闭面板取消。')
        return
      }
      if(e.detail>1) return
      game.resetSave()
      host.reset()
      this.renderShop()
      this.refresh()
      this.notice('已重置这份星塘存档。')
    }
    this.refresh()
  }
  cancel(){
    this.held=-1
    this.game.clearInput()
  }
  private clearConfirm(){
    this.receipt=undefined
    this.confirm=false
    button('erase').textContent='重置存档'
    get('checkOut').hidden=false
    get('verify').hidden=true
  }
  private notice(text:string){
    this.feedback.textContent=text
  }
  private selectTab(tab:ShopTab,lures=false){
    this.tab=tab
    this.lures=lures
    this.page=0
    this.notice('')
    for(const btn of this.panel.querySelectorAll<HTMLButtonElement>('[data-tab]')){
      btn.setAttribute('aria-selected',String(btn.dataset.tab===tab))
      btn.tabIndex=btn.dataset.tab===tab?0:-1
    }
    for(const pane of this.panel.querySelectorAll<HTMLElement>('.shop-pane')) pane.hidden=pane.id!=='tab-'+tab
    this.renderShop()
    this.body.scrollTop=0
  }
  private sell(id?:string){
    const sale=this.game.sale(id)
    this.renderShop()
    this.refresh()
    if(sale.count){
      get('mascot').innerHTML=icon('starbot')
      this.notice('售出 '+sale.count+' 条，获得 '+sale.coins+' 星币'+(sale.dust?'、'+sale.dust+' 星尘。新悬赏到啦！':'。'))
    } else this.notice('没有可出售的渔获。')
  }
  private after(result:Purchase){
    this.renderShop()
    this.refresh()
    this.notice(result==='insufficient'?'星币不够，先去卖几条鱼吧。':result==='locked'?'先完成当前目标。':this.game.speech)
  }
  show(target:ShopTab|number='market'){
    const game=this.game
    if(game.engine.getPhase()!=='idle' && !game.catchRecord || game.body.transferring || game.workshop.sleepingBone || game.draw.pond.travelling) return
    this.cancel()
    this.host.startSound()
    game.draw.sound.playBoopBotGibberish(game.rules.timeReversed)
    this.selectTab(typeof target==='string'?target:target===1?'food':'gear',target===1)
    if(!this.panel.open) this.panel.showModal()
    const selector=target===0?'[data-track=rod]':target===2?'[data-track=tuner]':target===1?'[data-bait]:enabled':'#close'
    this.panel.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true})
  }
  private renderShop(){
    const w=this.game.workshop,s=w.state
    this.clearConfirm()
    get('mascot').innerHTML=icon('bot')
    get('purse').textContent=String(s.starCoins)
    get('dust').textContent=String(w.shop.stardust)
    get('badgeMarket').textContent=String(w.basket.length+w.tank.length)
    get('badgePass').textContent=w.shop.unlockedPasses.length+'/6'
    switch(this.tab){
      case 'market':this.market();break
      case 'food':this.food();break
      case 'pass':this.passes();break
      case 'gear':this.gear()
    }
  }
  private market(){
    const g=this.game,w=g.workshop,s=w.state,order=w.order,def=SPECIES.get(order.speciesId)!
    const q=w.quote(),all=[...w.basket,...w.tank],pages=Math.ceil(all.length/pageSize)
    const progress=w.shop.orderProgress
    get('order').innerHTML='<div class="order-fish">'+speciesIcon(def.id,def.primaryColorHex)+'</div>'+
      '<div><small>今日悬赏　·　'+order.client+'</small><strong>'+def.nameZh+' × '+order.quantity+'</strong>'+
      '<span>已交 '+progress+' / '+order.quantity+' 条</span></div>'+
      '<div class="prize"><b>× 1.8 星币</b><span>交齐再得 ✦ '+order.dust+' 星尘</span></div>'
    get('capacity').textContent='鱼篓 '+w.basket.length+'　鱼缸 '+w.tank.length+'/8'
    get('pendingBox').textContent=g.catchRecord?(g.body.phase==='held'?'手里的鱼要先入缸或进篓，才能上架。':'先摘下钩上的鱼，入缸或进篓后就能卖。'):''
    this.page=Math.max(0,Math.min(this.page,pages-1))
    this.entries=all.slice(pageSize*this.page,pageSize*(this.page+1))
    get('residents').innerHTML=this.entries.length?this.entries.map((f,i)=>{
      const d=SPECIES.get(f.speciesId)!,id=f.instanceId,tank=w.tank.includes(f),favorite=w.isLocked(id)
      const fed=w.fedLevel(id)
      const name=titleOf(f)
      const tags=(name?' · '+name:'')+(f.speciesId===order.speciesId?' · 悬赏':'')+(fed?' · 喂养 ×'+fed:'')
      const row=' data-row="'+i+'"'
      return '<div class="fish-row'+(favorite?' favorite':'')+'">'+
        '<div class="source">'+icon(tank?'tank':'basket')+(tank?'缸中':'鱼篓')+'</div>'+
        speciesIcon(d.id,d.primaryColorHex)+'<div class="fish-id"><strong>'+d.nameZh+'</strong>'+
        '<small>'+RARITY_NAME[d.rarity]+' · '+f.weightKg.toFixed(2)+' kg'+tags+'</small></div>'+
        '<button class="lock" aria-pressed="'+favorite+'" aria-label="'+(favorite?'取消收藏':'锁定收藏')+d.nameZh+'"'+
        ' title="'+(favorite?'取消收藏':'锁定防误卖')+'" data-lock'+row+'>'+(favorite?'★':'☆')+'</button>'+
        '<button class="take"'+row+(tank?' data-fish':' data-to-tank')+disable(!g.canCast||!tank&&g.full)+'>'+
        (tank?'取出':g.full?'缸满':'入缸')+'</button>'+
        '<button class="sellOne" data-sell-fish'+row+disable(favorite)+'>'+(favorite?'已锁定':'卖出 '+coin+' '+w.unitPrice(f))+'</button></div>'
    }).join(''):'<div class="empty-note">'+icon('basket')+'<strong>鱼篓和鱼缸还是空的</strong><small>钓到鱼后点鱼摘下，选「收入鱼篓」就能在这里卖鱼。</small></div>'
    get('pages').innerHTML=pages>1?
      '<button data-turn="-1"'+disable(!this.page)+'>上一页</button>'+(this.page+1)+' / '+pages+
      '<button data-turn="1"'+disable(this.page+1>=pages)+'>下一页</button>':''
    button('sellAll').disabled=!q.count
    button('sellAll').innerHTML='卖掉全部未锁定渔获　'+coin+' +'+q.coins
    get('protect').textContent=(all.length-q.count?'★ 已锁定 '+(all.length-q.count)+' 条':'点 ☆ 锁定收藏')+
      (s.shop.unlockedPasses.includes('pass_p2')?'　·　星湖加成 10%':'')
  }
  private food(){
    const g=this.game,w=g.workshop,s=w.state,a=w.shop.activeChum,blocked=!!a || !g.canCast
    button('special').setAttribute('aria-pressed',String(!this.lures))
    button('lures').setAttribute('aria-pressed',String(this.lures))
    get('foods').hidden=this.lures
    get('baits').hidden=!this.lures
    get('foodStatus').textContent=this.lures?'买一次就能反复换用，每竿只挂一种。':a?CHUM[a.id].name+'生效中，剩 '+a.castsLeft+' 竿。用完可再撒。':
      !g.canCast?'请先安顿好面前的鱼，空竿时再撒。':'购买后立即撒入星湖，接下来 3 次抛竿生效。'
    if(!this.lures){
      get('foods').innerHTML=CHUM_IDS.map(id=>{
        const item=CHUM[id],active=a?.id===id
        return '<article class="food-card '+id+'">'+icon(id)+'<strong>'+item.name+'</strong>'+
          '<p>'+item.benefit+'</p><button class="buy" data-food="'+id+'"'+disable(blocked||s.starCoins<item.price)+'>'+
          (active?'生效中 · '+a.castsLeft+' 竿':'购买并撒入 '+coin+item.price)+'</button></article>'
      }).join('')+'<div class="exchange"><span>完成悬赏，星尘换香香粉</span>'+
        '<button data-dust data-food="bubble_chum"'+disable(blocked||s.shop.stardust<2)+'>✦ 2 星尘兑换</button></div>'
      return
    }
    get('baits').innerHTML=BAIT_IDS.map(bait=>{
      const data=BAITS[bait],active=bait===s.equippedBait, owned=s.m2.baits.includes(bait)
      return '<button data-bait="'+bait+'" aria-pressed="'+active+'"'+disable(active||!owned&&s.starCoins<data.price)+'>'+icon(bait)+
        '<span>'+data.name+'<small>'+data.benefit+'</small></span><b>'+(active?'已装上':owned?'换上':coin+data.price)+'</b></button>'
    }).join('')
  }
  private passes(){
    const g=this.game,w=g.workshop,s=w.state
    const crowns=Object.values(s.voyage.stamps).reduce((n,bits)=>n+(bits&1)+((bits>>1)&1),0)
    get('passIntro').innerHTML='<span>浴缸塞零件　<b>'+s.keyPartsCollected.length+' / 5</b>　·　尺寸金冠 '+crowns+'</span><strong>'+
      (g.catchRecord?'先安置手中渔获再换星':'完成悬赏 '+s.shop.ordersCompleted+' 单　·　已签发 '+s.shop.unlockedPasses.length+' 站')+'</strong>'
    get('passes').innerHTML=STAR_PASS_IDS.map((id,i)=>{
      const p=w.passProgress(id),route=ROUTE[i]!,current=s.selectedPond===p.world
      const part=i<5&&s.keyPartsCollected.some(n=>n===i+1)
      const progress=p.issued&&i<5?'<div class="criteria">'+
        '<span class="done">本塘鱼种 '+localDiversity(s,i)+'/5</span>'+
        '<span class="'+(part?'done':'')+'">'+(part?'✓ ':'◇ ')+PARTS[i]+'</span></div>':
        i===1?'<div class="criteria">'+
        '<span class="'+(p.caught>=4?'done':'')+'">星湖鱼种 '+Math.min(4,p.caught)+'/4</span>'+
        '<span class="'+(p.hasKing?'done':'')+'">歪皇冠呆王鱼 '+(p.hasKing?'✓':'0/1')+'</span></div>':
        '<small class="goal">'+(i===5||p.previous?'':('需 P'+i+'　'))+p.hint+'</small>'
      const stamp=p.issued&&i?'<div class="stamp"><b>APPROVED!</b><span>已签发</span></div>':''
      const footer=i===5?'<span class="preview">终点预告　·　集齐五枚零件等候开航</span>':
        current?'<strong class="valid">✓ 当前星塘</strong>':
        p.issued?stamp+'<button data-travel="'+p.world+'"'+disable(!g.canTravel)+'>前往 P'+(i+1)+' ↗</button>':
        '<button data-pass="'+id+'"'+disable(!p.canBuy)+'>购证盖章 '+coin+' '+p.price+'</button>'
      const copy=i===0&&part?'已找到呆王鱼'+(s.shop.unlockedPasses.includes('pass_p2')?'　·　星湖卖鱼 +10%':''):
        p.issued&&i<5?part?route.tease:worldClue(p.world):i===1?'签发后开放拉面池，星湖卖鱼 +10%。':route.tease
      return '<article class="ticket p'+(i+1)+(p.issued?' valid-ticket':'')+(current?' here':'')+'">'+
        '<div class="destination">'+worldIcon(i)+'<div><small>P'+(i+1)+(i===5?' · VIP':'')+'</small><strong>'+route.name+'</strong></div></div>'+
        '<p>'+copy+'</p>'+progress+'<div class="stub">'+footer+'</div></article>'
    }).join('')
  }
  private gear(){
    const w=this.game.workshop,s=w.state
    get('tracks').innerHTML=(['rod','tuner'] as const).map(track=>{
      const rod=track==='rod',tier=rod?s.rodTier:s.tunerTier,list=rod?ROD_UPGRADES:TUNER_UPGRADES
      const current=list[tier-1]!,next=tier===4?undefined:list[tier]
      const text=next?'升级至 T'+(tier+1)+'　'+coin+next.price:'已升至最高阶'
      return '<article>'+icon(track)+'<div><small>'+(rod?'钓竿':'调频仪')+'　T'+tier+' / 4</small><strong>'+current.name+
        '</strong></div><p>'+(next?'<b>下一级 · '+next.name+'</b>':'')+(next??current).benefit+'</p><button class="buy" data-track="'+track+'"'+disable(!next||s.starCoins<next.price)+'>'+text+'</button></article>'
    }).join('')
    const canFeed=w.tank.some(f=>w.fedLevel(f.instanceId)<2)
    get('tankFood').innerHTML=icon('star_pellets')+'<div>星光成长颗粒<small>全缸增重 25%，身价加成 35%，每条最多吃两次。</small></div>'+
      '<button data-feed'+disable(!canFeed || s.starCoins<18)+'>喂全缸 '+coin+' 18</button>'
    this.comfort.checked=this.game.auto
    get('storage').textContent=messages[w.storageStatus]
    get('storage').className=w.storageStatus==='ok'?'':'warning'
  }
  refresh(){
    const g=this.game,f=g.engine,p=f.getPhase(),b=g.body,record=g.catchRecord,table=this.host.atDesk
    const fishing=p!=='idle' && p!=='popped_into_room'
    const fight=p==='reeling_fight',desk=g.draw.desk.visible, held=b.phase==='held', dangling=b.phase==='dangling'
    const mobile=innerWidth<580,w=g.workshop,s=w.state
    const stage=STAGE_BY_ID.get(s.selectedPond)
    get('subtitle').textContent='P'+(stage?.stage??1)+' · '+(stage?.name??'蘑菇星湖')
    get('coins').textContent=String(s.starCoins)
    const q=g.rules,travelling=g.draw.pond.travelling
    const cue=get('stationCue'),label=stationCue(g)
    cue.textContent=label
    cue.hidden=!label || table || !!g.autoPlaced && !fishing
    cue.className=q.cue==='reverse'?'rewind':q.cue==='inhale'||q.cue==='scream'||q.cue==='impact'||q.cue==='contest'||q.cue==='incoming'?'attention':''
    button('shop').disabled=fishing || b.transferring || b.fossil&&!!record || travelling
    button('tune').hidden=fishing || !!record
    button('tune').disabled=!g.canTravel
    button('nudge').hidden=q.worldId!==MOON||!fight
    button('nudge').disabled=!q.canNudge
    const buffs=w.foodBuffs, pills:string[]=[]
    if(!fishing && !record){
      if(f.kingReady) pills.push('♛ 抛到紫蘑菇旁的金圈')
      else {
        const ready=STAR_PASS_IDS.findIndex(id=>w.passProgress(id).canBuy)
        if(ready>=0)pills.push('✦ 可签发 P'+(ready+1)+' 通行证')
      }
      if(s.keyPartsCollected.length)pills.push('零件 '+s.keyPartsCollected.length+'/5')
      if(w.basket.length) pills.push('鱼篓 '+w.basket.length)
      if(buffs.frenzy>0) pills.push('狂热冒泡 ×'+buffs.frenzy)
      if(buffs.legend>0) pills.push('传说甜饼 ×'+buffs.legend)
      if(buffs.oddity>0) pills.push('奇物爆米花 ×'+buffs.oddity)
      if(w.storageStatus!=='ok') pills.push(messages[w.storageStatus])
    }
    const buffEl=get('buffs')
    buffEl.innerHTML=pills.map(pill=>'<span>'+pill+'</span>').join('')
    buffEl.hidden=!pills.length
    get('haul').hidden=!record || !held && !dangling
    if(record){
      const def=SPECIES.get(record.speciesId)!
      get('species').textContent=b.fossil?'发光的鱼骨':def.nameZh
      const rarity=get('rarity')
      rarity.textContent=b.fossil?'等待倒放':RARITY_NAME[def.rarity]
      rarity.className=def.rarity
      get('mass').textContent=b.fossil?'':record.weightKg.toFixed(2)+' kg　'+titleOf(record)
      button('keep').textContent=g.full?'缸满，转入鱼篓':'放入鱼缸 '+w.tank.length+'/8'
      button('keep').hidden=!held || g.full
      button('grab').hidden=!dangling || b.fossil
      button('basket').hidden=!held
    }
    const a=this.action
    const acting=fight || p==='idle' || p==='bite_window' || p==='charging_cast'
    a.hidden=!!record
    a.disabled=!acting || travelling
    a.className=p
    a.querySelector('span')!.textContent=travelling?'换星中':p==='idle'?'抛竿':p==='charging_cast'?'松开抛竿':p==='bobber_flying'?(f.orbIndex>=0?'飞向水球':'飞向星塘'):
      p==='waiting_bite'?'等咬钩':p==='bite_window'?'扬竿！':fight?(q.timeReversed||q.cue==='scream'?'松开收线':g.auto?'自动收线':'按住收线'):f.stolen?'被夹走了':'断线了'
    a.querySelector('kbd')!.hidden=!acting || fight && g.auto
    a.title=fight?'按住电动收线 (空格或 A)':p==='bite_window'?'及时扬竿 (空格)':'按住蓄力，松开抛竿 (空格)'
    get('cancel').hidden=!fishing || p==='line_snapped'
    get('floor').hidden=fishing || !!record
    get('desk').hidden=fishing || !!record
    get('summon').hidden=!(table || record && !desk) || fishing || !!record
    get('stow').hidden=!desk || fishing || !!record
    get('actDivide').hidden=!!record || fishing
    get('overhead').hidden=!!record || fishing
    get('reset').hidden=fishing || !!record
    get('action').closest('nav')!.hidden=!!record
    const hint=get('hint')
    hint.classList.toggle('alert',p==='bite_window')
    let text=mobile?'点水面抛竿　·　拖动画圈':'点水面抛竿　·　拖动画圈　·　右键转视角　·　K 啵啵商店'
    if(table) text=desk?'点小电脑逛商店　·　点缸中鱼取出　·　点彩钮改装':'在腰高处画小圈，或点「移到面前」'
    else if(desk) text=mobile?'点小电脑卖鱼　·　点鱼取出':'点小电脑开商店　·　点缸中鱼取出　·　按空格继续抛竿'
    if(!table && !desk && p==='idle') text=localHint(g)||text
    if(p==='charging_cast') text=g.aimedOrb>=0?'瞄准水球了，松开破泡！':f.kingReady?'松开抛向金圈，挑战呆王鱼':'松开抛竿，星星标出落点'
    if(p==='bobber_flying' || p==='waiting_bite') text='留意红白浮标，等它下沉'
    if(p==='bite_window') text='咬钩啦！点一下，或向上轻划'
    if(fight) text=localHint(g)
    if(p==='line_snapped') text=f.stolen?'鱼被筷子夹走了，下次一上钩就快收线':'鱼线断了，变红时记得松一松'
    if(p==='idle' && f.missed && g.speech) text='鱼溜走啦！下次浮标一沉就扬竿'
    if(record){
      if(b.transferring) text=b.diving?'小钓手回家，手办进篓':b.phase==='to_tank'?'扑通，入缸！':'收进鱼篓…'
      else if(dangling&&b.fossil) text=localHint(g)
      else if(dangling) text=mobile?'点一下鱼，把它从钩上摘下来':'点鱼或按 G 摘鱼　·　也可直接拖进鱼缸'
      else if(held && record.speciesId==='rubber_carp') text='再按 G 捏捏小黄鸡　·　放入鱼缸或收进鱼篓'
      else if(held) text=g.full?'鱼缸满了，先放入鱼篓吧':mobile?'拖动转一转　·　点鱼缸放入':'拖动转一转　·　点鱼缸或按 T 放入　·　B 收进鱼篓'
      else text=''
    }
    if(travelling)text='正在换星　·　'+stage?.name
    hint.textContent=text
    hint.hidden=!text
    this.host.showTools()
  }
}
