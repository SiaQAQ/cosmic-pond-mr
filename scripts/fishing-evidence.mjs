import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {shootMark} from './world-evidence.mjs'

/** These tests use pointer, keyboard, and DOM actions only. The public
 * pondReport is read for timing, just like a player watching the bobber. */
export async function fishingEvidence({visit,page,read,shoot,c,width,height}){
  const game=async()=>(await read()).game
  const phase=p=>page.waitForFunction(p=>window.pondReport().game.phase===p,p,{timeout:16000})
  const body=b=>page.waitForFunction(b=>window.pondReport().game.body===b,b,{timeout:16000})
  const screen=p=>{
    const v=new Vector3(...p).project(c)
    return [(v.x+1)*width/2,(1-v.y)*height/2]
  }
  await visit('sim=1')
  assert.equal(await page.locator('#tension,#meter,#lineState,#progress,footer .bar').count(),0,'bottom tension bar must be removed')
  await page.mouse.move(545,352)
  await page.keyboard.down('Space')
  await phase('charging_cast')
  await page.waitForFunction(()=>window.pondReport().game.charge>=.51)
  assert((await game()).charge>0 && (await game()).audio)
  await shoot('sim_sling_preview',1,true,0)
  await page.waitForFunction(()=>window.pondReport().game.charge>.99)
  await shoot('sim_sling_rim_aim',1,true,0)
  // A full draw stays still while the player decides when to release.
  await page.waitForFunction(()=>{const g=window.pondReport().game;return g.charge>.975 && g.shot.rim})
  await page.keyboard.up('Space')
  await phase('bobber_flying')
  assert((await game()).shot.rim,JSON.stringify((await game()).shot))
  await shoot('sim_cast',1,true,94)
  await page.waitForFunction(()=>window.pondReport().game.shot.bumped)
  await shoot('sim_sling_bounce',1,true,0)
  await phase('waiting_bite')
  await shoot('sim_splash',1,false,258)
  await phase('bite_window')
  await shoot('sim_bite',1,false,270)
  await page.keyboard.press('Space')
  await phase('reeling_fight')
  assert((await game()).stencilClipped)
  assert.equal((await game()).visual,'relaxed')
  await shoot('sim_hook',1,false,231)
  await page.waitForFunction(()=>window.pondReport().game.struggling && window.pondReport().game.spray>0)
  const pull=await shoot('sim_fight_pull',1,false,38)
  assert(pull.game.flex[1]>.10 && pull.game.spray>0 && pull.game.tension<.48)
  await page.waitForFunction(()=>!window.pondReport().game.struggling)
  const rest=await shoot('sim_fight_rest',1,false,275)
  assert(rest.game.flex[1]<.04 && rest.game.spray===0)
  const [hx,hy]=screen((await game()).crankHub)
  await page.mouse.move(hx,hy)
  await page.waitForFunction(()=>window.pondReport().game.reelScale>1.27)
  assert.equal((await game()).reelState,'near')
  await shoot('sim_reel_near',1,true,150)
  await page.mouse.move(hx+66,hy)
  await page.mouse.down()
  await page.waitForFunction(()=>window.pondReport().game.reelLocked)
  await shoot('sim_reel_locked',1,true,150)
  for(let i=1;i<=27;i++){
    await page.mouse.move(hx+66*Math.cos(i*.112),hy+66*Math.sin(i*.112))
  }
  await page.waitForFunction(()=>window.pondReport().game.ratchets>0)
  await shoot('sim_reel_ratchet',1,true,0)
  await page.mouse.up()
  await page.keyboard.down('Shift')
  const beforeCrank=(await game()).progress
  for(let i=0;i<5;i++){
    await page.mouse.wheel(0,39)
    await page.waitForTimeout(22)
  }
  assert((await game()).progress>beforeCrank,'manual input must actually move the reel')
  assert((await game()).braced)
  await page.keyboard.up('Shift')
  // Reel with regular wheel events, pausing between turns to hold the
  // strand near each warning for long enough to capture an actual frame.
  for(const [target,visual] of [[.64,'taut'],[.87,'danger']]){
    await page.evaluate(target=>{
      cancelAnimationFrame(window.evidenceWheel)
      window.windUntil=target
      const wheel=()=>{
        if(window.windUntil!==target)return
        const g=window.pondReport().game
        if(g.phase!=='reeling_fight') return
        if(g.tension<target) document.querySelector('#world').dispatchEvent(new WheelEvent('wheel',{deltaY:115,cancelable:true}))
        window.evidenceWheel=requestAnimationFrame(wheel)
      }
      wheel()
    },target)
    await page.waitForFunction(t=>window.pondReport().game.tension>=t,target,{timeout:9000})
    assert.equal((await game()).visual,visual)
    await shoot('sim_line_'+visual,1,true,58)
    assert.equal((await game()).visual,visual)
  }
  await page.evaluate(()=>{window.windUntil=0;cancelAnimationFrame(window.evidenceWheel)})
  const tight=await game()
  await page.mouse.wheel(0,-195)
  await page.waitForFunction(()=>window.pondReport().game.payingOut)
  const firstReverse=await game()
  assert(firstReverse.tension<tight.tension && firstReverse.progress<=tight.progress+.022)
  // Follow the same gesture from the warning to a visibly slack curve.
  // A release label on a still-red line alone cannot confirm relaxation.
  for(let i=0;i<16 && (await game()).tension>.055;i++){
    await page.mouse.wheel(0,-195)
    await page.waitForTimeout(68)
  }
  await page.mouse.wheel(0,-195)
  await page.waitForFunction(()=>window.pondReport().game.payingOut && window.pondReport().game.tension<.055)
  const loose=(await shoot('sim_reel_unwind',1,true,0)).game
  assert(loose.payingOut&&loose.tension<.055)
  assert.equal(loose.progress,firstReverse.progress)
  assert.equal(loose.visual,'relaxed')
  assert.equal(loose.reelState,'release')
  console.log('PASS reverse wheel at constant progress',firstReverse.progress,
    'tension',tight.tension,'→',firstReverse.tension,'→',loose.tension)
  await page.keyboard.down('a')
  await page.waitForFunction(()=>window.pondReport().game.progress>.52)
  await shoot('sim_reeling',1,false,0)
  await page.waitForFunction(()=>window.pondReport().game.progress>.84)
  await body('leaping')
  await page.keyboard.up('a')
  const launch=await shoot('sim_auto_leap',1,false,35)
  assert.equal(launch.game.body,'leaping')
  await body('dangling')
  const popped=await game()
  assert(!popped.stencilClipped && popped.pending && popped.position[1]>.34)
  await shoot('sim_fish_catch',1,false,450)
  assert.equal(popped.presentation,'on_hook_swinging')
  assert(Math.abs(new Vector3(...popped.hookPoint).distanceTo(new Vector3(...popped.tip))-.28)<.0001)
  assert(new Vector3(...popped.hookPoint).distanceTo(new Vector3(...popped.lineEnd))<.0001)
  assert(await page.locator('#keep').isHidden())
  await page.keyboard.press('t')
  assert.equal((await game()).body,'dangling')
  // Click the dangling fish right in front of the player to grab it with the left hand.
  const click=screen((await game()).position)
  assert(click[0]>0 && click[1]>0 && click[0]<width && click[1]<height,'dangling fish in view')
  await page.mouse.click(...click)
  await body('held')
  await page.mouse.move(580,510)
  await page.mouse.down()
  await page.mouse.move(1080,524,{steps:10})
  await page.mouse.up()
  await page.mouse.wheel(0,-95)
  await shoot('sim_fish_close',1,false,120)
  await page.mouse.click(...screen((await game()).tank))
  await phase('idle')
  assert.equal((await game()).deskCount,1)
  await shoot('sim_aquarium')
  // Click the 3D BoopBot computer to open the Fish Market store.
  const botScreen=screen((await game()).bot)
  await page.mouse.click(...botScreen)
  await page.waitForSelector('#workshop[open]')
  await shoot('sim_workshop',1,false,310)
  const expected=(await game()).quote.coins
  assert(expected>0)
  await page.click('[data-lock]')
  assert.equal((await game()).quote.coins,0)
  assert(await page.locator('#sellAll').isDisabled())
  await shoot('sim_lock',1,false,170)
  await page.click('[data-tab="food"]')
  assert.equal(await page.locator('#foods .buy').count(),4)
  await shoot('sim_shop_food',1,false,190)
  await page.click('#lures')
  assert.equal(await page.locator('#baits button').count(),6)
  await shoot('sim_shop_lures',1,false,120)
  await page.click('[data-tab="pass"]')
  assert.equal(await page.locator('#passes .ticket').count(),6)
  await shoot('sim_shop_pass',1,false,150)
  await page.click('[data-tab="gear"]')
  assert.equal(await page.locator('#tracks button').count(),2)
  await shoot('sim_gear',1,false,90)
  await page.click('[data-tab="market"]')
  await page.click('[data-fish]')
  await body('held')
  assert.equal((await game()).pending,popped.pending)
  assert.equal((await game()).deskCount,0)
  await visit('sim=1')
  assert.equal((await game()).pending,popped.pending)
  assert.equal((await game()).body,'dangling')
  await page.keyboard.press('g')
  await body('held')
  await page.keyboard.press('k')
  await page.waitForSelector('#workshop[open]')
  assert.equal(await page.locator('[data-sell-fish],[data-sell-pending]').count(),0)
  await page.click('#close')
  await page.click('#basket')
  await phase('idle')
  assert.equal((await game()).basket,1)
  assert.equal((await game()).coins,0)
  await page.keyboard.press('k')
  await page.waitForSelector('#workshop[open]')
  assert(await page.locator('[data-sell-fish]').isDisabled())
  await page.click('[data-lock]')
  assert.equal((await game()).quote.coins,expected)
  await page.click('[data-sell-fish]')
  assert.equal((await game()).coins,expected)
  await page.click('#close')
  await shoot('sim_settle')
  await visit('sim=1')
  assert.equal((await game()).coins,expected)
  assert.equal((await game()).pending,null)
  await page.mouse.click(755,456)
  await phase('waiting_bite')
  await page.keyboard.press('b')
  await phase('idle')
  // A dialog must fit a small screen even with a long Chinese name.
  await page.setViewportSize({width:390,height:844})
  await shoot('sim_mobile',1,true,500)
  const fits=async(selector)=>{
    const view=page.viewportSize()
    for(const node of await page.locator(selector).all()){
      const box=await node.boundingBox()
      assert(box && box.x>=-.2 && box.x+box.width<=view.width+.2,'control outside portrait viewport: '+await node.textContent())
    }
  }
  await fits('nav button:visible,aside button:visible')
  await page.click('#shop')
  await fits('#workshop button:visible')
  await shoot('sim_mobile_workshop',1,true,260)
  for(const size of [390,320]){
    await page.setViewportSize({width:size,height:size===390?844:568})
    for(const tab of ['market','food','pass','gear']){
      await page.click('[data-tab="'+tab+'"]')
      await page.waitForTimeout(240)
      await fits('#workshop button:visible')
      assert(await page.locator('.shop-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'shop overflowing '+size+' '+tab)
      if(size===390 && tab!=='market') await shoot('sim_mobile_'+tab,1,true,25)
    }
  }
  await page.setViewportSize({width:390,height:844})
  await page.click('#close')
  await page.click('#action')
  await phase('bite_window')
  await page.click('#action')
  await phase('reeling_fight')
  const rect=await page.locator('#action').boundingBox()
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2)
  await page.mouse.down()
  await body('leaping')
  await page.mouse.up()
  await body('dangling')
  await fits('nav button:visible,#haul button:visible')
  await page.click('#grab')
  await body('held')
  await shoot('sim_mobile_inspect',1,true,470)
  await page.click('#keep')
  await phase('idle')
  await fits('nav button:visible')
  await shoot('sim_mobile_tank',1,true,500)
  await page.setViewportSize({width,height})
  // A repeatable M2 migration case in this temporary profile. Earlier
  // screenshots and the entire endurance suite start with no fixture.
  const legacy=await page.evaluate(()=>{
    const key='cosmic-pond-mr.v1'
    const s=JSON.parse(localStorage.getItem(key))
    delete s.shop
    delete s.voyage
    delete s.dex
    s.dexCatchCounts={dew_guppy:2,mint_moon:1,orchid_octo:1,comet_loach:1}
    delete s.bestCatchBySpecies.crooked_king
    s.keyPartsCollected=[]
    if(s.m2.tank[0].speciesId==='crooked_king'){
      s.m2.tank[0].speciesId='dew_guppy'
      s.aquariumFishSpecies=['dew_guppy']
    }
    localStorage.setItem(key,JSON.stringify(s))
    return s
  })
  await visit('sim=1')
  const migrated=await game()
  assert.equal(migrated.coins,legacy.starCoins)
  assert.deepEqual(migrated.tankFish,legacy.m2.tank)
  assert.equal(migrated.kingReady,true)
  await shoot('sim_king_clue',1,false,480)
  await shootMark(page,screen([.57*1.07,0,-.19*1.07]))
  await phase('waiting_bite')
  assert((await game()).kingStrike)
  await page.keyboard.press('b')
  await phase('idle')
  // Artificial corruption is isolated to the temporary local Chrome profile.
  await page.evaluate(()=>localStorage.setItem('cosmic-pond-mr.v1','!'))
  await visit('sim=1')
  assert.equal((await game()).storage,'recovered')
  await page.evaluate(()=>localStorage.setItem('cosmic-pond-mr.v1.previous','{}'))
  await visit('sim=1')
  assert.equal((await game()).storage,'corrupt')
  assert.equal((await game()).coins,0)
  await page.click('#shop')
  await page.click('[data-tab="gear"]')
  await page.click('#erase')
  await page.click('#close')
  await page.click('#shop')
  await page.click('[data-tab="gear"]')
  assert.equal(await page.textContent('#erase'),'重置存档')
  await page.click('#erase')
  await page.click('#erase')
  await page.click('#close')
  assert.equal((await game()).storage,'ok')
  assert.equal(await page.evaluate(()=>localStorage.getItem('cosmic-pond-mr.v1')),null)
  console.log('PASS portrait controls, diegetic line cue, automatic leap and physical tip suspension, BoopBot computer market, foods & passes')
}
