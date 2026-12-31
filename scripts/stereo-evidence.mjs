import { iconProfile } from './m35-evidence.mjs'
import { passport,planets } from './world-evidence.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three'

// Only the runtime poses and session interface are synthetic. Three.js,
// the app, both stereo cameras, the stencil buffer, and WebGL2 are real.
// This harness is not bundled into the game.
function installXR({views,poses,opaque,layerApi,size}){
  let gl, framebuffer, depth, color
  const head={views}
  const actions=[]
  function allocate(context){
    gl=context
    const saved=gl.getParameter(gl.FRAMEBUFFER_BINDING)
    const previous=gl.getParameter(gl.TEXTURE_BINDING_2D)
    function texture(format){
      const texture=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.texStorage2D(gl.TEXTURE_2D,1,format,size*2,size)
      return texture
    }
    depth=texture(gl.DEPTH24_STENCIL8)
    color=texture(gl.RGBA8)
    framebuffer=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,depth,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Bad stereo target')
    gl.bindTexture(gl.TEXTURE_2D,previous)
    gl.bindFramebuffer(gl.FRAMEBUFFER,saved)
  }
  const viewport=view=>({x:view.eye==='left'?0:size,y:0,width:size,height:size})
  class BaseLayer{
    constructor(session,context,init){
      if(!init.stencil || !init.alpha) throw Error('Missing alpha or stencil')
      allocate(context)
      this.framebuffer=framebuffer
      this.framebufferWidth=size*2
      this.framebufferHeight=size
      this.ignoreDepthValues=false
    }
    getViewport(view){return viewport(view)}
  }
  class Binding{
    constructor(session,context){allocate(context)}
    createProjectionLayer(init){
      if(init.depthFormat!==gl.DEPTH24_STENCIL8) throw Error('No stencil requested')
      return {textureWidth:size*2,textureHeight:size,ignoreDepthValues:false}
    }
    getViewSubImage(layer,view){return {viewport:viewport(view),colorTexture:color,depthStencilTexture:depth}}
  }
  function inject(key,value){Object.defineProperty(window,key,{value,configurable:true})}
  inject('XRWebGLLayer',BaseLayer)
  inject('XRWebGLBinding',layerApi?Binding:undefined)
  Object.defineProperty(WebGL2RenderingContext.prototype,'makeXRCompatible',{value:async()=>{},configurable:true})
  const session=new EventTarget()
  const frame={session,detectedPlanes:new Set(),getViewerPose:()=>head,getPose:space=>({transform:{matrix:space.pose}})}
  const send=(type,props)=>session.dispatchEvent(Object.assign(new Event(type),props))
  const hands=['left','right'].map((handedness,i)=>{
    const origin={pose:poses[i]}
    return {handedness,targetRaySpace:origin,gripSpace:origin,
      gamepad:{axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false})),
      hapticActuators:[{pulse:async(strength,ms)=>{actions.push([handedness,strength,ms]);return true}}]}}
  })
  let ready=false,frameTime=0,previous=0,fixedMs=0
  Object.assign(session,{
    visibilityState:'visible',environmentBlendMode:opaque?'opaque':'alpha-blend',renderState:{},inputSources:hands,
    requestReferenceSpace:async type=>{if(type!=='local-floor') throw Error('Expected local-floor');return {}},
    updateRenderState:state=>Object.assign(session.renderState,state),
    end:async()=>{send('end',{})},
    requestAnimationFrame:cb=>requestAnimationFrame(ms=>{
      if(!ready){ready=true;send('inputsourceschange',{added:hands,removed:[]})}
      if(!previous)frameTime=ms
      else frameTime+=fixedMs||ms-previous
      previous=ms
      cb(frameTime,frame)
      // Optional observer for the local right-eye recording, after draw.
      if(gl && window.recordPondEye)window.recordPondEye(gl,framebuffer,size)
    }),cancelAnimationFrame:id=>cancelAnimationFrame(id),
  })
  Object.defineProperty(navigator,'xr',{value:{
    isSessionSupported:async type=>type===(opaque?'immersive-vr':'immersive-ar'),
    requestSession:async()=>session,
  },configurable:true})
  const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  window.simulatedHands={
    actions,
    // Synthetic controller traces use the indicated tracking cadence,
    // independently of the desktop monitor's refresh or PNG write time.
    async motion(sequence){
      fixedMs=1000/sequence.hz
      for(const matrix of sequence.steps){
        this.pose(sequence.hand,matrix)
        await next()
      }
      fixedMs=0
    },
    pose:(hand,matrix)=>{hands[hand].targetRaySpace.pose=matrix},
    look:nextViews=>{head.views=nextViews},
    emit:(hand,type)=>send(type,{inputSource:hands[hand],frame}),
    axis:(hand,i,value)=>{hands[hand].gamepad.axes[i]=value},
    press:(hand,i,value)=>{hands[hand].gamepad.buttons[i].pressed=value},
    async draw(matrices){
      const start=hands[0].targetRaySpace.pose
      hands[0].targetRaySpace.pose=matrices[0]
      await next()
      this.emit(0,'selectstart')
      for(const m of matrices){hands[0].targetRaySpace.pose=m;await next()}
      this.emit(0,'selectend')
      hands[0].targetRaySpace.pose=start
      await next()
    },
    end:()=>session.end(),
    capture(){
      const saved=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer)
      const rgba=new Uint8Array(size*size*2*4)
      gl.readPixels(0,0,size*2,size,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,saved)
      const canvas=document.createElement('canvas')
      canvas.width=size*2;canvas.height=size
      const ctx=canvas.getContext('2d')
      const pixels=ctx.createImageData(size*2,size)
      const filled=[0,0],clear=[0,0],edge=[0,0],dimmed=[0,0],feather=[0,0],outer=[0,0]
      let different=0
      for(let y=0;y<size;y++){
        const row=y*2*size*4
        pixels.data.set(rgba.subarray(row,row+8*size),(size-1-y)*8*size)
        for(let x=0;x<size;x++){
          const i=row+x*4,j=i+size*4
          if(Math.abs(rgba[i]-rgba[j])+Math.abs(rgba[i+1]-rgba[j+1])>25) different++
          for(let eye=0;eye<2;eye++){
            const offset=eye?j:i
            const alpha=rgba[offset+3]
            if(alpha>=113 && alpha<=116)dimmed[eye]++
            if(alpha>0 && alpha<113)feather[eye]++
            if(x<size*.09 && y<size*.09)outer[eye]+=alpha
            if(alpha===0) clear[eye]++
            if(rgba[offset+3]>245) filled[eye]++
            if(rgba[offset+3]>245 && x<size*.04 && y>size*.96) edge[eye]++
          }
        }
      }
      ctx.putImageData(pixels,0,0)
      return {png:canvas.toDataURL(),filled,clear,edge,different,actions,dimmed,feather,
        outsideAlpha:outer.map(x=>x/Math.ceil(size*.09)**2/255),views:head.views,report:window.pondReport()}
    }
  }
}

const size=1152
const forward=new Vector3(0,0,-1)
function controller(x,y,z,target){
  const pos=new Vector3(x,y,z)
  const q=new Quaternion().setFromUnitVectors(forward,new Vector3(...target).sub(pos).normalize())
  return new Matrix4().makeRotationFromQuaternion(q).setPosition(pos).toArray()
}
const gaze=pitch=>['left','right'].map((eye,i)=>{
  const c=new PerspectiveCamera(83,1,.022,30)
  c.position.set(i?.032:-.032,1.56,.25)
  c.rotation.x=pitch
  c.updateMatrixWorld()
  return {eye,projectionMatrix:c.projectionMatrix.toArray(),transform:{matrix:c.matrixWorld.toArray()}}
})
const views=gaze(-.76)
const poses=[
  controller(-.285,.953,-.15,[-.66,0,-.725]),
  controller(.31,1.13,-.25,[.16,0,-1.43]),
]
function stroke(y,r,z,x=0){
  return Array.from({length:51},(_,i)=>{
    const a=2*Math.PI*i/50
    return controller(-.30,1.16,-.31,[x+r*Math.cos(a),y,z+r*Math.sin(a)])
  })
}

export {installXR,controller,gaze,poses,stroke}

export async function stereoEvidence({browser,base,path,offlineSHA256}){
  const cases=[
    {layerApi:true,opaque:false,name:'projection'},
    {layerApi:false,opaque:false,name:'base'},
    {layerApi:true,opaque:true,name:'vr'},
    {layerApi:true,opaque:false,name:'feel',feel:true},
    {layerApi:true,opaque:false,name:'throws',casts:true},
    {layerApi:true,opaque:false,name:'cards',cards:true},
    {layerApi:true,opaque:false,name:'tour',tour:true},
    {layerApi:true,opaque:true,name:'fallback',tour:true},
  ]
  const results={}
  for(const entry of cases){
    const only=process.argv.find(arg=>arg.endsWith('-only'))
    if(only && only!=='--'+entry.name+'-only')continue
    const page=await browser.newPage({viewport:{width:1280,height:850}})
    const errors=[]
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    page.on('console',msg=>{
      if(msg.type()==='error' || /WebGL.*(ERROR|INVALID)|shader error/i.test(msg.text())){
        errors.push(msg.text())
        if(errors.length<4) console.error(msg.text())
      }
    })
    await page.addInitScript(installXR,{...entry,size,views,poses})
    const read=()=>page.evaluate(()=>window.pondReport())
    const emit=(hand,type)=>page.evaluate(([h,t])=>window.simulatedHands.emit(h,t),[hand,type])
    const press=(hand,i,value)=>page.evaluate(([h,k,v])=>window.simulatedHands.press(h,k,v),[hand,i,value])
    const phase=p=>page.waitForFunction(p=>window.pondReport().game.phase===p,p,{timeout:16000})
    const body=async b=>{
      try{
        await page.waitForFunction(b=>window.pondReport().game.body===b,b,{timeout:16500})
      }catch(error){
        const {phase,body,progress,gimmick,reelSpeed,presentation}= (await read()).game
        console.error('Body wait failed',b,{phase,body,progress,gimmick,reelSpeed,presentation})
        throw error
      }
    }
    const hand=async(h,m)=>{
      await page.evaluate(([h,m])=>window.simulatedHands.pose(h,m),[h,m])
      await page.waitForTimeout(90)
    }
    const move=(hand,steps,hz=72)=>page.evaluate(sequence=>window.simulatedHands.motion(sequence),{hand,steps,hz})
    const look=async pitch=>{
      await page.evaluate(v=>window.simulatedHands.look(v),gaze(pitch))
      await page.waitForTimeout(135)
    }
    // Look across the physical gap just above the aquarium lip. A
    // high-angle shot alone projects the rear lip over the panel.
    const clearanceViews=async tab=>{
      const m=(await read()).game.market
      // Rest both hands below the sight line for the geometry check.
      await hand(0,controller(-.33,.75,.03,[-.72,.24,-1.2]))
      await hand(1,controller(.33,.75,.03,[.75,.24,-1.2]))
      for(const side of [false,true]){
        const next=['left','right'].map((eye,i)=>{
          const c=new PerspectiveCamera(76,1,.022,30)
          c.position.set(side?.909:0,1.19,side?.098:.489)
          c.lookAt(-.008,1.328,-.46)
          c.translateX(i?.032:-.032)
          c.updateMatrixWorld()
          return {eye,projectionMatrix:c.projectionMatrix.toArray(),transform:{matrix:c.matrixWorld.toArray()}}
        })
        await page.evaluate(v=>window.simulatedHands.look(v),next)
        await page.waitForTimeout(140)
        const shot=await capture(tab+(side?'_side':'_front'))
        assert.deepEqual(shot.report.game.market.position,m.position)
        assert(shot.report.game.market.clearance>=.08 && shot.report.game.market.tab===tab)
      }
    }
    const buttonPoint=(market,key)=>{
      assert(market,'No open spatial screen for '+key)
      const btn=market.buttons.find(b=>b.key===key)
      assert(btn,'No spatial action '+key+' in '+market.buttons.map(b=>b.key))
      return new Vector3(btn.x/512-.5,.5-btn.y/512,0).multiplyScalar(market.scale)
        .applyQuaternion(new Quaternion(...market.quaternion)).add(new Vector3(...market.position))
    }
    const pointAt=async(key,click=true,h=0)=>{
      const point=buttonPoint((await read()).game.market,key)
      await hand(h,controller(h?.25:-.25,1.25,-.145,point.toArray()))
      const g=(await read()).game
      assert.equal(g.market.selected,key)
      assert.equal(g.pointingHand,h?'right':'left')
      if(click){
        await emit(h,'selectstart')
        await emit(h,'selectend')
        await page.waitForTimeout(335)
      }
    }
    const capture=async(tag)=>{
      const name='synthetic_'+entry.name+'_'+tag
      const {png,...data}=await page.evaluate(()=>window.simulatedHands.capture())
      await writeFile(resolve(path,name+'.png'),Buffer.from(png.split(',')[1],'base64'))
      console.log(name,data.report.drawCalls+' DC',data.report.triangles+' TRI','clear',data.clear,'opaque',data.filled,'stereo delta',data.different)
      for(let eye=0;eye<2;eye++){
        assert(data.filled[eye]>.052*size*size)
        if(!entry.opaque){
          assert(data.clear[eye]>.11*size*size)
          assert(data.edge[eye]===0)
        }else{
          assert.equal(data.clear[eye],0,'uncovered VR room pixels in '+name+' eye '+eye)
        }
      }
      if(data.report.game.curtain && data.report.game.focusDim>.999){
        assert(!entry.opaque)
        for(let i=0;i<2;i++){
          assert(data.feather[i]>2000 && data.clear[i]>8000,name+' eye '+i)
        }
      }
      assert(data.different>1700)
      assert.equal(data.report.activeStencilPonds,1)
      // M3.6 idle sheds the step sign (one per eye). Require the actual
      // full pond and tools in the frame, including both eye passes.
      assert(data.report.withinBudget && data.report.drawCalls>=18 && data.report.triangles>30000)
      assert(data.report.drawCalls<=(entry.opaque?48:46) && data.report.triangles<=55000)
      results[name]=data
      return data
    }
    if(entry.tour||entry.cards)await page.addInitScript(seed=>{
      if(location.protocol==='http:')localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(seed))
    },entry.cards?iconProfile():passport())
    await page.goto(base)
    await page.click('#xr')
    await page.waitForFunction(()=>window.pondReport().mode!=='desktop_sim',null,{timeout:6000})
    await page.waitForTimeout(300)
    const start=await read()
    assert.equal(start.mode,entry.opaque?'vr_living_room_fallback':'mr_passthrough')
    assert.equal(start.pond,null)
    await page.evaluate(m=>window.simulatedHands.draw(m),stroke(0,.958,-1.47))
    await page.waitForFunction(()=>window.pondReport().pond?.openProgress===1,null,{timeout:8000})
    assert(Math.abs((await read()).pond.radius-.958)<.004)
    await capture('pond')
    if(entry.casts){
      const shots=[]
      const base=new Vector3(.055,1.15,-.158)
      const aim=(p,y)=>controller(p.x,p.y,p.z,[p.x,p.y+y,p.z-1])
      for(const [name,angle,speed] of [['left',-.355,1.50],['center',0,1.50],['right',.355,1.50],['light',0,.72],['strong',0,2.38]]){
        const y=name==='light'?.022:-.015
        await hand(1,aim(base,y))
        await emit(1,'selectstart')
        await phase('charging_cast')
        await page.waitForTimeout(128)
        const step=new Vector3(Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(speed/90)
        await move(1,Array.from({length:9},(_,i)=>aim(base.clone().addScaledVector(step,i+1),y)),90)
        assert.equal((await read()).game.phase,speed<1?'charging_cast':'bobber_flying')
        await emit(1,'selectend')
        await phase('bobber_flying')
        // Follow through after the release. Move the wrist off the
        // centreline to keep both the float and its wake in view.
        const release=base.clone().addScaledVector(step,9)
        await move(1,Array.from({length:17},(_,i)=>{
          const u=(i+1)/17
          return aim(release.clone().lerp(new Vector3(.35,.984,-.26),u),y-.443*u)
        }),90)
        await page.waitForFunction(()=>window.pondReport().game.bobber[1]<.69,null,{timeout:2500})
        const frame=await capture(name)
        const g=frame.report.game
        assert.equal(g.shot.style,'swing')
        assert.equal(g.phase,'bobber_flying')
        assert(Math.abs(g.shot.speed-speed)<.035,name+' speed '+g.shot.speed)
        assert(!g.shot.rim)
        shots.push(g.shot.end)
        await phase('waiting_bite')
        const landed=await capture(name+'_water')
        const p=landed.report.game
        assert.equal(p.phase,'waiting_bite')
        assert.deepEqual(p.shot.end,g.shot.end)
        assert(Math.hypot(p.bobber[0]-p.shot.end[0],p.bobber[2]-p.shot.end[2])<.001)
        await press(1,5,true)
        await phase('idle')
        await press(1,5,false)
        await page.waitForTimeout(410)
      }
      assert(shots[0][0]<-.245&&Math.abs(shots[1][0])<.09&&shots[2][0]>.245)
      assert(shots[3][2]>shots[1][2]+.35 && shots[4][2]<shots[1][2]-.35)
      console.log('PASS five speed and direction poses',shots)
    }else if(entry.feel){
      const game=async()=> (await read()).game
      // Send actual grip-space transforms. The forward flick must launch
      // while the trigger is still down, and releasing it may not recast.
      await emit(1,'selectstart')
      await page.waitForTimeout(145)
      const pulled=controller(.31,1.13,-.11,[.16,0,-1.43])
      await hand(1,pulled)
      await phase('charging_cast')
      const loaded=await game()
      assert(loaded.drawBack>.10 && loaded.charge>.35 && loaded.flex[1]<0)
      await capture('sling')
      await page.waitForTimeout(3330)
      const fixed=await game()
      assert.deepEqual(fixed.shot.end,loaded.shot.end)
      assert.equal(fixed.charge,loaded.charge)
      await capture('steady')
      await move(1,Array.from({length:7},(_,i)=>controller(.31,1.13,-.11-.02*(i+1),[.16,0,-1.43])))
      await page.waitForFunction(()=>window.pondReport().game.phase==='bobber_flying',null,{timeout:1600})
      await page.waitForTimeout(76)
      await capture('whip')
      const released=await game()
      assert(released.castPower>.37)
      await emit(1,'selectend')
      await phase('bite_window')
      await emit(1,'selectstart')
      await emit(1,'selectend')
      await phase('reeling_fight')
      await page.waitForTimeout(360)
      const g=await game()
      // Verify the physical wheel, including the centre-guide calibration.
      const rod=new Matrix4().fromArray(poses[1]).multiply(new Matrix4().makeRotationX(-Math.atan2(.612,.477)+g.shot.pose))
      const hub=new Vector3(-.096,.10,.015).applyMatrix4(rod)
      assert(hub.distanceTo(new Vector3(...g.crankHub))<.003)
      const crank=angle=>{
        const local=new Vector3(-.132,.1+.071*Math.cos(angle),.015+.071*Math.sin(angle)).applyMatrix4(rod)
        return controller(local.x,local.y,local.z,[.12,.5,-1.51])
      }
      const wind=async(a,b,n)=>{
        const positions=Array.from({length:n},(_,i)=>crank(a+(b-a)*(i+1)/n))
        await page.evaluate(async matrices=>{
          for(const matrix of matrices){
            window.simulatedHands.pose(0,matrix)
            await new Promise(resolve=>requestAnimationFrame(resolve))
          }
        },positions)
      }
      await hand(0,crank(0))
      await page.waitForFunction(()=>window.pondReport().game.reelScale>1.27)
      assert.equal((await game()).reelState,'near')
      await capture('near')
      await emit(0,'selectstart')
      await page.waitForFunction(()=>window.pondReport().game.reelLocked)
      await page.waitForTimeout(320)
      const held=await game()
      assert.equal(held.reelState,'locked','idle rod animation must not rotate a held crank')
      assert.equal(held.progress,g.progress)
      assert.equal(held.ratchets,0)
      await capture('locked')
      assert.equal((await game()).reelState,'locked')
      await wind(0,6.88,66)
      const wound=await game()
      assert.equal(wound.ratchets,4)
      assert(wound.progress>.11 && wound.reelLocked && wound.reelFlash>0)
      await capture('ratchet')
      // Release is intentionally fast while the hand is still for a PNG.
      // Wind a second turn, then reverse without a capture in between.
      await wind(6.88,13.55,63)
      const before=await game()
      assert(before.tension>0 && before.progress>wound.progress)
      await wind(13.55,10.64,27)
      const loose=await game()
      assert.equal(loose.reelState,'release')
      assert(loose.tension<before.tension && loose.progress<=before.progress+.001)
      await page.waitForTimeout(40)
      await capture('unwind')
      await emit(0,'selectend')
      await hand(0,poses[0])
      assert(!(await game()).reelLocked)
      await press(1,5,true)
      await phase('idle')
      await press(1,5,false)
      const pulses=await page.evaluate(()=>window.simulatedHands.actions)
      for(const [force,ms] of [[.13,27],[.17,33],[.125,25],[.21,38],[.066,25]]){
        assert(pulses.some(([h,f,t])=>h==='left'&&f===force&&t===ms),'missing pulse '+force+' '+ms)
      }
      console.log('PASS synthetic XR draw, held-trigger flick, near, lock, four ratchets, payout and release')
    }else if(entry.cards){
      // A deliberately stationary left ray cannot steal a right click.
      const state=async()=> (await read()).game
      const waitForGlove=()=>page.waitForFunction(()=>{
        const g=window.pondReport().game
        return g.rightGlove && g.handMix>.985 && g.pointingHand==='right'
      },null,{timeout:2600})
      const rest=async()=>{
        // Lower the hand that just pressed a panel button. Its old pose
        // otherwise covers the computer in the next terminal view.
        await hand(0,controller(-.305,.97,-.168,[-.98,.49,-.71]))
        // Clear the cylinder on its right. A diagonal across its centre
        // still hovers the tank, which correctly keeps the glove on.
        await hand(1,controller(.34,1.15,-.21,[.70,0,-1.62]))
        await page.waitForFunction(()=>{
          const g=window.pondReport().game
          return !g.xrMarketOpen && !g.rightGlove && Math.abs(g.handMix)<.015
        },null,{timeout:2300}).catch(async e=>{
          const {xrMarketOpen,rightGlove,handMix,pointingHand,hover,reader,bot}=await state()
          console.error('return to water',{xrMarketOpen,rightGlove,handMix,pointingHand,hover,reader,bot})
          throw e
        })
        assert.equal((await state()).phase,'idle')
      }
      const hover=async terminal=>{
        const target=(await state())[terminal]
        await hand(1,controller(.28,1.18,-.135,target))
        await waitForGlove()
        const g=await state()
        assert.equal(g.hover,terminal==='bot'?3:5)
        assert(!g.xrMarketOpen)
        await capture('right_'+terminal)
        await emit(1,'selectstart')
        await emit(1,'selectend')
        await look(-.15)
        await page.waitForTimeout(330)
        assert.equal((await state()).market?.tab,terminal==='bot'?'market':'dex')
        assert((await state()).rightGlove)
      }
      await hand(0,controller(-.29,1.095,-.17,[-.98,.63,-.71]))
      await press(0,4,true)
      await page.waitForTimeout(120)
      await press(0,4,false)
      await page.waitForTimeout(755)
      await look(-.59)
      assert((await read()).desk)
      assert.equal((await state()).deskCount,3)
      await capture('desk')
      await hover('bot')
      await pointAt('lock-2',false,1)
      await capture('market')
      assert((await state()).market.clearance>=.08)
      await clearanceViews('market')
      await look(-.15)
      await pointAt('lock-2',true,1)
      assert.equal((await state()).quote.count,4)
      await pointAt('lock-2',true,0)
      assert.equal((await state()).quote.count,5)
      await pointAt('food',true,1)
      assert.equal((await state()).market.tab,'food')
      await pointAt('calm_mint_drops',false,1)
      await capture('food')
      await pointAt('bait',true,0)
      assert((await state()).market.baits)
      await capture('lures')
      await pointAt('pass',true,1)
      assert.equal((await state()).market.tab,'pass')
      await capture('pass')
      await pointAt('gear',true,0)
      assert.equal((await state()).market.tab,'gear')
      await capture('gear')
      await pointAt('close',true,1)
      await rest()
      await look(-.58)
      await hover('reader')
      await pointAt('entry-0',false,1)
      await capture('dex')
      assert((await state()).market.clearance>=.08)
      await clearanceViews('dex')
      await look(-.15)
      await pointAt('entry-0',true,1)
      assert.equal((await state()).market.entry,0)
      await capture('entry')
      await pointAt('back',true,0)
      await pointAt('dex-1',true,1)
      assert.equal((await state()).market.page,1)
      assert(!(await state()).market.buttons.some(b=>b.key.startsWith('entry-')))
      await capture('silhouettes')
      await pointAt('dex-5',true,0)
      assert.equal((await state()).market.page,5)
      await capture('oddities')
      // Right fingertip enters once, stays down, then retracts.
      const m=(await state()).market
      const tip=buttonPoint(m,'dex-0')
      await hand(1,controller(tip.x,tip.y,tip.z+.09,tip.toArray()))
      await page.waitForTimeout(460)
      assert.equal((await state()).market.page,0)
      assert.equal((await state()).market.entry,-1)
      await capture('right_poke')
      await hand(1,poses[1])
      await pointAt('close',true,0)
      await rest()
      // The rod is back while aimed at the pond. Raise the straight guide
      // into open space so that the reader cannot hide its silhouette.
      await hand(1,controller(.405,1.16,-.270,[.80,1.42,-1.62]))
      await look(-.53)
      assert(!(await state()).rightGlove)
      await capture('rod_return')
      await look(-.66)
      const g=await state()
      assert.equal(g.coins,iconProfile().starCoins)
      assert.deepEqual(g.shop.locked,iconProfile().shop.locked)
      const pulses=await page.evaluate(()=>window.simulatedHands.actions)
      for(const side of ['left','right'])assert(pulses.some(([h,f,ms])=>h===side&&f===.13&&ms===32))
      // The forward ray now grazes the glass on the way to the water.
      // Keep the glove on hover, but an intentional trigger must cast.
      await hand(1,controller(.21,1.26,-.17,[-.54,0,-1.62]))
      await waitForGlove()
      const hit=(await state()).hover
      assert(hit===4 || hit>=6,'expected the tank or a resident, got '+hit)
      await capture('tank_glove')
      await emit(1,'selectstart')
      await phase('charging_cast')
      assert(!(await state()).rightGlove && !(await state()).xrMarketOpen)
      await page.waitForTimeout(240)
      await capture('direct_cast')
      await emit(1,'selectend')
      await phase('bobber_flying')
      console.log('PASS both gloves, both terminals, physical poke, four shop tabs, dex and immediate cast')
    }else if(entry.tour){
      // A paid-pass fixture isolates the hardware bridge from the real-time
      // wallet run. All transitions below are actual controller events.
      const travel=async(stage)=>{
        await page.evaluate(()=>window.simulatedHands.axis(0,2,.86))
        await page.waitForFunction(n=>window.pondReport().game.station===n,stage,{timeout:5500}).catch(async e=>{
          const {phase,body,hover,pointingHand,rightGlove,station}= (await read()).game
          console.error('tuner to P'+stage,{phase,body,hover,pointingHand,rightGlove,station})
          throw e
        })
        await page.waitForFunction(()=>window.pondReport().pond.morphProgress===1)
        await page.waitForTimeout(295)
        const s=await read()
        assert.equal(s.game.station,stage,'one station per flick')
        assert.deepEqual(s.pond.center,results['synthetic_'+entry.name+'_pond'].report.pond.center)
        assert.equal(s.activeStencilPonds,1)
        assert.equal(s.game.worldId,planets[stage-1])
        assert.equal(s.game.scenery,s.game.worldId)
        await page.evaluate(()=>window.simulatedHands.axis(0,2,0))
        await page.waitForTimeout(120)
      }
      await travel(2)
      await capture('ramen')
      await travel(3)
      await capture('sun')
      await travel(4)
      await page.waitForFunction(()=>window.pondReport().game.gimmick.elapsed>4.33)
      await look(-.39)
      await capture('moon')
      const q=(await read()).game.gimmick
      assert.equal(q.floatingBubbleCount,2)
      const target=q.orbs[0].center
      assert(target[1]>1.56,'upper orb must lift above the synthetic player')
      await hand(1,controller(.28,1.14,-.16,target))
      await emit(1,'selectstart')
      for(let pass=0;pass<2;pass++){
        for(let i=0;i<80;i++){
          const g=(await read()).game
          if(g.gimmick.aimedOrb===0)break
          await hand(1,controller(.28,1.14,-.16,g.gimmick.orbs[0].center))
        }
        assert.equal((await read()).game.gimmick.aimedOrb,0)
        if(!pass)await capture('aim')
      }
      await emit(1,'selectend')
      await phase('waiting_bite')
      assert.equal((await read()).game.gimmick.orbIndex,0)
      await phase('bite_window')
      await emit(1,'selectstart')
      await emit(1,'selectend')
      await phase('reeling_fight')
      await page.waitForFunction(()=>window.pondReport().game.gimmick.incoming>.12)
      const approach=(await read()).game
      assert.equal(approach.stencilClipped,false)
      await hand(0,controller(-.27,1.18,-.21,approach.gimmick.toaster))
      await emit(0,'selectstart')
      await emit(0,'selectend')
      await page.waitForFunction(()=>window.pondReport().game.gimmick.bumps===1,null,{timeout:3200})
      await press(1,4,true)
      await page.waitForTimeout(140)
      await capture('boop')
      const lunarFocus=await capture('moon_focus')
      assert.equal(lunarFocus.report.game.focusDim,1)
      assert.equal(lunarFocus.report.game.curtain,!entry.opaque)
      assert(lunarFocus.report.game.gimmick.orbs[1].visible)
      await phase('popped_into_room')
      await body('dangling')
      await press(1,4,false)
      const catch4=(await read()).game
      assert.equal(catch4.species,'orbit_goldfish')
      assert(catch4.keyParts.includes(4))
      const [x,y,z]=catch4.position
      await hand(0,controller(x-.076,y-.097,z+.074,catch4.position))
      await emit(0,'squeezestart')
      await body('held')
      await page.waitForTimeout(205)
      await hand(0,controller(-.55,1.08,-.28,[-.5,1.19,-.84]))
      await emit(0,'squeezeend')
      await phase('idle')
      assert.equal((await read()).game.basket,1)
      await hand(0,poses[0])
      await hand(1,poses[1])
      await look(-.71)
      await travel(5)
      await page.waitForFunction(()=>window.pondReport().game.gimmick.timeReversed)
      await capture('rewind')
      const bot=(await read()).game.bot
      await hand(0,controller(-.27,1.11,-.18,bot))
      await emit(0,'selectstart')
      await emit(0,'selectend')
      await look(-.09)
      await page.waitForTimeout(325)
      await pointAt('pass')
      await capture('pass')
      await pointAt('travel-1')
      await page.waitForFunction(()=>!window.pondReport().game.travelling)
      const home=(await read()).game
      assert.equal(home.worldId,planets[0])
      assert.equal(home.xrMarketOpen,false)
      assert.equal(home.basket,1)
      console.log('PASS synthetic XR tuner, high cast, repulsion, left-hand transfer, tape and pass return')
    }else if(!entry.opaque && entry.layerApi){
      await press(0,4,true)
      await page.evaluate(m=>window.simulatedHands.draw(m),stroke(.78,.25,-.79,-.335))
      await press(0,4,false)
      await page.waitForTimeout(600)
      assert((await read()).desk)
      await capture('desk')
      await capture('focus_before')
      await emit(1,'selectstart')
      await page.waitForTimeout(390)
      await emit(1,'selectend')
      await phase('waiting_bite')
      const focus=await capture('focus_after')
      assert.equal(focus.report.game.focusDim,1)
      assert.equal(focus.report.game.curtain,true)
      assert(focus.dimmed.every(d=>d>900)&&focus.feather.every(f=>f>8000))
      await phase('bite_window')
      await emit(1,'selectstart')
      await emit(1,'selectend')
      await phase('reeling_fight')
      await page.waitForTimeout(380)
      const pull=await capture('struggle')
      assert(pull.report.game.spray===18 && pull.report.game.flex[1]>.11)
      await page.waitForFunction(()=>!window.pondReport().game.struggling)
      await page.waitForTimeout(270)
      const rest=await capture('rest')
      assert(rest.report.game.spray===0 && rest.report.game.flex[1]<.04)
      await press(1,4,true)
      await page.waitForFunction(()=>window.pondReport().game.progress>.36)
      await capture('fight')
      await phase('popped_into_room')
      await body('leaping')
      await page.waitForTimeout(55)
      const breaking=await capture('breakwater')
      assert.equal(breaking.report.game.body,'leaping')
      await press(1,4,false)
      await body('dangling')
      const catch1=(await read()).game
      const taut=g=>{
        assert(g.pending && g.body==='dangling')
        const hook=new Vector3(...g.hookPoint)
        assert(Math.abs(hook.distanceTo(new Vector3(...g.tip))-.28)<.00001)
        assert(hook.distanceTo(new Vector3(...g.lineEnd))<.00001)
        assert.equal(g.focusDim,0)
      }
      taut(catch1)
      await look(-.32)
      const pop=await capture('pop')
      assert(pop.actions.some(([h,f,ms])=>h==='right'&&f===.96&&ms===120))
      assert(pop.actions.some(([h,f,ms])=>h==='right'&&f===.56&&ms===86))
      await move(1,Array.from({length:20},(_,i)=>{
        const u=(i+1)/20
        // Turn the wrist as well as translating it, so each eye can see
        // the line and fish beside the rod during the left-hand pass.
        return new Matrix4().makeRotationY(.52*u).multiply(new Matrix4().fromArray(poses[1]))
          .setPosition(.31-.175*u,1.13+.024*u,-.25).toArray()
      }))
      const pendulum=await capture('swing')
      const end=pendulum.report.game
      taut(end)
      assert(Math.abs(end.tip[0]-catch1.tip[0])>.3)
      await page.waitForTimeout(580)
      const handoff=await capture('handoff')
      taut(handoff.report.game)
      assert(catch1.position[0]-handoff.report.game.position[0]>.215)
      await emit(0,'squeezestart')
      await page.waitForTimeout(183)
      assert.equal((await read()).game.body,'dangling','remote squeeze must fail')
      await emit(0,'squeezeend')
      const p=(await read()).game.position
      await hand(0,controller(p[0]-.09,p[1]-.12,p[2]+.11,p))
      assert((await read()).game.nearFish)
      await capture('unhook')
      await emit(0,'selectstart')
      await body('held')
      await page.waitForTimeout(335)
      await capture('held')
      const t=(await read()).game.tank
      await hand(0,controller(t[0],t[1],t[2]+.105,[t[0],t[1]-.32,t[2]-.64]))
      await look(-.56)
      assert((await read()).game.atTank)
      await capture('release')
      await emit(0,'selectend')
      await phase('idle')
      assert.equal((await read()).game.deskCount,1)
      await hand(0,poses[0])
      await page.waitForTimeout(360)
      await capture('tank')
      const bot=(await read()).game.bot
      await hand(0,controller(-.31,1.19,-.19,bot))
      await emit(0,'selectstart')
      await emit(0,'selectend')
      await look(-.09)
      await page.waitForTimeout(300)
      assert((await read()).game.xrMarketOpen)
      await pointAt('lock-0',false)
      await capture('market')
      await pointAt('lock-0')
      assert.equal((await read()).game.quote.count,0)
      await pointAt('food')
      await capture('food')
      await pointAt('pass')
      await capture('pass')
      await pointAt('gear')
      await capture('gear')
      await pointAt('market')
      await pointAt('lock-0')
      await pointAt('all')
      assert((await read()).game.market.confirm)
      await capture('confirm')
      await pointAt('confirm')
      assert.equal((await read()).game.deskCount,0)
      assert((await read()).game.coins>0)
      await pointAt('close')
      assert.equal((await read()).game.xrMarketOpen,false)
      await look(-.48)
      // A gentle controller poke at the lit screen, without the trigger.
      const screen=(await read()).game.screen
      await hand(0,controller(screen[0],screen[1],screen[2]+.089,screen))
      await page.waitForTimeout(320)
      assert.equal((await read()).game.xrMarketOpen,true)
      await hand(0,controller(-.24,1.22,-.11,[-1.85,1.08,-.7]))
      await emit(0,'selectstart')
      await emit(0,'selectend')
      assert.equal((await read()).game.xrMarketOpen,false)
      const pulse=await page.evaluate(()=>window.simulatedHands.actions)
      assert(pulse.some(([hand,force,ms])=>hand==='right' && force===.7 && ms===75))
      assert(pulse.some(([hand,force,ms])=>hand==='left' && force===.21 && ms===39))
    }
    await page.evaluate(()=>window.simulatedHands.end())
    await page.waitForFunction(()=>window.pondReport().mode==='desktop_sim')
    assert(await page.isVisible('#xr-summary'))
    assert.match(await page.textContent('#xr-summary'),/会话 [0-9.]+ 秒.*平均 [0-9]+ FPS[\s\S]+峰值 [0-9]+ DC[\s\S]+最长 [0-9.]+ ms/)
    assert.deepEqual(errors,[])
    await page.close()
  }
  if(!process.argv.some(arg=>arg.endsWith('-only')))await writeFile(resolve(path,'synthetic-stereo.json'),JSON.stringify({
    type:'Synthetic XR poses in desktop Chromium. Not Quest measurements.',
    browser:browser.version(),offlineSHA256,eyePixels:size,results,
  },null,2)+'\n')
}
