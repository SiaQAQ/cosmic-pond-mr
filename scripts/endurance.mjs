import assert from 'node:assert/strict'
import { Vector3 } from 'three'

/** Long simulation on a clean, temporary Chrome profile. All currency and
 * catches are earned through foreground UI events at the normal game speed. */
export async function endurance({visit,page,read,shoot,c,width,height}){
  const game=async()=>(await read()).game
  async function until(key,value){
    try{
      await page.waitForFunction(([k,v])=>window.pondReport().game[k]===v,[key,value],{timeout:90000})
    }catch(error){
      console.error('Waiting for',key,value,'last snapshot',await read())
      throw error
    }
  }
  const phase=p=>until('phase',p)
  const body=b=>until('body',b)
  const screen=p=>{
    const v=new Vector3(...p).project(c)
    return [(v.x+1)*width/2,(1-v.y)*height/2]
  }
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cosmic-pond-mr.v1')))
  const summary={missed:false,snapped:false,manual:false,drag:false,caught:0,sold:0,
    earned:0,spent:0,clue:false,chums:0,orders:0,tankPeak:0,allSpecies:{},upgrades:0,baits:1}
  const shot=async(name,delay=240)=>shoot(name,1,false,delay)
  const hit=async()=>{
    if((await read()).desk) await page.click('#stow')
    const clue=(await game()).kingReady
    if(clue) summary.clue=true
    await page.mouse.move(...screen(clue?[.57*1.07,0,-.19*1.07]:[-.41,0,-.256]))
    await page.mouse.down()
    await phase('charging_cast')
    await page.waitForFunction(()=>window.pondReport().game.charge>=.47)
    await page.mouse.up()
    await phase('bite_window')
    if(clue) assert((await game()).kingStrike,'cast into the gold ring did not attract the king')
    await page.keyboard.press('Space')
    await phase('reeling_fight')
  }
  const landed=async()=>{
    await body('dangling')
    const s=await game()
    assert(s.pending && s.species)
    if(s.kingStrike) assert.equal(s.species,'crooked_king')
    summary.caught++
    summary.allSpecies[s.species]=(summary.allSpecies[s.species]??0)+1
    return s
  }
  const sale=async(all=false,confirm=false)=>{
    const s=await game(),q=s.quote
    assert(q.coins>0 && q.count)
    if(!all) assert.equal(q.count,1)
    if(all) {
      await page.click('#sellAll')
      assert.equal((await game()).coins,s.coins)
      if(confirm){
        await shot('sim_confirm_sale')
        await page.click('#backSale')
        assert.deepEqual((await game()).quote,q)
        await page.click('#sellAll')
      }
      await page.click('#confirmSale')
    } else await page.click('[data-sell-fish]:enabled')
    const after=await game()
    assert.equal(after.coins,s.coins+q.coins)
    assert.equal(after.shop.stardust,s.shop.stardust+q.dust)
    assert.equal(after.quote.count,0)
    assert.equal(after.pending,null)
    if(q.dust) {
      assert.notEqual(after.order.speciesId,s.order.speciesId)
      assert.equal(after.shop.orderProgress,0)
      summary.orders++
    }
    summary.sold+=q.count
    summary.earned+=q.coins
    return q
  }
  const catchAndSell=async()=>{
    assert(summary.caught<120,'unexpectedly slow upgrade progression')
    await hit()
    await landed()
    await page.keyboard.press('g')
    await body('held')
    await page.keyboard.press('b')
    await phase('idle')
    await page.keyboard.press('k')
    await sale()
    await page.click('#close')
  }
  const afford=async cost=>{
    while((await game()).coins<cost) await catchAndSell()
  }
  const enableAuto=async()=>{
    await page.keyboard.press('e')
    await page.check('#comfort')
    await page.click('#close')
    assert((await game()).auto)
  }
  const crank=async(fast)=>{
    const start=await game(),[x,y]=screen(start.crankHub)
    const point=i=>[x+83*Math.cos(i),y+83*Math.sin(i)]
    await page.mouse.move(...point(0))
    await page.mouse.down()
    // Use real pointer travel time. A rounded animation timestamp can
    // alternate between zero and a double-sized step on a 60 Hz display.
    let last=performance.now(),angle=0,resting=false,restTime=0,rests=0
    for(let i=0;i<1800;i++){
      const s=await game()
      if(s.phase!=='reeling_fight')break
      const now=performance.now()
      if(s.gimmick.elapsed-start.gimmick.elapsed>21)throw Error('manual winding stalled at '+s.progress)
      // A person stops to slacken the line and resumes in the safe
      // colour. A single cut-off made the mouse stutter on/off at 60 Hz.
      if(!fast && s.tension>=.71 && !resting){resting=true;rests++}
      else if(s.tension<=.43)resting=false
      if(resting)restTime+=(now-last)*.001
      else{
        angle+=Math.min(.95,(now-last)*.001*(fast?18:2*Math.PI))
        await page.mouse.move(...point(angle))
      }
      last=now
      await page.waitForTimeout(11)
    }
    await page.mouse.up()
    const result=await game()
    assert.equal(result.phase,fast?'line_snapped':'popped_into_room')
    assert(result.ratchets>0)
    if(!fast){
      summary.manualRests=rests
      summary.manualRestSeconds=restTime
      summary.manualTarget=start.requiredTurns
      summary.manualTurns=angle/(Math.PI*2)
      summary.manualSeconds=result.gimmick.elapsed-start.gimmick.elapsed
      summary.manualRatchets=result.ratchets
    }
  }
  await visit('sim=1')
  assert.equal((await game()).coins,0)
  assert.equal((await game()).audio,false)
  await page.click('#action')
  await phase('waiting_bite')
  assert((await game()).audio)
  await page.click('#audio')
  await phase('bite_window')
  await phase('idle')
  assert((await game()).missed)
  summary.missed=true
  await page.click('#action')
  assert.equal((await game()).audio,false,'muting must survive recasts')
  await phase('bite_window')
  await page.mouse.move(745,544)
  await page.mouse.down()
  await page.mouse.move(743,491,{steps:4})
  await page.mouse.up()
  await phase('reeling_fight')
  await crank(true)
  await phase('line_snapped')
  assert.equal((await game()).pending,null)
  await shot('sim_snap',90)
  summary.snapped=true
  await phase('idle')
  await hit()
  await crank(false)
  const first=await landed()
  summary.manual=true
  summary.manualSpecies=first.species
  console.log('Manual reel',first.species,summary.manualTurns,'turns',summary.manualSeconds,'s',summary.manualRatchets,'clicks')
  // Drag the actual suspended fish. Crossing the drag threshold brings
  // the aquarium into reach, so the drop only needs one pointer gesture.
  const start=screen((await game()).position)
  await page.mouse.move(...start)
  await page.mouse.down()
  await page.mouse.move(start[0]+16,start[1]+4)
  await body('held')
  await page.waitForTimeout(510)
  await page.mouse.move(...screen((await game()).tank),{steps:18})
  await page.mouse.up()
  await phase('idle')
  assert.equal((await save()).m2.tank[0].instanceId,first.pending)
  summary.drag=true
  await enableAuto()
  console.log('PASS missed bite, mute, snap, manual crank only, direct fish drag')
  for(let i=1;i<8;i++){
    await hit()
    const s=await landed()
    await page.keyboard.press('g')
    await body('held')
    await page.keyboard.press('t')
    await phase('idle')
    const current=await save()
    assert.equal(current.m2.tank[i].instanceId,s.pending)
    assert.equal((await game()).deskCount,i+1)
    summary.tankPeak=i+1
    console.log('Tank',i+1,'/ 8',s.species)
  }
  await shot('sim_tank_full',850)
  await page.click('#shop')
  assert.equal(await page.locator('#residents [data-fish]').count(),6)
  await page.click('[data-turn="1"]')
  assert.equal(await page.locator('#residents [data-fish]').count(),2)
  await page.click('[data-turn="-1"]')
  await page.click('[data-lock][data-row="0"]')
  assert.equal((await game()).quote.count,7)
  await shot('sim_residents')
  await page.click('#close')
  await visit('sim=1')
  const saved=await save()
  assert.equal(saved.m2.tank.length,8)
  assert.equal(new Set(saved.m2.tank.map(f=>f.instanceId)).size,8)
  assert.deepEqual(saved.shop.locked,[first.pending])
  assert((await game()).auto)
  await hit()
  const ninth=await landed()
  await page.keyboard.press('g')
  await body('held')
  await shot('sim_ninth_fish',520)
  assert(await page.locator('#keep').isHidden())
  await page.keyboard.press('t')
  await phase('idle')
  assert.equal((await game()).deskCount,8)
  assert.equal((await game()).coins,0)
  assert.equal((await save()).shop.basket[0].instanceId,ninth.pending)
  await page.mouse.click(...screen((await game()).bot))
  await page.waitForSelector('#workshop[open]')
  await shot('sim_basket_and_tank',365)
  const bulk=await sale(true,true)
  assert.equal(bulk.count,8)
  assert.equal(bulk.tankCount,7)
  assert.equal((await game()).deskCount,1)
  assert.equal((await save()).m2.tank[0].instanceId,first.pending)
  await shot('sim_order_receipt')
  await page.click('[data-lock]')
  await sale()
  await page.click('#close')
  assert.equal((await game()).deskCount,0)
  console.log('PASS 8 residents, reload, overflow protection, 9 exact-once sales, earned',summary.earned)
  while(!(await game()).pass.canBuy) {
    assert(summary.caught<24,'first stage could not be completed')
    await catchAndSell()
  }
  const qualified=await game()
  assert(qualified.pass.caught>=4 && qualified.pass.hasKing)
  await page.keyboard.press('k')
  await page.click('[data-tab="pass"]')
  await shot('sim_pass_eligible',320)
  await page.click('[data-pass="pass_p2"]')
  await page.waitForSelector('.stamp.issued')
  await shot('sim_pass_stamp',670)
  await page.click('#close')
  summary.spent+=120
  summary.passCatch=summary.caught
  assert.equal((await game()).coins,qualified.coins-120)
  await visit('sim=1')
  assert.deepEqual((await game()).shop.unlockedPasses,['pass_p1','pass_p2'])
  assert.deepEqual((await game()).unlockedPonds,['shroomlight_reef','cosmic_ramen_bowl'])
  assert.equal((await game()).worldId,'shroomlight_reef')
  assert((await game()).auto)
  console.log('PASS P2 activation, stamp, save and +10% badge after',summary.caught,'catches')
  for(const [id,price] of [['bubble_chum',25],['calm_mint_drops',35],['giant_puff_treat',50],['rainbow_shiny_flakes',70]]){
    await afford(price)
    if((await read()).desk) await page.click('#stow')
    const before=(await game()).coins
    await page.keyboard.press('k')
    await page.click('[data-tab="food"]')
    await page.click('[data-food="'+id+'"].buy')
    await page.waitForSelector('#workshop[open]',{state:'detached'})
    await shot('sim_chum_'+id,410)
    assert.deepEqual((await game()).shop.activeChum,{id,castsLeft:3})
    assert.equal((await game()).coins,before-price)
    summary.spent+=price
    await visit('sim=1')
    for(let i=0;i<3;i++){
      assert.equal((await game()).shop.activeChum.castsLeft,3-i)
      await catchAndSell()
    }
    assert.equal((await game()).shop.activeChum,null)
    summary.chums++
    console.log('PASS',id,'3 casts over reload')
  }
  const buys=[
    ['bait','rewind_battery',32],['rod',2,28],['rod',3,65],['tuner',2,24],['tuner',3,58],
    ['bait','mini_duck_lure',65],['rod',4,135],['tuner',4,120],['bait','cheese_puff',12],
    ['bait','noodle_knot',16],['bait','catnip_marble',24],
  ]
  for(const [key,value,cost] of buys){
    await afford(cost)
    const before=(await game()).coins
    await page.click('#shop')
    await page.click(key==='bait'?'[data-tab="food"]':'[data-tab="gear"]')
    if(key==='bait') await page.click('#lures')
    await page.click(key==='bait'?'[data-bait="'+value+'"]':'[data-track="'+key+'"]')
    assert.equal((await game())[key],value)
    assert.equal((await game()).coins,before-cost)
    summary.spent+=cost
    if(key==='bait') summary.baits++
    else summary.upgrades++
    console.log('PASS',key,value,'earned',summary.earned,'spent',summary.spent)
    await page.click('#close')
  }
  await visit('sim=1')
  const end=await game()
  assert.equal(end.coins,summary.earned-summary.spent)
  assert.equal(end.rod,4)
  assert.equal(end.tuner,4)
  assert.equal((await save()).m2.baits.length,6)
  await shot('sim_upgraded')
  await page.click('#shop')
  await page.click('[data-tab="food"]')
  await page.click('#lures')
  for(const id of (await save()).m2.baits){
    if(id!==(await game()).bait) await page.click('[data-bait="'+id+'"]')
  }
  assert.equal((await game()).coins,end.coins)
  await shot('sim_all_lures')
  await page.click('[data-tab="gear"]')
  await shot('sim_upgrades_full')
  await page.click('#close')
  const state=await save()
  assert.equal(Object.values(state.dexCatchCounts).reduce((a,b)=>a+b,0),summary.caught)
  assert.equal(summary.caught,summary.sold)
  console.log('PASS full progression',JSON.stringify(summary))
  return summary
}
