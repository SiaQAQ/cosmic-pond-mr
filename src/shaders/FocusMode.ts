import { Mesh, NotEqualStencilFunc, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { FocusUniforms } from '../types/contracts-m36'
import { outputColor } from './ToyFlatCelShader'

export function focusUniforms():FocusUniforms {
  return {uFocusDim:{value:0},uPondCenter:{value:new Vector3()},uPondRadius:{value:1}}
}

// Handle asymmetric projections in each eye. Render only in front of empty
// passthrough pixels, behind every toy, and never write depth or stencil.
function curtain(values:FocusUniforms){
  const material=new ShaderMaterial({
    name:'MR pond penumbra',transparent:true,depthTest:true,depthWrite:false,
    stencilWrite:true,stencilFunc:NotEqualStencilFunc,stencilRef:1,stencilWriteMask:0,
    uniforms:{...values},
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vec4 eye=inverse(projectionMatrix)*vec4(position.xy,0.,1.);
        vRay=transpose(mat3(viewMatrix))*eye.xyz;
        gl_Position=vec4(position.xy,.999999,1.);
      }`,
    fragmentShader:`
      uniform vec3 uPondCenter;
      uniform float uFocusDim,uPondRadius;
      varying vec3 vRay;
      void main(){
        vec3 direction=normalize(vRay);
        vec3 d=cameraPosition-uPondCenter;
        // Closest point of the sight line to the vertical water column.
        // Include the complete airspace over the rim up to the high P4 orbs.
        float travel=direction.y<0.?max(0.,d.y)/max(.0001,-direction.y):
          max(.55,3.2-d.y)/max(.0001,direction.y);
        float closest=-dot(d.xz,direction.xz)/max(.00001,dot(direction.xz,direction.xz));
        float radial=length(d.xz+direction.xz*clamp(closest,0.,travel));
        float r=max(.01,uPondRadius);
        float alpha=.45*uFocusDim*smoothstep(r*1.04,r*1.53+.085,radial);
        vec3 col=vec3(.048,.094,.153);
        ${outputColor}
      }`,
  })
  const mesh=new Mesh(new PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=-10
  mesh.name='Passthrough focus'
  return mesh
}

/** One easing clock and one set of referenced uniforms per active scene. */
export class FocusMode {
  readonly uniforms=focusUniforms()
  readonly curtain=curtain(this.uniforms)
  private progress=0
  passthrough=false
  get dim(){return this.uniforms.uFocusDim.value}
  reset(passthrough:boolean){
    this.passthrough=passthrough
    this.progress=this.uniforms.uFocusDim.value=0
    this.curtain.visible=false
  }
  update(dt:number,active:boolean,position:Vector3,radius:number){
    const u=this.uniforms
    this.progress=Math.min(1,Math.max(0,this.progress+dt*(active?1/.35:-1/.40)))
    const x=this.progress
    u.uFocusDim.value=x*x*(3-2*x)
    u.uPondCenter.value.copy(position)
    u.uPondRadius.value=radius
    this.curtain.visible=this.passthrough&&this.dim>.001
  }
}
