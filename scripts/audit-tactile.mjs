// Deterministic stress tests outside the XR update loop. Synthetic noise
// bounds and frame rates are test inputs, not headset tracking estimates.
import { PerspectiveCamera, Vector3, Quaternion } from 'three'
import assert from 'node:assert/strict'

export async function auditTactile(load) {
  const seed=0x36050ace
  let state=seed
  const uniform=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const range=(min,max)=>min+(max-min)*uniform()
  const placement=await auditPanels(load,range)
  const physics=await auditSwing(load,range,uniform)
  const casts=await auditThrows(load,range)
  console.log('PASS',placement.shots,'panel placements,',physics.frames,'pendulum frames,',casts.shots,'noisy casts')
  return {seed,placement,physics,casts}
}

// The panel can open obliquely to the desk, even with arbitrary room
// origin, desk yaw, eye height, roll, pitch or partial couch recline.
async function auditPanels(load,range) {
  const {FishingSession}=await load('gameplay/FishingSession')
  const {Drawing}=await load('spatial/Drawing')
  const {HeldTools}=await load('assets/Handheld')
  const d=new Drawing(()=>{}),camera=new PerspectiveCamera()
  const g=new FishingSession(d,new HeldTools(),camera),panel=g.market,desk=d.desk
  const q=new Quaternion(),v=new Vector3()
  const placement={shots:0, minBottom:100,minEye:100,minTank:100, layouts:{above:0,far:0,near:0}}
  for(let i=0;i<5000;i++){
    const yaw=range(-Math.PI,Math.PI), offset=range(-1.3,1.3)+yaw
    camera.rotation.set(range(-1.57,.82),yaw,range(-.30,.30),'YXZ')
    const eye=camera.position.set(range(-3,3),range(.68,2.03),range(-3,3))
    const scale=range(.82,1.30), depth=range(.165,1.72)
    desk.place([eye.x-depth*Math.sin(offset),range(.5,1.12),eye.z-depth*Math.cos(offset)],.28*scale)
    desk.rotation.y=range(-Math.PI,Math.PI)
    panel.open(i%2?'dex':'market')
    panel.update(.28)
    const {mesh}=panel,kind=panel.snapshot().placement
    placement.layouts[kind]++
    placement.shots++
    mesh.updateMatrixWorld()
    // Exact point-to-square distance. The cylinder bound follows from
    // the entire panel lying to one side of a support plane.
    v.subVectors(eye,mesh.position).applyQuaternion(q.copy(mesh.quaternion).invert())
    const h=mesh.scale.x/2
    placement.minEye=Math.min(placement.minEye,Math.hypot(Math.max(0,Math.abs(v.x)-h),Math.max(0,Math.abs(v.y)-h),v.z))
    for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
      v.set(j/8-.5,k/8-.5,0).applyMatrix4(mesh.matrixWorld)
      const up=v.y-desk.position.y-.36*scale
      if(kind==='above')placement.minBottom=Math.min(placement.minBottom,up)
      const r=Math.max(0,Math.hypot(v.x-desk.position.x,v.z-desk.position.z)-.28*scale)
      placement.minTank=Math.min(placement.minTank,Math.hypot(r,Math.max(0,up,desk.position.y-v.y)))
    }
    panel.close()
  }
  assert(Object.values(placement.layouts).every(n=>n>0))
  assert(placement.minEye>=.48&&placement.minTank>=.06&&placement.minBottom>=.08)
  return placement
}

// Four seconds of moving the tip, followed by five seconds of rest.
// Jitter the timestep by 20% and occasionally miss a sample.
async function auditSwing(load,range,uniform) {
  const {HookPendulum}=await load('gameplay/HookPendulum')
  const pendulum=new HookPendulum()
  const physics={frames:0, cycles:0, maxError:0, minHeight:100, maxSettle:0}
  for(let i=0;i<350;i++){
    const pivot=new Vector3(.35,1.32,-.52), minY=range(.06,.206)
    let clock=0
    const l=range(3,8),r=range(1.25,4.7),az=range(0,Math.PI*2)
    const hz=[50,72,80,90,120][i%5]
    pivot.set(.42*Math.cos(az),1.03+.94*Math.sin(-4*r),-.51+.29*Math.sin(az))
    pendulum.reset(pivot,minY)
    physics.cycles++
    while(clock<9){
      const dt=range(.8,1.2)/hz*(uniform()<.02?2:1)
      clock+=dt
      const t=Math.min(clock,4)
      pivot.set(.42*Math.cos(t*l+az),1.03+.94*Math.sin((t-4)*r),-.51+.29*Math.sin(t*r*.55))
      pendulum.step(pivot,minY,dt)
      physics.frames++
      physics.maxError=Math.max(physics.maxError,Math.abs(pendulum.hook.distanceTo(pivot)-.28))
      physics.minHeight=Math.min(physics.minHeight,pendulum.hook.y-minY)
    }
    physics.maxSettle=Math.max(Math.hypot(pendulum.hook.x-pivot.x,pendulum.hook.z-pivot.z),physics.maxSettle)
  }
  assert(physics.maxError<1e-6&&physics.minHeight>-1e-6&&physics.maxSettle<.01)
  return physics
}

// Rotate the whole throw in world space. On every sample vary X/Z by
// 0.8 mm, Y by 3 mm, ray by 0.001/0.002, and frame time by 16%.
// Compare the direction with the intended 84% arm + 16% rod blend.
async function auditThrows(load,range) {
  const {CastMotion}=await load('core/CastMotion')
  const {Slingshot,swingSight,drawPower}=await load('gameplay/Slingshot')
  const casts={shots:0,missed:0,wrong:0,nonmonotone:0,worstAzimuth:0,drift:0}
  const c=new CastMotion(),shot=new Slingshot(),p=new Vector3(),ray=new Vector3(),out=[0,0,0]
  for(let i=0;i<500;i++){
    const yaw=range(-Math.PI,Math.PI),hz=[60,72,80,90,120][i%5]
    const axis=new Vector3(Math.sin(yaw),0,-Math.cos(yaw)),right=new Vector3(-axis.z,0,axis.x)
    const center=axis.clone().multiplyScalar(1.51).toArray()
    for(const angle of [-.35,0,.35]){
      let reach=-Infinity
      for(const speed of [.72,1.5,2.38]){
        const stroke=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(right,Math.sin(angle))
        const initPitch=range(-.16,.16)
        ray.copy(axis);ray.y=initPitch;ray.normalize()
        c.begin(p.set(0,1.1,0),ray)
        for(let n=0;n<12;n++)c.sample(p,ray,1/hz)
        let t=0
        while(t<.12){
          const dt=range(.84,1.16)/hz
          t+=dt
          p.copy(stroke).multiplyScalar(speed*t)
          p.x+=range(-.0008,.0008);p.z+=range(-.0008,.0008);p.y=1.1+range(-.003,.003)
          ray.copy(axis).addScaledVector(right,range(-.001,.001))
          ray.y=initPitch+range(-.002,.002);ray.normalize()
          if(c.sample(p,ray,dt))break
        }
        casts.shots++
        if(!c.ready)casts.missed++
        const x=c.heading.dot(right)
        const azimuth=Math.atan2(x,c.heading.dot(axis))
        if(angle===0?Math.abs(azimuth)>.065:Math.sign(angle)!==Math.sign(x))casts.wrong++
        casts.worstAzimuth=Math.max(casts.worstAzimuth,Math.abs(azimuth-Math.atan2(.84*Math.sin(angle),.84*Math.cos(angle)+.16))*180/Math.PI)
        swingSight(out,center,1,p,c.heading,c.power)
        shot.solve([p.x+axis.x*.56,1.05,p.z+axis.z*.56],out,center,1,c.power,undefined,true)
        shot.sample(out,1)
        const next=axis.x*out[0]+axis.z*out[2]
        assert(Number.isFinite(next) && !shot.rim)
        if(next<=reach)casts.nonmonotone++
        reach=next
      }
    }
    const hold=range(0,.27)
    casts.drift=Math.max(casts.drift,Math.abs(drawPower(0,hold,true)-drawPower(60,hold,true)))
  }
  assert(!casts.missed && !casts.wrong && !casts.nonmonotone && !casts.drift && casts.worstAzimuth<5)
  return casts
}
