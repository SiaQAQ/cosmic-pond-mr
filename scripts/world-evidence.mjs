import { Matrix4, Vector3 } from 'three'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export const planets=['shroomlight_reef','cosmic_ramen_bowl','nervous_sun_cheese_bay','zerog_bubble_crater','rewind_tape_lagoon']
// Legacy v1 fixture in a temporary browser profile only. No engine state or
// timers are touched. The separate voyage test starts with empty storage.
export function passport(station=1,bait='noodle_knot'){
  return {
    version:1,starCoins:128,rodTier:3,tunerTier:2,equippedBait:bait,selectedPond:planets[station-1],
    unlockedPonds:planets,keyPartsCollected:[],bossCleared:false,reelMode:'crank_and_assist',
    dexCatchCounts:{},bestCatchBySpecies:{},aquariumFishSpecies:[],
    m2:{tank:[],pending:null,baits:['gummy_worm','cheese_puff','noodle_knot','catnip_marble','rewind_battery','mini_duck_lure']},
  }
}
export function fromWorld(snapshot,point,width,height){
  const screen=new Vector3().fromArray(point)
    .applyMatrix4(new Matrix4().fromArray(snapshot.camera.view))
    .applyMatrix4(new Matrix4().fromArray(snapshot.camera.projection))
  assert(Math.abs(screen.x)<1 && Math.abs(screen.y)<1 && screen.z<1,'object in viewport '+JSON.stringify(screen))
  return [(1+screen.x)*width/2,(1-screen.y)*height/2]
}
// A neutral hold with a real mouse aims at the projected mark. Release
// while the power bead crosses midpoint, not by overriding the endpoint.
export async function shootMark(page,xy){
  await page.mouse.move(...xy)
  await page.mouse.down()
  await page.waitForFunction(()=>window.pondReport().game.phase==='charging_cast' && window.pondReport().game.charge>=.47,null,{timeout:4200})
  await page.mouse.up()
}
// Follow the floating target with the pointer. Reticle and collision are
// the only feedback. After taking a screenshot wait for a fresh intersection.
export async function shootPocket(page,read,width,height,record){
  const before=await read()
  await page.mouse.move(...fromWorld(before,before.game.gimmick.orbs[0].center,width,height))
  await page.keyboard.down('Space')
  for(let n=0;n<280;n++){
    const s=await read(),g=s.game
    assert.equal(g.phase,'charging_cast')
    if(g.charge>.91){
      // A capped draw will not loop. Reset as a player would, with no cast consumed.
      await page.keyboard.press('Escape')
      await page.keyboard.up('Space')
      await page.keyboard.down('Space')
      continue
    }
    if(g.gimmick.aimedOrb===0){
      if(record){
        await record()
        record=null
        await page.keyboard.press('Escape')
        await page.keyboard.up('Space')
        await page.keyboard.down('Space')
        continue
      }
      await page.keyboard.up('Space')
      if((await read()).game.gimmick.orbIndex===0)return
      await page.keyboard.press('b')
      await page.keyboard.down('Space')
      continue
    }
    await page.mouse.move(...fromWorld(s,g.gimmick.orbs[0].center,width,height))
    await page.waitForTimeout(22)
  }
  throw Error('Could not line up a free cast with upper pocket')
}
export async function worldEvidence({page,visit,read,shoot,width,height,path,offlineSHA256}){
  await visit('sim=1')
  await page.evaluate(save=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(save)),passport())
  await visit('sim=1')
  await page.click('#audio')
  const game=async()=>(await read()).game
  const shot=(name,ms=0)=>shoot(name,1,false,ms)
  const wait=(fn,arg,timeout=24000)=>page.waitForFunction(fn,arg,{timeout})
  const phase=p=>wait(p=>window.pondReport().game.phase===p,p)
  const body=b=>wait(b=>window.pondReport().game.body===b,b)
  const key=k=>page.keyboard.press(k)
  const time=t=>wait(t=>window.pondReport().game.gimmick.elapsed>=t,t)
  const start=(await read()).pond
  const screens=[]
  const resting=async(stage,name)=>{
    const a=await read()
    assert.equal(a.activeStencilPonds,1)
    assert.equal(a.game.scenery,planets[stage-1])
    assert.equal(a.game.worldId,planets[stage-1])
    assert.equal(a.pond.morphProgress,1)
    assert.equal(a.game.station,stage)
    assert.deepEqual(a.pond.center,start.center)
    assert.equal(a.pond.radius,start.radius)
    assert.equal(a.mode,'desktop_sim')
    screens.push({stage,name,world:a.game.worldId,drawCalls:a.drawCalls,triangles:a.triangles,fps:a.fps,cue:a.game.gimmick.cue})
    await shot(name)
  }
  async function travel(stage){
    if(stage===2)await page.click('#tune')
    else if(stage===3)await key(']')
    else{
      await key('p')
      if(stage===4)await shot('sim_m3_passport',300)
      await page.click('[data-travel="'+planets[stage-1]+'"]')
    }
    await wait(i=>window.pondReport().game.station===i,stage)
    if(stage===2){
      await wait(()=>window.pondReport().pond.morphProgress>.37)
      await shot('sim_m3_morph')
    }
    await time(.82)
  }
  await time(1.7)
  await resting(1,'sim_p1_reef')
  await travel(2)
  await resting(2,'sim_p2_ramen')
  const hot=fromWorld(await read(),[-.43*1.07,0,-.245*1.07],width,height)
  await page.mouse.move(...hot)
  await page.mouse.down()
  await wait(()=>window.pondReport().game.charge>=.42)
  await shoot('sim_p2_target',1,true,0)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await shootMark(page,hot)
  assert((await game()).gimmick.hotCatch)
  await phase('bite_window')
  await key('Space')
  await wait(()=>window.pondReport().game.gimmick.ramenChopstickThreat>.685)
  await shot('sim_p2_chopsticks')
  await phase('line_snapped')
  assert((await game()).gimmick.stolen)
  await body('snatched')
  await shot('sim_p2_stolen',236)
  await phase('idle')
  await travel(3)
  await resting(3,'sim_p3_cheese')
  await wait(()=>window.pondReport().game.gimmick.cue==='inhale')
  await shot('sim_p3_warn',260)
  await wait(()=>window.pondReport().game.gimmick.cue==='scream')
  await shot('sim_p3_scream',330)
  await travel(4)
  await shot('sim_p4_rising')
  await time(4.44)
  assert.equal((await game()).gimmick.floatingBubbleCount,2)
  await resting(4,'sim_p4_moon')
  await shootPocket(page,read,width,height,()=>shoot('sim_p4_target',1,true,0))
  await phase('bobber_flying')
  assert.equal((await game()).gimmick.orbIndex,0)
  await phase('waiting_bite')
  assert.equal((await game()).gimmick.floatingBubbleCount,1)
  assert.equal((await game()).body,'hooked')
  await shot('sim_p4_pop')
  await phase('bite_window')
  await key('Space')
  await wait(()=>window.pondReport().game.gimmick.incoming>.28)
  assert(!(await game()).stencilClipped)
  // PNG encoding must not consume the remainder of the attack window.
  const approach=shot('sim_p4_obstacle')
  await page.waitForTimeout(220)
  const b=await read()
  assert(b.game.gimmick.incoming>0,'missed the obstacle window before clicking')
  await page.mouse.click(...fromWorld(b,b.game.gimmick.toaster,width,height))
  await approach
  assert.equal((await game()).gimmick.bumps,1,'toaster click must deflect exactly once')
  await shot('sim_p4_boop',220)
  await key('b')
  await phase('idle')
  await key('k')
  await page.click('[data-tab=food]')
  await page.click('#lures')
  await page.click('[data-bait=rewind_battery]')
  await page.click('#close')
  assert.equal((await game()).bait,'rewind_battery')
  await travel(5)
  await resting(5,'sim_p5_tape')
  // A full legendary fight now spans nearly ten turns. Start while the
  // tape runs backwards, pay out, then resume A as it turns forward.
  await wait(()=>{const t=window.pondReport().game.gimmick.elapsed%20;return t>12.2 && t<13.2})
  await shootMark(page,fromWorld(await read(),[-.405*1.07,0,-.19*1.07],width,height))
  await phase('bite_window')
  await key('Space')
  await phase('reeling_fight')
  assert((await game()).gimmick.timeReversed)
  await page.mouse.wheel(0,-210)
  await wait(()=>window.pondReport().game.reelState==='reverse')
  await shoot('sim_p5_reverse_reel',1,true,65)
  await wait(()=>!window.pondReport().game.gimmick.timeReversed)
  assert((await game()).progress>.21)
  await page.keyboard.down('a')
  await body('leaping')
  await page.keyboard.up('a')
  await body('dangling')
  const bone=await game()
  assert(bone.sleepingBone && !bone.keyParts.includes(5))
  await key('g')
  await key('k')
  assert.equal(await page.locator('#workshop[open]').count(),0)
  assert.equal((await game()).body,'dangling')
  await shot('sim_p5_fossil',640)
  await page.reload()
  await wait(()=>window.pondReport?.().game?.body==='dangling')
  assert.equal((await game()).pending,bone.pending)
  assert((await game()).sleepingBone)
  await wait(()=>window.pondReport().game.gimmick.growing>.24)
  await shot('sim_p5_regrow')
  await wait(()=>window.pondReport().game.keyParts.includes(5))
  const live=await game()
  assert.equal(live.pending,bone.pending)
  assert(!live.sleepingBone && live.gimmick.timeReversed)
  assert.equal(live.dex.rewind_coelacanth,1)
  await shot('sim_p5_live',450)
  await key('g')
  await body('held')
  await key('b')
  await phase('idle')
  await page.click('#stow')
  await shot('sim_p5_rewind',330)
  assert((await game()).gimmick.timeReversed)
  await key('[')
  await time(4.51)
  assert.equal((await game()).worldId,planets[3])
  await page.setViewportSize({width:390,height:844})
  await shot('sim_m3_mobile_moon',340)
  await key('p')
  await shot('sim_m3_mobile_pass',310)
  assert(await page.locator('.shop-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  await page.click('#close')
  await page.setViewportSize({width,height})
  await writeFile(resolve(path,'stations.json'),JSON.stringify({fixture:'v1 with five worlds open',offlineSHA256,screens},null,2)+'\n')
  console.log('PASS five destinations, world hits, timer transitions, suspended fossil reload and unique revival')
}
