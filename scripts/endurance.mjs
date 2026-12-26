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
    earned:0,spent:0,tankPeak:0,allSpecies:{},upgrades:0,baits:1}
  const shot=async(name,delay=240)=>shoot(name,1,false,delay)
  const hit=async()=>{
    if((await read()).desk) await page.click('#stow')
    await page.mouse.click(...screen([-.41,0,-.256]))
    await phase('bite_window')
    await page.keyboard.press('Space')
    await phase('reeling_fight')
  }
  const landed=async()=>{
    await body('leaping')
    const s=await game()
    assert(s.pending && s.species)
    summary.caught++
    summary.allSpecies[s.species]=(summary.allSpecies[s.species]??0)+1
    return s
  }
  const sell=async()=>{
    const s=await game()
    const value=Number(await page.textContent('#price'))
    assert(value>0)
    await page.keyboard.press('s')
    await page.keyboard.press('s')
    await phase('idle')
    const after=await game()
    assert.equal(after.coins,s.coins+value)
    assert.equal(after.pending,null)
    summary.sold++
    summary.earned+=value
  }
  const enableAuto=async()=>{
    await page.keyboard.press('e')
    await page.check('#comfort')
    await page.click('#close')
    assert((await game()).auto)
  }
  const crank=async(fast)=>{
    const point=i=>[width/2+118*Math.cos(i),height/2+118*Math.sin(i)]
    await page.mouse.move(...point(0))
    await page.mouse.down()
    for(let i=1;i<=640;i++){
      await page.mouse.move(...point(i*(fast?.76:.111)))
      const s=await game()
      if(s.phase!=='reeling_fight') break
      if(!fast) await page.waitForTimeout(13)
    }
    await page.mouse.up()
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
  await body('bouncing')
  await page.click('#summon')
  await page.waitForTimeout(590)
  const {tank,position}=await game()
  await page.mouse.move(...screen(position))
  await page.mouse.down()
  await page.mouse.move(...screen(tank),{steps:18})
  await page.mouse.up()
  await phase('idle')
  assert.equal((await save()).m2.tank[0].instanceId,first.pending)
  summary.drag=true
  await enableAuto()
  console.log('PASS missed bite, mute, snap, manual crank only, direct fish drag')
  for(let i=1;i<8;i++){
    await hit()
    const s=await landed()
    await page.keyboard.press('f')
    await phase('idle')
    const current=await save()
    assert.equal(current.m2.tank[i].instanceId,s.pending)
    assert.equal((await game()).deskCount,i+1)
    summary.tankPeak=i+1
    console.log('Tank',i+1,'/ 8',s.species)
  }
  await shot('sim_tank_full',850)
  await page.click('#shop')
  assert.equal(await page.locator('#residents button').count(),8)
  await shot('sim_residents')
  await page.click('#close')
  await visit('sim=1')
  const saved=await save()
  assert.equal(saved.m2.tank.length,8)
  assert.equal(new Set(saved.m2.tank.map(f=>f.instanceId)).size,8)
  assert((await game()).auto)
  await hit()
  const ninth=await landed()
  await page.keyboard.press('f')
  assert.equal((await game()).pending,ninth.pending)
  assert(await page.isDisabled('#keep'))
  await body('bouncing')
  await page.click('#summon')
  await shot('sim_ninth_fish',520)
  await sell()
  assert.equal((await game()).deskCount,8)
  for(let i=7;i>=0;i--){
    await page.click('#shop')
    await page.click('[data-fish="'+i+'"]')
    await body('held')
    assert.equal((await game()).pending,saved.m2.tank[i].instanceId)
    await sell()
  }
  assert.equal((await game()).deskCount,0)
  console.log('PASS 8 residents, reload, overflow protection, 9 exact-once sales, earned',summary.earned)
  const buys=[
    ['bait','rewind_battery',32],['rod',2,28],['rod',3,65],['tuner',2,24],['tuner',3,58],
    ['bait','mini_duck_lure',65],['rod',4,135],['tuner',4,120],['bait','cheese_puff',12],
    ['bait','noodle_knot',16],['bait','catnip_marble',24],
  ]
  for(const [key,value,cost] of buys){
    while((await game()).coins<cost){
      assert(summary.caught<90,'unexpectedly slow upgrade progression')
      await hit()
      await landed()
      await sell()
    }
    const before=(await game()).coins
    await page.click('#shop')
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
  for(const id of (await save()).m2.baits){
    if(id!==(await game()).bait) await page.click('[data-bait="'+id+'"]')
  }
  assert.equal((await game()).coins,end.coins)
  await shot('sim_upgrades_full')
  await page.click('#close')
  const state=await save()
  assert.equal(Object.values(state.dexCatchCounts).reduce((a,b)=>a+b,0),summary.caught)
  assert.equal(summary.caught,summary.sold)
  console.log('PASS full progression',JSON.stringify(summary))
  return summary
}
