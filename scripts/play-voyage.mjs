import assert from 'node:assert/strict'
import { planets,fromWorld,shootMark,shootPocket } from './world-evidence.mjs'

/** End-to-end M3 campaign, normal clock, isolated empty Chrome profile.
 * The only inputs are retail controls. No RNG seeding or storage writes. */
export async function playVoyage({page,visit,read,shoot,width,height}){
  const key=k=>page.keyboard.press(k)
  const click=selector=>page.click(selector,{timeout:8500})
  const game=async()=>(await read()).game
  const wait=(fn,arg,timeout=24000)=>page.waitForFunction(fn,arg,{timeout})
  const phase=p=>wait(p=>window.pondReport().game.phase===p,p)
  const body=b=>wait(b=>window.pondReport().game.body===b,b)
  const titles=['crooked_king','onsen_eel','shy_cheese_whale','orbit_goldfish','rewind_coelacanth']
  const starters=['gummy_worm','noodle_knot','cheese_puff','gummy_worm','rewind_battery']
  const v={mode:'fresh real-time play',landed:0,sold:0,coins:0,earned:0,spent:0,orders:0,journey:[],stages:[],purchases:[]}
  const seen=new Set()
  const start=Date.now()
  await visit('sim=1')
  assert.equal(await page.evaluate(()=>localStorage.getItem('cosmic-pond-mr.v1')),null)
  assert.equal((await game()).coins,0)
  async function buy(button,name){
    const s=await game()
    await click(button)
    const result=await game()
    const paid=s.coins-result.coins
    assert(paid>=0 && result.coins>=0)
    v.purchases.push({name,paid,remaining:result.coins})
    v.coins=result.coins
    v.spent+=paid
  }
  async function bait(id){
    if((await game()).bait===id)return
    await key('k')
    await click('[data-tab=food]')
    await click('#lures')
    await buy('[data-bait="'+id+'"]','lure '+id)
    assert.equal((await game()).bait,id)
    await click('#close')
  }
  await key('e')
  await page.check('#comfort')
  await click('#close')
  assert((await game()).auto)
  async function gear(){
    const s=await game()
    if(s.rod>=4||s.coins<([0,28,65,135][s.rod]+40))return
    await key('e')
    await buy('[data-track=rod]','rod tier '+(s.rod+1))
    assert.equal((await game()).rod,s.rod+1)
    await click('#close')
  }
  async function fish(index,hero){
    if((await read()).desk)await click('#stow')
    if(hero){
      await bait(starters[index])
      if(index===1)await wait(()=>window.pondReport().game.gimmick.elapsed%10<4.2)
      if(index===2)await wait(()=>window.pondReport().game.gimmick.cue==='inhale')
      if(index===3)await wait(()=>window.pondReport().game.gimmick.orbs[0].radius>.16)
    }else if(index>0) await bait('gummy_worm')
    const before=await read()
    assert.equal(before.game.coins,v.coins)
    const marks=[[.57,0,-.19],[-.43,0,-.245],[-.43,0,-.34],[0,0,0],[-.405,0,-.19]]
    if(hero&&index===3)await shootPocket(page,read,width,height)
    else if(hero || index===0 && before.game.kingReady){
      await shootMark(page,fromWorld(before,marks[index].map(n=>n*1.07),width,height))
    }else{
      // Sight the lower water on P4 to avoid hitting either airborne fish.
      const pos=index===3?[.05,0,.54]:[.246,0,.148]
      await shootMark(page,fromWorld(before,pos,width,height))
    }
    await phase('bite_window')
    if(hero&&index===2)assert((await game()).gimmick.sunCatch)
    if(hero&&index===1)assert((await game()).gimmick.hotCatch)
    await key('Space')
    await phase('reeling_fight')
    if(index===3)await key('q')
    await wait(()=>['line_snapped','popped_into_room'].includes(window.pondReport().game.phase))
    const result=await game()
    assert.equal(result.phase,'popped_into_room','automatic catch failed '+JSON.stringify(result.gimmick))
    await body('dangling')
    await wait(()=>!window.pondReport().game.sleepingBone)
    const s=await game()
    if(hero)assert.equal(s.species,titles[index])
    assert(s.pending && !seen.has(s.pending))
    seen.add(s.pending)
    v.landed++
    const first=!before.game.keyParts.includes(index+1)&&s.keyParts.includes(index+1)
    if(first) await shoot('voyage_p'+(index+1)+'_part',1,false,1070)
    await key('g')
    await body('held')
    await key('b')
    await phase('idle')
    assert.equal((await game()).basket,1)
    await key('k')
    const q=(await game()).quote
    assert.equal(q.count,1)
    await click('[data-sell-fish]:enabled')
    const after=await game()
    assert.equal(after.basket,0)
    assert.equal(after.coins,before.game.coins+q.coins)
    assert.equal(after.shop.ordersCompleted,v.orders+q.dust)
    v.coins+=q.coins
    v.orders+=q.dust
    v.earned+=q.coins
    v.sold++
    v.journey.push({stage:index+1,species:s.species,firstPart:first,kg:s.pendingFish.weightKg,
      crown:s.pendingFish.crown,quirk:s.pendingFish.quirk,price:q.coins,coins:v.coins,orders:v.orders})
    console.log('P'+(index+1),'catch',v.landed,s.species,first?'PART '+(index+1):'',v.coins,'coins',v.orders,'orders')
    await click('#close')
    if(index<3)await gear()
  }
  for(let i=0;i<5;i++){
    const at=v.landed
    for(;;){
      const s=await game(),next=s.passes[i+1],found=s.keyParts.includes(i+1)
      assert.equal(s.worldId,planets[i])
      if(found&&(i===4||next.canBuy))break
      assert(v.landed-at<40,'stuck at P'+(i+1)+' '+JSON.stringify(next))
      const cost=[0,16,12,0,32][i]
      const hero=!found&&i>0&&s.coins>=cost
      await fish(i,hero)
    }
    const s=await game()
    v.stages.push({stage:i+1,catches:v.landed-at,orders:v.orders,wallet:s.coins,parts:s.keyParts,seconds:Math.round((Date.now()-start)/1000)})
    await key('p')
    if(i===4){
      assert.equal(await page.locator('[data-pass=pass_p6]').count(),0)
      await shoot('voyage_five_parts',1,false,450)
      await click('#close')
      break
    }
    const pass='pass_p'+(i+2)
    await buy('[data-pass='+pass+']',pass)
    assert.equal((await game()).coins,s.coins-[120,260,420,620][i])
    assert.equal((await game()).worldId,planets[i])
    await page.waitForSelector('.stamp.issued')
    await shoot('voyage_pass_p'+(i+2),1,false,660)
    await click('[data-travel="'+planets[i+1]+'"]')
    await wait(n=>window.pondReport().game.station===n&&!window.pondReport().game.travelling,i+2)
    const after=await read()
    assert.equal(after.game.scenery,planets[i+1])
    assert.equal(after.activeStencilPonds,1)
    assert.equal(after.game.coins,v.coins)
    await page.reload()
    await wait(n=>window.pondReport?.().game?.station===n&&window.pondReport().fps>0,i+2)
    assert.equal((await game()).coins,v.coins)
  }
  const done=await game()
  assert.equal(v.landed,v.sold)
  assert.equal(done.coins,v.earned-v.spent)
  assert.deepEqual(done.keyParts,[1,2,3,4,5])
  assert.deepEqual(done.unlockedPonds,planets)
  assert.equal(Object.values(done.dex).reduce((a,b)=>a+b,0),v.landed)
  assert.equal(done.voyage.rounds.reduce((a,b)=>a+b,0),v.orders)
  await visit('sim=1')
  const restored=await game()
  assert.deepEqual(restored.voyage,done.voyage)
  assert.deepEqual(restored.keyParts,done.keyParts)
  assert.deepEqual(restored.shop,done.shop)
  assert.equal(restored.worldId,planets[4])
  await key(']')
  await wait(()=>window.pondReport().game.station===1&&!window.pondReport().game.travelling)
  assert.deepEqual((await game()).keyParts,done.keyParts)
  assert.equal((await game()).coins,v.coins)
  v.seconds=Math.round((Date.now()-start)/1000)
  v.dex=done.dex
  v.voyage=done.voyage
  console.log('PASS five parts, all fares paid, return trip and reload',JSON.stringify(v.stages))
  return v
}
