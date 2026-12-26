import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, type Vector3,
} from 'three'
import { NODES, type FishingLoopEngine } from '../gameplay/FishingLoopEngine'
import { outputColor } from '../shaders/ToyFlatCelShader'
import { toyMesh } from './Handheld'
import { GOLD, INK, Parts, Paint, PINE } from './Parts'

/** One screen-facing ribbon, offset in view space separately for each eye.
 * Both the red bobber and the actual line use the solver's endpoints. */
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
    uniforms:{uLine:{value:sim.nodes},uTension:{value:0}},defines:{LINE_POINTS:NODES},
    vertexShader:`
      uniform vec3 uLine[LINE_POINTS];
      varying float vEdge;
      void main(){
        int i=int(position.x+.5);
        vec4 mv=modelViewMatrix*vec4(uLine[i],1.);
        vec3 dir=uLine[min(i+1,LINE_POINTS-1)]-uLine[max(i-1,0)];
        vec3 diff=mat3(modelViewMatrix)*dir;
        vec2 screen=diff.xy*mv.z-mv.xy*diff.z;
        vec2 axis=normalize(vec2(-screen.y,screen.x)+vec2(1e-6));
        mv.xy+=axis*position.y*max(.00115,-mv.z*.00158);
        vEdge=position.y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float uTension;
      varying float vEdge;
      void main(){
        vec3 col=mix(vec3(.82,1.,1.),vec3(1.,.32,.21),smoothstep(.66,.93,uTension));
        float alpha=.95*(1.-smoothstep(.42,1.,abs(vEdge)));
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
  update(t:number,viewer?:Vector3) {
    const f=this.sim
    this.visible=f.attached
    if(!this.visible) return
    this.ribbon.material.uniforms.uTension!.value=f.getLineTension()
    this.float.position.fromArray(f.bobber)
    this.float.rotation.z=(f.getPhase()==='bite_window'?.47:.127)*Math.sin(t*9.3)
    this.float.rotation.x=f.getPhase()==='bobber_flying'?Math.sin(f.phaseTime*6)*.68:-.34
    if(viewer) this.float.rotation.y=Math.atan2(viewer.x-f.bobber[0],viewer.z-f.bobber[2])
  }
}
