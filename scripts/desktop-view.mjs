// Standalone QA observer. This entry is never imported by the game.
// Draw the production spatial screen and room without a headset or DOM
// dialog. The observer moves while the player's opening pose stays fixed.
import {PerspectiveCamera, WebGLRenderer, Scene, Vector3} from 'three'
import {Drawing} from '../src/spatial/Drawing'
import {FishingSession} from '../src/gameplay/FishingSession'
import {HeldTools} from '../src/assets/Handheld'
import {LivingRoom} from '../src/sim/LivingRoom'
import {clockTime} from '../src/shaders/ToyFlatCelShader'
import {iconsReady} from '../src/interface/WorkshopIcons'
import {HOME} from '../src/gameplay/Angling'

const width=1600,height=960
const renderer=new WebGLRenderer({alpha:true,antialias:true,stencil:true})
renderer.setSize(width,height)
document.body.style.margin=0
document.body.appendChild(renderer.domElement)
const scene=new Scene(),eye=new PerspectiveCamera(72,width/height,.022,30)
const d=new Drawing(()=>{}),tools=new HeldTools(),room=new LivingRoom(d.focus.uniforms)
eye.position.set(0,1.56,.25)
d.pond.openOrMovePond([.19,0,-1.47],.96,HOME)
const game=new FishingSession(d,tools,eye)
const visitor=new PerspectiveCamera(54,width/height,.022,30)
scene.add(room,d.pond,d.desk,game.world,tools.left,tools.right)
tools.left.visible=tools.right.visible=false
function tick(count){
  for(let i=0;i<count;i++){
    const dt=1/72
    clockTime.value+=dt
    d.update(dt)
    game.update(dt,clockTime.value)
  }
}
const gl=renderer.getContext()
function patch(position,half){
  const v=position.project(visitor)
  const x=Math.round((1+v.x)*width/2),y=Math.round((1+v.y)*height/2)
  if(x<=half||x>=width-half||y<=half||y>=height-half)throw Error('Patch outside viewport '+x+','+y)
  const a=new Uint8Array(16*half*half)
  gl.readPixels(x-half,y-half,half*2,half*2,gl.RGBA,gl.UNSIGNED_BYTE,a)
  let sum=0
  for(let i=0;i<a.length;i+=4)sum+=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]
  return {x,y:height-y,mean:sum*4/a.length}
}
function observation(sample=false){
  renderer.render(scene,visitor)
  const {calls,triangles}=renderer.info.render
  const luminance=sample?{
    floor:patch(new Vector3(1.63,0,-.52),15),
    tank:patch(d.desk.worldPoint(new Vector3(0,.067,.25),new Vector3()),6),
    reader:patch(d.desk.readerScreen(new Vector3()),19),
    pond:patch(new Vector3(.38,0,-1.31),86),
  }:null
  return {
    png:renderer.domElement.toDataURL(),
    report:{mode:'desktop_observer',webgl2:gl instanceof WebGL2RenderingContext,stencil:gl.getContextAttributes().stencil,
      activeStencilPonds:Number(d.pond.visible),drawCalls:calls,triangles,peakCalls:calls,peakTriangles:triangles,
      withinBudget:calls<=48&&triangles<=55000,game:game.snapshot(),fps:null,luminance,
      pose:visitor.matrixWorld.toArray(),deskHeight:d.desk.position.y+.36*d.desk.targetScale},
  }
}
await iconsReady
await document.fonts.ready
game.showDesk(true)
tick(95)
window.captureObserver=key=>{
  if(key.startsWith('focus')){
    if(key==='focus_before'){
      game.closeXrMarket()
      d.desk.place([-.875,.72,-.66],.225)
      d.onPlaced(true)
      visitor.position.set(.085,1.83,.91)
      visitor.lookAt(-.105,.39,-1.05)
      visitor.fov=57
      visitor.updateProjectionMatrix()
      tools.left.visible=tools.right.visible=true
      tools.right.position.set(.84,1.08,-.06)
      tools.right.rotation.set(-1.34,.34,0,'YXZ')
      tools.left.position.set(-.66,.72,.035)
      tools.left.rotation.set(-.62,.02,-.26)
      tick(65)
    }else{
      game.charge()
      tick(47)
      game.cast()
      tick(62)
    }
    return observation(true)
  }
  const [tab,view]=key.split('_')
  if(view==='front'){
    game.openXrMarket(tab)
    tick(22)
    visitor.position.set(0,1.492,.79)
  }else visitor.position.set(1.16,1.12,.21)
  visitor.lookAt(0,1.27,-.444)
  return observation()
}

// Render the actual WebXR curtain into a transparent WebGL2 scene without
// a pond stencil, sky, bubbles or any opaque object hiding its alpha.
// Opposite projection offsets catch a shader that assumes symmetric eyes.
window.verifyFocusMask=()=>{
  const results=[],clearScene=new Scene(),dim=d.focus
  const side=512,rgba=new Uint8Array(side*side*4)
  clearScene.add(dim.curtain)
  renderer.setSize(side,side)
  renderer.setClearColor(0,0)
  const center=new Vector3(.16,.02,-1.13),sample=new Vector3()
  for(const height of [.93,1.68])for(const radius of [.52,.96,1.32])for(const offset of [-.032,.032]){
    const camera=new PerspectiveCamera(98,1,.022,30)
    const range=Math.max(2.42,2.38*radius)
    camera.position.copy(center).add(new Vector3(range*.21+offset,height,range))
    camera.lookAt(center.x,1.22,center.z)
    camera.projectionMatrix.elements[8]=offset*3.1
    camera.projectionMatrix.elements[9]=-.06
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    dim.reset(true)
    dim.update(.35,true,center,radius)
    renderer.render(clearScene,camera)
    const {calls,triangles}=renderer.info.render
    gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    let maxAlpha=0,plateau=0,feather=0,clear=0,top=0,floor=0,maxInteriorAlpha=0
    for(let i=3;i<rgba.length;i+=4){
      const alpha=rgba[i]
      if(alpha>maxAlpha)maxAlpha=alpha
      if(alpha>=114)plateau++
      else if(alpha>0)feather++
    }
    // Project rings of known world points, including the lip and air
    // above both moving lunar bubbles. No use of the shader's ray math.
    for(const y of [0,.16,.68,1.1,1.65,2.15,2.58,2.95])for(const f of [0,.45,.82,1,1.01]){
      for(let j=0;j<(f?32:1);j++){
        const a=j*Math.PI/16
        sample.set(center.x+Math.sin(a)*radius*f,center.y+y,center.z+Math.cos(a)*radius*f).project(camera)
        const x=Math.floor((sample.x+1)*side*.5),v=Math.floor((sample.y+1)*side*.5)
        if(x<0||x>=side||v<0||v>=side)continue
        const alpha=rgba[(v*side+x)*4+3]
        maxInteriorAlpha=Math.max(maxInteriorAlpha,alpha)
        if(!alpha)clear++
        if(y>=2.15)top++
        if(y===0)floor++
      }
    }
    results.push({eye:offset<0?'left':'right',height,radius,clear,top,floor,maxInteriorAlpha,maxAlpha,plateau,feather,calls,triangles})
  }
  return results
}
