import { BAIT_IDS, type BaitId, type CaughtFishInstance, type PondWorldId } from '../types/contracts'
import { CHUM_IDS, STAR_PASS_IDS, type ChumId, type ShopTab, type StarPassId } from '../types/contracts-shop'
import {
  BAITS, RARITY_NAME, ROD_UPGRADES, SPECIES, STAGE_BY_ID, TUNER_UPGRADES,
} from '../gameplay/Angling'
import { MOON, MOODS, titleOf, worldClue } from '../gameplay/Voyage'
import { localHint, stationCue } from './WorldHints'
import { CHUM, ROUTE, localDiversity } from '../gameplay/BoopMart'
import type { Track, Purchase } from '../gameplay/WorkshopManager'
import type { DesktopMRSimulator } from '../sim/DesktopMRSimulator'
import { BOOK_PAGES, BOOK_SIZE, bookEntry, bookStrip, discoveries } from '../gameplay/CollectionBook'
import { icon, speciesIcon, worldIcon, FOOD_TAGS, BAIT_TITLES, BAIT_TAGS, SHORT_WORLDS, GEAR_TAGS } from './WorkshopIcons'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const coin='<i class="coin" aria-hidden="true">★</i>'
const messages={
  memory:'存储不可用，进度仅保留到关闭本页。', recovered:'已从上一次完整存档恢复。',
  corrupt:'无法读取旧存档，已启用新进度。', ok:'本机浏览器自动存档'
}
const disable=(off:boolean)=>off?' disabled':''
const pageSize=6
const crowns=(giant:boolean,mini:boolean)=>'<span class="crowns"><i class="'+(giant?'won':'')+'" title="大金冠">'+
  icon('crown')+'</i><i class="little '+(mini?'won':'')+'" title="小金冠">'+icon('crown')+'</i></span>'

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
  private entry=-1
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
    button('dex').innerHTML=icon('book')+'<span>鱼鉴</span>'
    button('dex').onclick=()=>this.show('dex')
    get('tab-dex').onclick=e=>{
      const btn=(e.target as Element).closest('button')
      if(!btn||btn.disabled)return
      const previous=this.entry
      if(btn.hasAttribute('data-dex-page')){
        this.page=Number(btn.dataset.dexPage)
        this.entry=-1
      }else if(btn.hasAttribute('data-entry'))this.entry=Number(btn.dataset.entry)
      else this.entry=-1
      this.dex()
      this.body.scrollTop=0
      const key=this.entry>=0?'[data-back]':previous>=0&&btn.hasAttribute('data-back')?'[data-entry="'+previous+'"]':'[data-dex-page="'+this.page+'"]'
      this.panel.querySelector<HTMLButtonElement>(key)?.focus({preventScroll:true})
    }
    button('close').onclick=()=>this.panel.close()
    this.panel.onclose=()=>{this.confirm=false;this.receipt=undefined;this.refresh()}
    this.panel.onclick=e=>{
      if(e.target!==this.panel) return
      const r=this.panel.getBoundingClientRect()
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) this.panel.close()
    }
    this.panel.onkeydown=e=>{
      if(e.code==='Escape' && this.tab==='dex' && this.entry>=0){
        e.preventDefault()
        this.panel.querySelector<HTMLButtonElement>('[data-back]')?.click()
        return
      }
      if(e.code==='KeyK'||e.code==='KeyJ'){e.preventDefault();e.stopPropagation();this.panel.close();return}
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
    const book=tab==='dex'
    this.page=book?Math.max(0,BOOK_PAGES.findIndex(p=>p.id===this.game.workshop.state.selectedPond)):0
    this.entry=-1
    this.panel.classList.toggle('book-open',book)
    get('shopName').innerHTML=book?'宇宙鱼鉴<small>COSMIC DEX</small>':'啵啵商店<small>BOOPMART</small>'
    get('close').setAttribute('aria-label',book?'关闭宇宙鱼鉴':'关闭啵啵商店')
    get('dex-count').hidden=!book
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
    get('mascot').innerHTML=icon(this.tab==='dex'?'book':'bot')
    get('purse').textContent=String(s.starCoins)
    get('dust').textContent=String(w.shop.stardust)
    get('badgeMarket').textContent=String(w.basket.length+w.tank.length)
    get('badgePass').textContent=w.shop.unlockedPasses.length+'/6'
    switch(this.tab){
      case 'market':this.market();break
      case 'food':this.food();break
      case 'pass':this.passes();break
      case 'gear':this.gear();break
      case 'dex':this.dex()
    }
  }
  private market(){
    const g=this.game,w=g.workshop,s=w.state,order=w.order,def=SPECIES.get(order.speciesId)!
    const q=w.quote(),all=[...w.basket,...w.tank],pages=Math.ceil(all.length/pageSize)
    const progress=w.shop.orderProgress
    get('order').innerHTML='<div class="order-fish" title="'+def.nameZh+'">'+speciesIcon(def.id)+'</div>'+
      '<strong>悬赏</strong><b>×1.8</b><span class="progress" aria-label="已交 '+progress+' 条">'+
      '<progress max="'+order.quantity+'" value="'+progress+'"></progress>'+progress+' / '+order.quantity+'</span>'
    get('capacity').innerHTML=icon('basket')+w.basket.length+icon('tank')+w.tank.length+'/8'
    get('pendingBox').textContent=g.catchRecord?(g.body.phase==='held'?'手里的鱼要先入缸或进篓，才能上架。':'先摘下钩上的鱼，入缸或进篓后就能卖。'):''
    this.page=Math.max(0,Math.min(this.page,pages-1))
    this.entries=all.slice(pageSize*this.page,pageSize*(this.page+1))
    get('residents').innerHTML=this.entries.length?this.entries.map((f,i)=>{
      const d=SPECIES.get(f.speciesId)!,id=f.instanceId,tank=w.tank.includes(f),favorite=w.isLocked(id)
      const label=d.nameZh+' · '+f.weightKg.toFixed(2)+' kg '+titleOf(f)
      const row=' data-row="'+i+'"',value=w.unitPrice(f)
      const action=tank?'从缸中取出':g.full?'鱼缸已满':'从鱼篓放入缸'
      return '<article class="fish-row tile '+d.rarity+(favorite?' favorite':'')+'" title="'+label+'">'+
        '<button class="take"'+row+(tank?' data-fish':' data-to-tank')+disable(!g.canCast||!tank&&g.full)+
        ' aria-label="'+action+d.nameZh+'" title="'+action+'">'+icon(tank?'tank':'basket')+'</button>'+
        '<button class="lock" aria-pressed="'+favorite+'" aria-label="'+(favorite?'取消收藏':'锁定收藏')+d.nameZh+'"'+
        ' title="'+(favorite?'取消收藏':'锁定防误卖')+'" data-lock'+row+'>'+(favorite?'★':'☆')+'</button>'+
        (f.crown==='none'?'':'<span class="size-medal">'+icon('crown')+(f.crown==='mini_gold'?'小金':'大金')+'</span>')+
        speciesIcon(d.id)+'<button class="sellOne" data-sell-fish'+row+disable(favorite)+
        ' aria-label="卖出'+label+'，'+value+' 星币">'+(favorite?'★ 锁':coin+' '+value)+'</button></article>'
    }).join(''):'<div class="empty-note">'+icon('basket')+'<strong>鱼篓空空</strong><small>摘下鱼，放进鱼篓或鱼缸</small></div>'
    get('pages').innerHTML=pages>1?
      '<button data-turn="-1"'+disable(!this.page)+'>上一页</button>'+(this.page+1)+' / '+pages+
      '<button data-turn="1"'+disable(this.page+1>=pages)+'>下一页</button>':''
    button('sellAll').disabled=!q.count
    button('sellAll').innerHTML='批量卖出　'+coin+' '+q.coins
    get('protect').textContent=(all.length-q.count?'★ 已锁 '+(all.length-q.count):'☆ 锁定防卖')+
      (s.shop.unlockedPasses.includes('pass_p2')?'　·　星湖加成 10%':'')
  }
  private food(){
    const g=this.game,w=g.workshop,s=w.state,a=w.shop.activeChum,blocked=!!a || !g.canCast
    button('special').setAttribute('aria-pressed',String(!this.lures))
    button('lures').setAttribute('aria-pressed',String(this.lures))
    get('foods').hidden=this.lures
    get('baits').hidden=!this.lures
    get('foodStatus').textContent=this.lures?'':a?CHUM[a.id].name+' · 余 '+a.castsLeft+' 竿':
      !g.canCast?'先安置渔获':''
    if(!this.lures){
      get('foods').innerHTML=CHUM_IDS.map(id=>{
        const item=CHUM[id],active=a?.id===id,tag=FOOD_TAGS[id]
        return '<article class="food-card tile '+id+'" title="'+item.benefit+'">'+
          '<button class="choose buy" data-food="'+id+'"'+disable(blocked||s.starCoins<item.price)+'>'+
          icon(id)+'<strong>'+item.name+'</strong><span class="tag">'+icon(tag[0])+tag[1]+'</span>'+
          '<b class="cost">'+(active?'余 '+a.castsLeft+' 竿':coin+item.price)+'</b></button></article>'
      }).join('')+'<div class="exchange"><button data-dust data-food="bubble_chum"'+disable(blocked||s.shop.stardust<2)+
        '>✦ 2　→　'+icon('bubble_chum')+' 快咬粉</button></div>'
      return
    }
    get('baits').innerHTML=BAIT_IDS.map((bait,i)=>{
      const data=BAITS[bait],active=bait===s.equippedBait, owned=s.m2.baits.includes(bait)
      return '<article class="tile" title="'+data.name+' · '+data.benefit+'"><button class="choose" data-bait="'+bait+
        '" aria-pressed="'+active+'"'+disable(active||!owned&&s.starCoins<data.price)+'>'+icon(bait)+
        '<strong>'+BAIT_TITLES[i]+'</strong><span class="tag">'+BAIT_TAGS[i]+'</span>'+
        '<b class="cost">'+(active?'✓ 已装':owned?'换上':coin+data.price)+'</b></button></article>'
    }).join('')
  }
  private passes(){
    const g=this.game,w=g.workshop,s=w.state
    get('passIntro').innerHTML=icon('tools')+s.keyPartsCollected.length+'/5　'+icon('bounty')+s.shop.ordersCompleted+
      (g.catchRecord?'　先安置渔获':'')
    get('passes').innerHTML=STAR_PASS_IDS.map((id,i)=>{
      const p=w.passProgress(id),current=s.selectedPond===p.world
      const part=s.keyPartsCollected.some(n=>n===i+1)
      const progress=!p.available?'集齐 5 枚零件':p.issued?
        icon('book')+localDiversity(s,i)+'/5　'+icon('tools')+(part?'✓':'◇'):
        icon('book')+Math.min(p.caught,p.target)+'/'+p.target+'　'+
        (i===1?icon('crown')+(p.hasKing?'✓':'0/1'):icon('bounty')+Math.min(p.orders,p.orderTarget)+'/'+p.orderTarget)
      const dest=p.available && p.issued && !current
      const attr=dest?' data-travel="'+p.world+'"':!p.issued&&p.available?' data-pass="'+id+'"':''
      const footer=!p.available?'预告':current?'✓ 当前':dest?'前往 ↗':coin+p.price
      const note=ROUTE[i]!.name+' · '+(p.issued?worldClue(p.world):p.hint)
      return '<article title="'+note+'" class="ticket tile p'+(i+1)+(p.issued?' valid-ticket':'')+(current?' here':'')+'">'+
        '<button class="choose"'+attr+disable(!(dest?g.canTravel:p.canBuy))+' aria-label="P'+(i+1)+' '+note+'">'+
        '<span class="code">P'+(i+1)+'</span>'+worldIcon(i)+'<strong>'+SHORT_WORLDS[i]+'</strong>'+
        '<span class="tag">'+progress+'</span><b class="cost">'+footer+'</b></button>'+
        (p.issued&&i?'<div class="stamp" aria-label="已签发">✓</div>':'')+'</article>'
    }).join('')
  }
  private gear(){
    const w=this.game.workshop,s=w.state
    get('tracks').innerHTML=(['rod','tuner'] as const).map((track,i)=>{
      const rod=track==='rod',tier=rod?s.rodTier:s.tunerTier,list=rod?ROD_UPGRADES:TUNER_UPGRADES
      const current=list[tier-1]!,next=tier===4?undefined:list[tier]
      return '<article class="tile" title="'+current.name+' · '+(next??current).benefit+'">'+
        '<button class="choose" data-track="'+track+'"'+disable(!next||s.starCoins<next.price)+'>'+
        icon(track)+'<strong>'+(rod?'钓竿':'调频仪')+' T'+tier+'</strong>'+
        '<span class="tag">'+GEAR_TAGS[i]![tier-1]+'</span><b class="cost">'+(next?coin+next.price:'✓ 满级')+'</b></button></article>'
    }).join('')
    const canFeed=w.tank.some(f=>w.fedLevel(f.instanceId)<2)
    get('tankFood').innerHTML='<article class="tile" title="全缸增重 25%，身价增加 35%，每条最多两次">'+
      '<button class="choose" data-feed'+disable(!canFeed || s.starCoins<18)+'>'+icon('star_pellets')+
      '<strong>喂全缸</strong><span class="tag">增重 25%</span><b class="cost">'+coin+' 18</b></button></article>'
    this.comfort.checked=this.game.auto
    get('storage').textContent=messages[w.storageStatus]
    get('storage').className=w.storageStatus==='ok'?'':'warning'
  }
  private dex(){
    const s=this.game.workshop.state,p=BOOK_PAGES[this.page]!,strip=bookStrip(this.page)
    const grid=get('dex-grid'),detail=get('dex-detail')
    get('dex-count').textContent=discoveries(s)+' / '+BOOK_SIZE
    get('dex-nav').innerHTML=BOOK_PAGES.slice(strip.begin,strip.end).map((page,n)=>
      '<button data-dex-page="'+(n+strip.begin)+'" aria-label="'+page.title+'" title="'+page.title+
      '" aria-pressed="'+(page===p)+'">'+worldIcon(page.world)+page.short+'</button>').join('')+
      (strip.next<0?'':'<button data-dex-page="'+strip.next+'">›</button>')
    const def=p.species[this.entry]
    grid.hidden=!!def
    detail.hidden=!def
    if(!def){
      detail.innerHTML=''
      grid.innerHTML=p.species.map((f,i)=>{
        const d=bookEntry(s,f)
        const tags=d.quirks.map(q=>'<i title="'+MOODS[q]+'">'+icon(q)+'</i>').join('')
        const clue=f.preferredBait==='any'?'探索奇物':BAITS[f.preferredBait].name
        return '<article class="tile '+(d.found?f.rarity:'mystery')+'">'+
          '<button aria-label="'+(d.found?f.nameZh+' ×'+d.count:'未发现 · '+clue)+'" data-entry="'+i+'"'+disable(!d.found)+'>'+
          (d.found?crowns(d.giant,d.mini):'')+speciesIcon(f.id,!d.found)+
          (d.found?'<span class="facets">'+tags+'</span><strong>'+d.max+' <em>×'+d.count+'</em></strong>':
            '<span class="clue" title="'+clue+'">'+icon(d.clue)+'</span>')+'</button></article>'
      }).join('')
      return
    }
    const d=bookEntry(s,def)
    detail.innerHTML='<button data-back>‹　'+p.title+'</button><div class="specimen-view">'+
      '<div class="display '+def.rarity+'">'+speciesIcon(def.id)+'</div><div class="stats">'+
      '<strong>'+def.nameZh+'</strong><span>钓获 ×'+d.count+'</span><span class="facets">'+
      d.quirks.map(q=>'<i title="'+MOODS[q]+'">'+icon(q)+'</i>').join('')+'</span>'+
      '<div><b>'+icon('crown')+' 大金 '+(d.giant?'✓':'—')+'</b><b>'+icon('crown')+' 小金 '+(d.mini?'✓':'—')+'</b></div>'+
      '<div><b>最大 '+d.max+'</b><b>'+d.minLabel+' '+d.min+'</b></div></div></div>'+
      '<div class="quip">'+icon('bot')+def.boopBotQuipZh+'</div>'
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
    button('dex').disabled=button('shop').disabled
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
    let text=button('floor').getAttribute('aria-pressed')==='true'?'拖动画圈 · 重新开塘':
      mobile?'按住蓄力　·　滑动瞄准　·　松开抛竿':'按住左键或空格蓄力　·　移动瞄准　·　松开抛竿'
    if(table) text=desk?'左边卖鱼　·　中间取鱼　·　右边看鱼鉴':'在腰高处画小圈，或点「移到面前」'
    else if(desk) text='左边卖鱼　·　中间取鱼　·　右边看鱼鉴'
    if(!table && !desk && p==='idle') text=localHint(g)||text
    if(p==='charging_cast') text=g.aimedOrb>=0?'瞄准水球了，松开破泡！':f.flight.rim?'将碰池沿 · 轻一点':'瞄准星星 · 松开抛竿'
    if(p==='bobber_flying' || p==='waiting_bite') text=f.bumpedRim?'碰到塘沿，已弹回水面':'留意红白浮标，等它下沉'
    if(p==='bite_window') text='咬钩啦！点一下，或向上轻划'
    if(fight){
      text=g.reelState==='release'?'放线中　·　张力快速下降':
        localHint(g)||(g.visual==='danger'?'松开收线　·　向上滚轮放线':g.visual==='taut'?'放慢摇轮　·　Shift 稳竿':
        g.reelState==='near'?'握住转盘　·　顺时针收线':f.struggling?'鱼在发力　·　向上滚轮放线':'趁现在收线　·　按住 A 或顺时针摇轮')
    }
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
