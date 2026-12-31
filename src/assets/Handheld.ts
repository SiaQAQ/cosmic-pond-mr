import { Group, Matrix4, Mesh, Object3D, Vector2, Vector3 } from 'three'
import { ToyBatch } from './ToyBatch'
import type { UpgradeTier } from '../types/contracts'
import { CREAM, GOLD, INK, MINT, Parts, Paint, PINE, ROSE } from './Parts'
import { ToyFlatCelShader } from '../shaders/ToyFlatCelShader'

export const ROD_PITCH=Math.atan2(.612,.477)
export const ROD_LENGTH=Math.hypot(.612,.477)
const teal=0x4ab7b0, lavender=0xbf9ee5, violet=0x866caa, honey=0xe99549

export function toyMesh(parts:Parts) {
  const mesh=new Mesh(parts.geometry(),ToyFlatCelShader(false,false,parts.rounded))
  mesh.renderOrder=3
  return mesh
}

/** Metres, origin at grip. A sealed two-tone cuff ends the silhouette. */
export function glove(side:1|-1) {
  const b=new Parts(true)
  const x=.063,z=-.034
  b.ball(MINT,side*x,-.018,z,.044,.061,.041,10,6,0,0,0,side*.37)
  b.ball(MINT,side*(x-.024),-.018,z-.015,.049,.054,.03,8,5)
  b.stick(MINT,side*(x+.011),-.049,z+.001,side*(x+.04),-.084,z+.006,.036,.034,12)
  b.stick(PINE,side*(x+.025),-.066,z,side*(x+.029),-.072,z+.002,.043,.045,12)
  b.stick(CREAM,side*(x+.029),-.071,z+.002,side*(x+.05),-.1,z+.005,.046,.048,16)
  b.stick(0xf4dcb8,side*(x+.05),-.1,z+.005,side*(x+.053),-.105,z+.006,.048,.042,12)
  // Connect the fingertips behind the tuner, also visible with an open grip.
  b.ball(MINT,-side*.003,-.020,-.038,.059,.046,.026,8,5)
  // Fingertips curl around the far side of the tuner or rod.
  for(let i=0;i<4;i++){
    const t=i===3?.86:1
    const px=-side*.049
    b.ball(MINT,px,.012-.021*i,-.011,.023*t,.0118*t,.018,8,5,0,.1,side*.52,.14*side)
  }
  b.ball(MINT,side*(x-.014),.018,z+.035,.02,.034,.018,9,5,0,.4,0,-side*.83)
  b.ball(CREAM,side*(x-.022),.032,z+.059,.016,.023,.016,8,5,0,.28,0,-side*.91)
  const mesh=toyMesh(b)
  mesh.name=side===-1?'Mint glove L':'Mint glove R'
  return mesh
}

export function PlanetTuner() {
  const root=new Group(), b=new Parts(true), orb=new Parts(true)
  b.box(lavender,0,.021,0,.116,.17,.047,.021)
  b.box(CREAM,0,.025,.013,.105,.155,.037,.018)
  b.stick(teal,0,.057,.03,0,.057,.039,.037,.035,12)
  b.stick(violet,0,.057,.039,0,.057,.041,.028,.027,10)
  b.ball(0xc9a3ea,0,.057,.041,.023,.023,.014,9,5,Paint.star)
  for(const [x,y,c] of [[-.023,.004,GOLD],[.023,.004,ROSE],[0,-.018,teal],[-.025,-.03,MINT],[.025,-.03,GOLD]] as const) {
    b.ball(c,x,y,.033,.011,.011,.006,6,3)
  }
  b.stick(honey,.054,.057,0,.067,.057,0,.013,.013,8)
  b.stick(teal,0,.101,0,0,.113,0,.021,.028,10)
  b.stick(0xa6ffeb,0,.113,0,0,.116,0,.023,.021,7)
  orb.ball(0x64bfe9,0,0,0,.034,.034,.034,10,5,Paint.planet)
  orb.ring(0xffdf83,0,0,0,.05,.0028,1.30,.26,0,16,3)
  orb.ball(ROSE,.047,.016,.006,.007,.007,.007,6,3)
  const planet=toyMesh(orb)
  planet.position.y=.167
  root.add(toyMesh(b),planet)
  root.name='Planet tuner'
  return {root,planet}
}

function stowedBobber(b:Parts){
  b.stick(CREAM,0,.612,-.477,0,.455,-.477,.001,.001,4,false)
  b.ball(0xff695c,0,.445,-.477,.016,.021,.016,8,4,Paint.float)
  b.stick(CREAM,0,.432,-.477,0,.445,-.477,.012,.016,8)
  b.stick(INK,0,.414,-.477,0,.432,-.477,.002,.003,6)
}

export function ToyFishingRod(stowed=true) {
  const root=new Group(), b=new Parts(true), crank=new Parts()
  b.stick(PINE,0,-.104,0,0,-.087,0,.019,.02,10)
  b.stick(GOLD,0,-.09,0,0,.066,0,.019,.018,10)
  b.stick(CREAM,0,.045,0,0,.067,0,.02,.021,10)
  const joints=[
    [0,.063,0,.019],[0,.193,-.045,.014],[0,.337,-.128,.011],
    [0,.461,-.23,.008],[0,.557,-.353,.005],[0,.618,-.477,.003],
  ] as const
  for (let i=1;i<joints.length;i++) {
    const [x,y,z,r]=joints[i-1]!, [X,Y,Z,R]=joints[i]!
    b.stick(i%2?GOLD:0xffe399,x,y,z,X,Y,Z,r,R,8,false)
    b.stick(teal,X,Y,Z,X+(x-X)*.13,Y+(y-Y)*.13,Z+(z-Z)*.13,R+.003,R+.004,6)
    if(i>1) b.ring(PINE,X,Y-.006,Z,.012,.0027,.24,0,0,7,3)
  }
  // Centre the spool and handle on the same transform for magnetic grip.
  crank.stick(PINE,.015,0,0,.102,0,0,.024,.024,8)
  for (const x of [.017,.069,.088]) crank.stick(CREAM,x-.004,0,0,x+.005,0,0,.036,.036,9)
  crank.stick(MINT,.024,0,0,.066,0,0,.026,.026,12,false,Paint.reel)
  crank.stick(GOLD,.002,0,0,.016,0,0,.012,.012,6)
  crank.stick(0xa17668,0,0,0,0,-.038,.021,.006,.007,6,false)
  crank.stick(GOLD,-.035,-.038,.021,.006,-.038,.021,.011,.011,8)
  if(stowed) stowedBobber(b)
  const reel=toyMesh(crank)
  reel.position.set(-.096,.10,.015)
  root.add(toyMesh(b),reel)
  root.name='Candy rod'
  return {root,reel}
}

export class HeldTools {
  readonly left = new Group()
  readonly right = new Group()
  readonly tuner = PlanetTuner()
  readonly rod = ToyFishingRod(false)
  readonly tip=new Vector3()
  readonly flex=new Vector2()
  readonly hub=new Vector3()
  readonly handle=new Vector3()
  readonly rodPose=new Matrix4()
  private readonly still=new Matrix4()
  private readonly grasp=new Matrix4()
  private readonly instrument=new Matrix4()
  private readonly globe=new Matrix4()
  showTuner=false
  tunerMix=0
  private returnSpeed=0
  private proximity=0
  reelLocked=false
  reelFlash=0
  handMode=false
  handMix=0
  get spoolScale(){return 1+.28*this.proximity}

  private readonly localReel=new Matrix4()
  private readonly grip=new Matrix4()
  private readonly pivot=new Object3D()
  private readonly gloveL=glove(-1)
  private readonly gloveR=glove(1)
  private readonly leftBatch:ToyBatch
  private readonly rightBatch:ToyBatch
  rodTier:UpgradeTier=1
  tunerTier:UpgradeTier=1
  station=1
  morphProgress=1
  busy=false
  cranking=false
  holding=false
  lift=0
  wind=0
  constructor(){
    const float=new Parts(true)
    stowedBobber(float)
    this.leftBatch=new ToyBatch([
      this.gloveL.geometry,(this.tuner.root.children[0] as Mesh).geometry,this.tuner.planet.geometry,
    ],false,false,3,true)
    this.rightBatch=new ToyBatch([
      this.gloveR.geometry,(this.rod.root.children[0] as Mesh).geometry,this.rod.reel.geometry,float.geometry(),
    ],false,false,4,true)
    this.leftBatch.material.defines.TUNER=1
    this.leftBatch.material.uniforms.uStation={value:1}
    this.rightBatch.material.defines.ROD=1
    this.rightBatch.material.uniforms.uFlex={value:this.flex}
    this.left.add(this.leftBatch)
    this.right.add(this.rightBatch)
    this.update(0)
  }
  /** Choose one upward flick relative to the grip at landing. Never follow
   * the camera or compensate when the angler lowers the rod afterwards. */
  presentationPitch(){
    this.right.updateMatrix()
    const r=this.right.matrix.elements
    const a=.588*r[5]-.477*r[9], b=.477*r[5]+.588*r[9]
    const amplitude=Math.max(.001,Math.hypot(a,b))
    return Math.max(.045,Math.min(2.12,Math.atan2(b,a)-Math.acos(Math.min(1,.558/amplitude))))
  }
  restoreRod(){
    this.handMode=false
    this.handMix=this.returnSpeed=0
    this.resolveRod()
  }
  resolveRod(){
    this.right.updateMatrix()
    this.pivot.rotation.set(this.lift-.51*this.handMix,0,0)
    this.pivot.scale.setScalar(Math.max(.002,1-this.handMix))
    this.pivot.updateMatrix()
    this.rodPose.multiplyMatrices(this.right.matrix,this.pivot.matrix)
    this.tip.set(this.flex.x,.612-this.flex.y,-.477).applyMatrix4(this.rodPose)
    this.hub.set(-.096,.10,.015).applyMatrix4(this.rodPose)
  }
  update(t:number,dt=1/72) {
    this.proximity+=((this.cranking?1:0)-this.proximity)*(1-Math.exp(-dt*20))
    this.reelFlash=Math.max(0,this.reelFlash-dt*5.7)
    // Integrate in bounded substeps for a soft overshoot on return.
    for(let rest=Math.min(.09,dt);rest>0;){
      const h=Math.min(.008,rest)
      this.returnSpeed+=((Number(this.handMode)-this.handMix)*560-this.returnSpeed*(this.handMode?43:32))*h
      this.handMix+=this.returnSpeed*h
      rest-=h
    }
    const planet=this.tuner.planet
    this.leftBatch.material.uniforms.uStation!.value=this.station
    planet.rotation.y=t*.66+this.morphProgress*Math.PI*2
    planet.scale.setScalar(1+.26*Math.sin(Math.PI*this.morphProgress))
    planet.position.y=.167+Math.sin(t*2.7)*.004
    planet.updateMatrix()
    this.left.updateMatrix()
    this.resolveRod()
    this.rod.reel.scale.set(1,this.spoolScale,this.spoolScale)
    this.rod.reel.rotation.x=this.wind
    this.rod.reel.updateMatrix()
    this.localReel.multiplyMatrices(this.pivot.matrix,this.rod.reel.matrix)
    this.handle.set(-.024,-.038,.021).applyMatrix4(this.localReel).applyMatrix4(this.right.matrix)
    const grip=1-Math.max(0,Math.min(1,this.handMix))
    this.rightBatch.pose(0,this.grasp.makeTranslation(-.031*grip,0,.034*grip))
    if(this.handMix>.986){
      this.rightBatch.hide(1)
      this.rightBatch.hide(2)
    }else{
      this.rightBatch.pose(1,this.pivot.matrix,0,0,this.rodTier)
      this.rightBatch.pose(2,this.localReel,.62*this.proximity+.38*this.reelFlash,Number(this.reelLocked),this.rodTier)
    }
    if(this.busy||this.handMix>.986) this.rightBatch.hide(3)
    else this.rightBatch.pose(3,this.pivot.matrix)
    if(this.reelLocked){
      // Magnetic coupling only offsets the visible glove. Actual controller
      // coordinates remain unchanged for the physical crank measurement.
      this.grip.copy(this.left.matrix).invert().multiply(this.right.matrix)
      this.grip.setPosition(this.tipLocal.copy(this.handle).applyMatrix4(this.inverse.copy(this.left.matrix).invert()))
      this.leftBatch.pose(0,this.grip)
    } else this.leftBatch.pose(0,this.still)
    const show=this.showTuner && !this.holding && !this.cranking
    this.tunerMix=Math.max(0,Math.min(1,this.tunerMix+dt*(show?8:-10)))
    const m=this.tunerMix, k=m*m*(3-2*m)
    this.tuner.root.visible=k>.001
    if(!this.tuner.root.visible){
      this.leftBatch.hide(1)
      this.leftBatch.hide(2)
    } else {
      this.instrument.makeScale(k,k,k)
      this.leftBatch.pose(1,this.instrument,0,0,this.tunerTier)
      this.leftBatch.pose(2,this.globe.multiplyMatrices(this.instrument,planet.matrix),0,0,this.tunerTier)
    }
  }
  private readonly tipLocal=new Vector3()
  private readonly inverse=new Matrix4()
}
