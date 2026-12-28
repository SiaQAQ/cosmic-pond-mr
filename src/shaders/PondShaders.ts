import {
  BackSide, DoubleSide, EqualStencilFunc, InstancedMesh,
  PlaneGeometry, ShaderMaterial, Vector3, Vector4, type Material,
} from 'three'
import { KING_X, KING_Z, KING_ZONE } from '../gameplay/FishingLoopEngine'
import { caustic, clockTime, outputColor } from './ToyFlatCelShader'

export function insidePond<T extends Material>(m:T) {
  m.stencilWrite=true
  m.stencilFunc=EqualStencilFunc
  m.stencilRef=1
  m.stencilWriteMask=0
  return m
}

const vertex=/* glsl */`
varying vec3 p;
void main(){
  p=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

// The open lip, pool and bottom share one watertight lathed surface.
export function BasinShader() {
  return insidePond(new ShaderMaterial({
    name:'Lagoon depth',side:BackSide,
    uniforms:{
      uTime:{value:0},uStation:{value:1},
      uShallow:{value:new Vector3(.39,.89,.87)},
      uMid:{value:new Vector3(.09,.55,.69)},
      uDeep:{value:new Vector3(.08,.30,.48)},
    },
    vertexShader:vertex,
    fragmentShader:/* glsl */`
      varying vec3 p;
      uniform float uTime,uStation;
      uniform vec3 uShallow,uMid,uDeep;
      ${caustic}
      void main(){
        float d=-p.y, r=length(p.xz);
        vec3 col=mix(uShallow,uMid,smoothstep(.06,.91,d));
        col=mix(col,uDeep,smoothstep(.67,2.25,d));
        float a=atan(p.x,p.z);
        vec2 uv=vec2(a*.95,d);
        float beam=sin(16.*a+2.*d+.21*uTime)+.63*sin(31.*a+3.*d+.38*uTime);
        col+=vec3(.069,.10,.10)*smoothstep(.26,1.34,beam)*smoothstep(.65,1.,r)*(1.-d*.41);
        float pool=caustic(d>2.19?p.xz:uv,uTime);
        col+=vec3(.14,.16,.135)*pool*(.82-.25*d);
        col+=vec3(.16,.095,.07)*smoothstep(1.75,2.19,d)*(1.-r);
        col+=.012*sin(a*40.+d*9.)*smoothstep(.75,1.,r);
        if(d<.09){
          float trim=smoothstep(.02,.047,d);
          col=mix(vec3(.88,.70,.54),vec3(.48,.44,.49),trim*.85);
          col+=.034*sin(d*490.+sin(a*23.))+.09*pow(max(0.,-p.z),2.);
        }
        if(uStation==2. && d<.32){
          // Porcelain with two concentric blue bands and an underglaze wave.
          float h=d+.021*sin(a*22.);
          float stripe=1.-smoothstep(.006,.011,abs(h-.157));
          float edge=1.-smoothstep(.003,.008,abs(d-.07));
          vec3 bowl=mix(vec3(.99,.951,.894),vec3(.17,.55,.65),max(stripe,edge));
          bowl=mix(bowl,vec3(.93,.43,.38),smoothstep(.82,.94,cos(a*22.))*(1.-smoothstep(.003,.021,abs(h-.214))));
          col=mix(col,bowl,1.-smoothstep(.075,.31,d));
        }else if(uStation==3. && d<.24){
          float lip=.12+.018*sin(a*16.)+.084*pow(.5+.5*cos(a*13.),4.);
          col=mix(col,vec3(1.,.834,.392)+vec3(.02,.068,.107)*cos(d*34.),1.-smoothstep(lip-.009,lip+.007,d));
        }else if(uStation==4. && d<.26){
          col=mix(col,vec3(.774,.706,.929)+.081*sin(7.*a+d*25.),1.-smoothstep(.06,.26,d));
        }else if(uStation==5.){
          vec2 cell=abs(fract(vec2(a*7.63944,5.4*d))-.5);
          col+=.081*smoothstep(.459,.495,max(cell.x,cell.y));
          if(d<.09) col=mix(vec3(.18,.36,.45),vec3(.85,.99,.909),step(.72,fract(a*10.1859))*step(.024,d));
        }
        col+=.29*exp(-abs(d-.092)*145.);
        float alpha=1.;
        ${outputColor}
      }`,
  }))
}

export function StylizedPondWaterShader() {
  return insidePond(new ShaderMaterial({
    name:'StylizedPondWaterShader',transparent:true,depthWrite:false,
    uniforms:{
      uTime:clockTime,
      uSonar:{value:0},uTravel:{value:1},uReverse:{value:0},uFlow:{value:0},
      uChum:{value:0},
      uCrown:{value:new Vector4(KING_X,KING_Z,KING_ZONE,0)},
      uWater:{value:new Vector3(.48,.93,.92)},
      uRippleCenters:{value:[
        new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),
      ]},
    },vertexShader:vertex,
    fragmentShader:/* glsl */`
      varying vec3 p;
      uniform float uTime;
      uniform vec4 uRippleCenters[4];
      uniform float uSonar,uChum,uTravel,uReverse,uFlow;
      uniform vec4 uCrown;
      uniform vec3 uWater;
      ${caustic}
      void main(){
        vec2 uv=p.xz;
        float t=uFlow, r=length(uv);
        float l=sin(14.*uv.x+6.*uv.y+t*1.3)+sin(32.*uv.y+sin(uv.x*10.)-t);
        float foam=smoothstep(.946,1.,r+.012*l);
        float arc=1.-smoothstep(.003,.007,abs(r-.884-.008*l));
        foam=max(foam,arc*smoothstep(.85,1.6,l)*.8);
        float shine=smoothstep(1.73,2.,l)*smoothstep(.27,1.,r);
        float alpha=.046+.064*caustic(uv,t)+.7*foam+.49*shine;
        for(int i=0;i<4;i++){
          vec4 ripple=uRippleCenters[i];
          float age=(uTime-ripple.z)*.84;
          float d=distance(uv,ripple.xy);
          float wave=1.-smoothstep(.003,.012,abs(d-age*.74));
          alpha+=wave*(1.-smoothstep(.1,1.,age))*ripple.w;
        }
        vec3 col=mix(uWater,vec3(.96,1.,1.),smoothstep(.12,.45,alpha));
        if(uSonar>.0){
          vec2 offset=uv-uCrown.xy;
          float pulse=.5+.5*sin(uTime*3.);
          float outer=1.-smoothstep(.004,.012,abs(length(offset)-uSonar*(.67+.12*pulse)));
          float star=1.-smoothstep(.039,.047,sqrt(abs(offset.x*offset.y))+.45*length(offset));
          col=mix(col,vec3(1.,.88,.43),max(star,outer));
          alpha+=.85*star+outer*(.42+.32*pulse);
        }
        if(uChum>0.){
          vec3 tone=uChum==2.?vec3(.18,1.,.83):uChum==3.?vec3(1.,.85,.42):
            uChum==4.?.68+.32*cos(vec3(0.,2.1,4.2)+uv.x*9.+t*1.6):vec3(.78,1.,.91);
          float ripple=.5+.5*cos(r*24.-t*3.+l*.32);
          col=mix(col,tone,.46+.28*ripple);
          alpha+=uChum==2.?.14+.08*ripple:.07+.07*ripple;
        }
        if(uCrown.w>.5){
          vec2 offset=uv-uCrown.xy;
          float d=length(offset), pulse=.5+.5*cos(t*4.);
          float rim=1.-smoothstep(.007,.018,abs(d-uCrown.z+.012*pulse));
          float orbit=1.-smoothstep(.002,.011,abs(d-uCrown.z*.82));
          orbit*=smoothstep(-.4,.15,cos(atan(offset.y,offset.x)*12.+t*2.));
          float jewel=1.-smoothstep(.071,.083,d-.022*cos(atan(offset.x,offset.y)*5.));
          col=mix(col,vec3(1.,.75+.17*pulse,.23),max(jewel,max(rim,orbit)));
          alpha+=.99*(rim+orbit+jewel)+.12*(1.-smoothstep(.12,.23,d));
        }
        if(uReverse>.5){
          vec2 cell=fract(uv*vec2(4.,3.)-vec2(uFlow*.46,0.))-.5;
          float chevron=abs(cell.x-.73*abs(cell.y)+.11);
          float glyph=(1.-smoothstep(.046,.095,chevron))*(1.-smoothstep(.135,.211,abs(cell.y)));
          float sweep=pow(.5+.5*cos(uv.x*10.-uFlow*4.),3.);
          col=mix(col,vec3(1.,.51,.716),.23+.46*sweep);
          alpha+=.08+.22*sweep*glyph;
        }
        if(uTravel<1.){
          float ring=1.-smoothstep(.013,.15,abs(r-uTravel*1.32));
          float bath=sin(3.14159*uTravel);
          float foamPulse=pow(bath,3.);
          col=mix(col,vec3(.96,1.,.97),.68*foamPulse+.32*ring);
          alpha+=.76*foamPulse+ring;
        }
        alpha=min(.94,alpha);
        ${outputColor}
      }`,
  }))
}

// Ring vertices have a separate inner/outer attribute so the band stays 5 cm
// wide on a full-size pond independent of the aperture radius.
export function PastelPortalRimShader(){
  return new ShaderMaterial({
    name:'PastelPortalRimShader',
    uniforms:{
      uTime:clockTime,
      uRadius:{value:1},
      uRimA:{value:new Vector3(.57,1.,.945)},
      uRimB:{value:new Vector3(.845,.749,1.)},
    },
    transparent:true,depthWrite:false,
    vertexShader:/* glsl */`
      uniform float uRadius;
      varying vec2 vDir;
      varying float vOffset;
      void main(){
        vOffset=length(position.xz)>1. ? 1. : -1.;
        vDir=normalize(position.xz);
        vec3 pos=position;
        pos.xz=vDir*(1.+vOffset*.026/max(uRadius,.026));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vDir;
      varying float vOffset;
      uniform float uTime;
      uniform vec3 uRimA,uRimB;
      void main(){
        float u=vOffset;
        float a=atan(vDir.y,vDir.x);
        vec3 col=mix(uRimA,uRimB,.5+.5*sin(a*3.+uTime*.68+1.6*u));
        float edge=smoothstep(.62,.84,abs(u));
        float glint=pow(max(0.,cos(a*5.+uTime*.79)),14.);
        col=mix(col,vec3(.935,1.,1.),min(.95,edge*.83+.42*glint));
        float alpha=.86+.14*edge;
        ${outputColor}
      }`,
  })
}

/** Draw rays and bubbles in one instanced pass, reusing the same quad.
 * uFlow can run backwards without reversing the wall clock or splash ages. */
export function airAndLight(){
  const material=insidePond(new ShaderMaterial({
    name:'Pearls and shafts',side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{uFlow:{value:0},uBeam:{value:new Vector3(.78,1.,.983)}},
    vertexShader:/* glsl */`
      uniform float uFlow;
      varying vec2 vUv;
      varying float vFade;
      void main(){
        float i=float(gl_InstanceID);
        vUv=uv*2.-1.;
        if(i>=62.){
          i-=62.;
          float shift=1.-uv.y;
          float width=mod(i,3.)<.1?.105:.036;
          vec3 p=vec3(-.82+i*.244+shift*.53+vUv.x*width*(1.+2.*shift),
            -.103-1.877*shift,-.34+.23*cos(i*13.8)+shift*.54);
          p.x+=.048*sin(p.z*3.+uFlow*.75);
          vFade=-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }else{
          float a=i*2.39996, r=.23+.66*fract(i*.618);
          float f=fract(i*.345+uFlow*(.083+.039*fract(i*.78)));
          vec3 p=vec3(r*cos(a)+.045*sin(i+6.*f),-1.68+f*1.59,r*sin(a));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          mv.xy+=position.xy*(.012+.045*pow(fract(i*.2568),2.));
          vFade=smoothstep(0.,.17,f)*(1.-smoothstep(.94,1.,f));
          gl_Position=projectionMatrix*mv;
        }
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vUv;
      varying float vFade;
      uniform vec3 uBeam;
      void main(){
        vec3 col;
        float alpha;
        if(vFade<0.){
          float h=vUv.y*.5+.5;
          alpha=.145*(1.-smoothstep(.38,1.,abs(vUv.x)))*h*(1.-smoothstep(.93,1.,h));
          col=uBeam;
        }else{
          float r=length(vUv);
          float ring=smoothstep(.65,.86,r)*(1.-smoothstep(.86,1.,r));
          float dotLight=1.-smoothstep(.14,.28,length(vUv-vec2(-.34,.38)));
          col=vec3(.86,1.,.99);
          alpha=(.08*(1.-smoothstep(.8,1.,r))+.74*ring+.96*dotLight)*vFade;
        }
        ${outputColor}
      }`,
  }))
  material.forceSinglePass=true
  const mesh=new InstancedMesh(new PlaneGeometry(1,1),material,69)
  mesh.frustumCulled=false
  return mesh
}
