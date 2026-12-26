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
  let ready=false
  Object.assign(session,{
    visibilityState:'visible',environmentBlendMode:opaque?'opaque':'alpha-blend',renderState:{},inputSources:hands,
    requestReferenceSpace:async type=>{if(type!=='local-floor') throw Error('Expected local-floor');return {}},
    updateRenderState:state=>Object.assign(session.renderState,state),
    end:async()=>{send('end',{})},
    requestAnimationFrame:cb=>requestAnimationFrame(ms=>{
      if(!ready){ready=true;send('inputsourceschange',{added:hands,removed:[]})}
      cb(ms,frame)
    }),cancelAnimationFrame:id=>cancelAnimationFrame(id),
  })
  Object.defineProperty(navigator,'xr',{value:{
    isSessionSupported:async type=>type===(opaque?'immersive-vr':'immersive-ar'),
    requestSession:async()=>session,
  },configurable:true})
  const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  window.simulatedHands={
    actions,
    emit:(hand,type)=>send(type,{inputSource:hands[hand],frame}),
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
      const filled=[0,0],clear=[0,0],edge=[0,0]
      let different=0
      for(let y=0;y<size;y++){
        const row=y*2*size*4
        pixels.data.set(rgba.subarray(row,row+8*size),(size-1-y)*8*size)
        for(let x=0;x<size;x++){
          const i=row+x*4,j=i+size*4
          if(Math.abs(rgba[i]-rgba[j])+Math.abs(rgba[i+1]-rgba[j+1])>25) different++
          for(let eye=0;eye<2;eye++){
            const offset=eye?j:i
            if(rgba[offset+3]===0) clear[eye]++
            if(rgba[offset+3]>245) filled[eye]++
            if(rgba[offset+3]>245 && x<size*.04 && y>size*.96) edge[eye]++
          }
        }
      }
      ctx.putImageData(pixels,0,0)
      return {png:canvas.toDataURL(),filled,clear,edge,different,actions,report:window.pondReport()}
    }
  }
}

const size=768
const forward=new Vector3(0,0,-1)
function controller(x,y,z,target){
  const pos=new Vector3(x,y,z)
  const q=new Quaternion().setFromUnitVectors(forward,new Vector3(...target).sub(pos).normalize())
  return new Matrix4().makeRotationFromQuaternion(q).setPosition(pos).toArray()
}
const views=['left','right'].map((eye,i)=>{
  const c=new PerspectiveCamera(83,1,.022,30)
  c.position.set(i?.032:-.032,1.56,.25)
  c.rotation.x=-.76
  c.updateMatrixWorld()
  return {eye,projectionMatrix:c.projectionMatrix.toArray(),transform:{matrix:c.matrixWorld.toArray()}}
})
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

export async function stereoEvidence({browser,base,path}){
  const cases=[
    {layerApi:true,opaque:false,name:'projection'},
    {layerApi:false,opaque:false,name:'base'},
    {layerApi:true,opaque:true,name:'vr'},
  ]
  const results={}
  for(const entry of cases){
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
        }
      }
      assert(data.different>1700)
      assert.equal(data.report.activeStencilPonds,1)
      assert(data.report.withinBudget && data.report.drawCalls>=20)
      results[name]=data
    }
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
    if(!entry.opaque && entry.layerApi){
      await press(0,4,true)
      await page.evaluate(m=>window.simulatedHands.draw(m),stroke(.78,.25,-.79,-.335))
      await press(0,4,false)
      await page.waitForTimeout(600)
      assert((await read()).desk)
      await capture('desk')
      await emit(1,'selectstart')
      await page.waitForTimeout(390)
      await emit(1,'selectend')
      await phase('bite_window')
      await emit(1,'selectstart')
      await emit(1,'selectend')
      await phase('reeling_fight')
      await press(1,4,true)
      await page.waitForFunction(()=>window.pondReport().game.progress>.36)
      await capture('fight')
      await phase('popped_into_room')
      await press(1,4,false)
      await page.waitForTimeout(470)
      await capture('pop')
      await emit(0,'squeezestart')
      await page.waitForTimeout(335)
      assert.equal((await read()).game.body,'held')
      await capture('held')
      await press(1,4,true)
      await page.waitForTimeout(100)
      await press(1,4,false)
      await emit(0,'squeezeend')
      await phase('idle')
      assert.equal((await read()).game.deskCount,1)
      await page.waitForTimeout(360)
      await capture('tank')
      const pulse=await page.evaluate(()=>window.simulatedHands.actions)
      assert(pulse.some(([hand,force,ms])=>hand==='right' && force===.7 && ms===75))
    }
    await page.evaluate(()=>window.simulatedHands.end())
    await page.waitForFunction(()=>window.pondReport().mode==='desktop_sim')
    assert(await page.isVisible('#xr-summary'))
    assert.match(await page.textContent('#xr-summary'),/会话 [0-9.]+ 秒.*平均 [0-9]+ FPS[\s\S]+峰值 [0-9]+ DC[\s\S]+最长 [0-9.]+ ms/)
    assert.deepEqual(errors,[])
    await page.close()
  }
  await writeFile(resolve(path,'synthetic-stereo.json'),JSON.stringify({
    type:'Synthetic XR poses in desktop Chromium. Not Quest measurements.',
    browser:browser.version(),eyePixels:size,results,
  },null,2)+'\n')
}
