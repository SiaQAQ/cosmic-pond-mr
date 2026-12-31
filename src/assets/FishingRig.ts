import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, type Vector3,
} from 'three'
import { NODES, type FishingLoopEngine } from '../gameplay/FishingLoopEngine'
import { clockTime, outputColor } from '../shaders/ToyFlatCelShader'
import { toyMesh } from './Handheld'
import { GOLD, INK, Parts, Paint, PINE } from './Parts'

/** One screen-facing ribbon, offset in view space separately for each eye.
 * Tension is expressed directly on the strand via color ramp, thickness and tremor. */
function makeLine(sim:FishingLoopEngine){
  const g=new BufferGeometry(), coordinates:number[]=[], indices:number[]=[]
  for(let i=0;i<NODES;i++){
    coordinates.push(i,-1,0,i,1,0)
    if(i>0) {
      const k=i*2
      indices.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  g.setAttribute('position',new Float32BufferAttribute(coordinates,3))
  g.setIndex(indices)
  const material=new ShaderMaterial({
    name:'Twelve-node elastic line',side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{uLine:{value:sim.nodes},uTension:{value:0},uTime:clockTime},defines:{LINE_POINTS:NODES},
    vertexShader:`
      uniform vec3 uLine[LINE_POINTS];
      uniform float uTension,uTime;
      varying float vEdge;
      varying float vAlong;
      void main(){
        int i=int(position.x+.5);
        float u=position.x/float(LINE_POINTS-1);
        vec4 mv=modelViewMatrix*vec4(uLine[i],1.);
        vec3 dir=uLine[min(i+1,LINE_POINTS-1)]-uLine[max(i-1,0)];
        vec3 diff=mat3(modelViewMatrix)*dir;
        vec2 screen=diff.xy*mv.z-mv.xy*diff.z;
        vec2 axis=normalize(vec2(-screen.y,screen.x)+vec2(1e-6));
        float swell=1.+.57*smoothstep(.456,.48,uTension)+.48*smoothstep(.76,.78,uTension);
        float pulse=1.+.20*sin(uTime*23.)*step(.78,uTension);
        mv.xy+=axis*(position.y*max(.00125,-mv.z*.00203)*swell*pulse);
        vEdge=position.y;
        vAlong=u;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float uTension,uTime;
      varying float vEdge;
      varying float vAlong;
      void main(){
        vec3 safe=vec3(221.,249.,247.)/255.;
        vec3 warm=vec3(255.,190.,59.)/255.;
        vec3 danger=vec3(255.,77.,109.)/255.;
        vec3 col=mix(safe,warm,smoothstep(.468,.48,uTension));
        col=mix(col,danger,smoothstep(.768,.78,uTension));
        float warn=(.5+.5*sin(uTime*23.-vAlong*7.))*step(.78,uTension);
        col=mix(col,vec3(1.,.87,.79),warn*.36);
        col=mix(col,col*vec3(.62,.44,.49),.72*smoothstep(.45,.82,abs(vEdge)));
        float alpha=.985*(1.-smoothstep(.62,1.,abs(vEdge)));
        ${outputColor}
      }`,
  })
  material.forceSinglePass=true
  const mesh=new Mesh(g,material)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  return mesh
}

function bobber(){
  const p=new Parts(true)
  p.ball(0xff5d54,0,-.046,0,.039,.045,.039,8,4,Paint.float)
  p.stick(PINE,0,-.02,0,0,.008,0,.007,.006,5,false)
  p.ball(GOLD,0,.008,0,.012,.012,.012,5,3)
  p.stick(INK,0,-.084,0,0,-.114,0,.005,.004,4,false)
  return toyMesh(p)
}
export class FishingRig extends Group {
  private readonly float=bobber()
  private readonly ribbon:ReturnType<typeof makeLine>
  private sim:FishingLoopEngine
  constructor(sim:FishingLoopEngine){
    super()
    this.sim=sim
    this.ribbon=makeLine(sim)
    this.visible=false
    this.add(this.ribbon,this.float)
  }
  update(t:number,viewer?:Vector3,dangling=false) {
    const f=this.sim
    this.visible=f.attached || dangling
    if(!this.visible) return
    this.ribbon.material.uniforms.uTension!.value=dangling?.18:f.getLineTension()
    if(dangling){
      // Tuck the bobber cleanly along the upper strand above the dangling fish.
      const n=f.nodes
      this.float.scale.setScalar(.61)
      this.float.position.set(n[6]!,n[7]!,n[8]!)
      this.float.rotation.z=.22*Math.sin(t*5.5)
      this.float.rotation.x=-.18
    }else{
      this.float.scale.setScalar(1)
      this.float.position.fromArray(f.bobber)
      this.float.rotation.z=(f.getPhase()==='bite_window'?.47:.127)*Math.sin(t*9.3)
      this.float.rotation.x=f.getPhase()==='bobber_flying'?Math.sin(f.phaseTime*6)*.68:-.34
    }
    if(viewer) this.float.rotation.y=Math.atan2(viewer.x-this.float.position.x,viewer.z-this.float.position.z)
  }
}
