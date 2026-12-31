import { CanvasArt } from './CanvasArt'
import { DataTexture, RedFormat, RepeatWrapping, ShaderMaterial, Vector3 } from 'three'

// Palette math is in display colours. Convert back to linear before Three's
// framebuffer conversion so WebXR and the monitor use the same swatches.
export const outputColor = /* glsl */`
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(col,0.,1.),alpha));
  #include <colorspace_fragment>
`
export const caustic = /* glsl */`
float caustic(vec2 p,float t) {
  vec2 a = p*16.0;
  a+=.85*sin(a.yx*.9 + t*.6)+.45*sin(a.yx*1.65-t*.7);
  float q = sin(a.x+t*.7)+cos(a.y-t*.48)+.36*cos(a.x*.68-a.y*.83+t);
  return 1.-smoothstep(.055,.20,abs(q));
}
`

export const clockTime = {value:0}
export const floorLevel = {value:0}
const pixels = new Uint8Array(256*256)
let seed = 49
for (let i=0; i<pixels.length; i++) {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0
  pixels[i]=seed>>>24
}
export const paper = new DataTexture(pixels,256,256,RedFormat)
paper.wrapS=paper.wrapT=RepeatWrapping
paper.needsUpdate=true

/** Two tiny labels painted once on the programmatic mug and ticket. */
function toyLabels(){
  const ink=new CanvasArt(256,128)
  const c=ink.ctx
  if(c){
    c.fillStyle='#fffbdb'
    c.fillRect(0,0,256,64)
    c.fillStyle='#1f6464'
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='900 34px system-ui, sans-serif'
    c.fillText('世界第一钓鱼佬',128,32,237)
    c.fillStyle='#fff0c2'
    c.fillRect(0,64,256,64)
    c.font='900 45px system-ui, sans-serif'
    c.fillStyle='#b84843'
    c.fillText('★ 777',65,96,116)
    c.fillStyle='#ae3c58'
    c.fillRect(136,70,111,53)
    c.font='900 25px system-ui, sans-serif'
    c.fillStyle='#fff7da'
    c.fillText('昨日过期',191,97,103)
    ink.refresh()
  }
  return ink.texture
}
const labels=toyLabels()

const vertexShader=/* glsl */`
#include <common>
uniform float uTime, uSquash, uWigglePhase, uShiny;
#ifdef ROD
  uniform vec2 uFlex;
#endif
attribute vec4 tint,detail;
#ifdef SLOT_COUNT
  attribute float slot;
  uniform mat4 uParts[SLOT_COUNT];
  uniform vec4 uStates[SLOT_COUNT];
#endif
#ifdef ROUND_TOY
  attribute mat3 axes;
  varying mat3 vAxes;
#endif
varying vec4 vTint, vDetail;
varying vec3 vNormal, vWorld;
void main(){
  vec3 p=position;
  vec3 n=normal;
  vDetail=detail;
  vTint=tint;
  float wiggle=uWigglePhase, squash=uSquash;
  #ifdef SLOT_COUNT
    int j=int(slot+.5);
    mat4 part=uParts[j];
    vec4 state=uStates[j];
    if(state.z==0.){
      gl_Position=vec4(0.,0.,2.,1.);
      return;
    }
    wiggle=state.x;
    squash=state.y;
    #ifdef ROD
      // Same local tip as HeldTools.resolveRod. Reel and grip stay rigid.
      if(j==1 || j==3){
        float lever=clamp((-p.z-.045)/.432,0.,1.);
        p.xy+=vec2(uFlex.x,-uFlex.y)*lever*lever;
      }
    #endif
    #ifdef GEAR
      if(slot>.5 && state.w>1.5){
        float band=smoothstep(.15,.83,sin(position.y*131.+position.x*37.));
        vec3 upgraded=state.w>2.5?vec3(.69,.61,.968):vec3(.25,.78,.85);
        if(state.w>3.5){
          vec3 rainbow=.76+.216*cos(position.y*20.+vec3(.0,2.1,4.2));
          upgraded=mix(vec3(1.,.735,.23),rainbow,.7*band);
        }
        vTint.rgb=mix(tint.rgb,upgraded, (.48+.39*band)*step(.38,tint.r+tint.g));
      }
    #endif
    #ifdef ROD
      if(j==2)vTint.rgb=mix(vTint.rgb,mix(vec3(.48,1.,.88),vec3(1.,.81,.38),state.y),.46*state.x);
    #endif
  #endif
  #ifdef FISH
    if(abs(detail.w-35.)<.1) p.y+=.179*sin(wiggle*.65);
    if(abs(detail.w-15.)<.1) p.y+=.179*sin(wiggle*.65)*(detail.y+.5);
    float glint=uShiny;
    #ifdef SLOT_COUNT
      glint=step(1.5,state.w);
    #endif
    if(glint>.5 && tint.r+tint.g+tint.b>.93){
      vec3 pearl=.75+.24*cos(vec3(.2,2.4,4.4)+position.z*3.+uTime*2.);
      float stripe=pow(.5+.5*sin(uTime*4.+position.z*4.-position.y*2.),9.);
      vTint.rgb=mix(tint.rgb,pearl,.44)+.26*stripe;
    }
    float z=p.z;
    if(detail.w>19.5) z-=(transpose(inverse(axes))*detail.xyz).z;
    p.x+=sin(wiggle+z*2.)*smoothstep(.28,1.73,-z)*.30;
    vec3 stretch=vec3(1.+.42*squash,1.-squash,1.+.42*squash);
    p*=stretch;
  #endif
  #ifdef SUBMERGED
    if(abs(detail.w-6.)<.1) p.x+=.018*(detail.y+1.)*sin(uTime*1.45+p.z*6.+p.y*3.);
  #endif
  #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;
    n=mat3(instanceMatrix)*n;
  #endif
  #ifdef ROUND_TOY
    mat3 localAxes=axes;
    #ifdef FISH
      localAxes=mat3(1./stretch.x,0.,0.,0.,1./stretch.y,0.,0.,0.,1./stretch.z)*localAxes;
    #endif
    #ifdef USE_INSTANCING
      localAxes=mat3(instanceMatrix)*localAxes/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
    #endif
    #ifdef SLOT_COUNT
      localAxes=mat3(part)*localAxes/dot(part[0].xyz,part[0].xyz);
    #endif
    vAxes=transpose(mat3(viewMatrix))*normalMatrix*localAxes;
  #endif
  #ifdef SLOT_COUNT
    p=(part*vec4(p,1.)).xyz;
    n=mat3(part)*n;
  #endif
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=inverseTransformDirection(normalMatrix*n,viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`

const fragmentShader=/* glsl */`
varying vec4 vTint,vDetail;
varying vec3 vNormal,vWorld;
uniform float uTime,uFloor,uSoftGloss,uFossil;
#if defined(ROOM_FOCUS) || defined(DESK_FOCUS)
  uniform float uFocusDim;
#endif
uniform sampler2D uPaper;
#ifdef FISH
  uniform sampler2D uLabels;
  uniform float uReach;
#endif
uniform vec3 uLightDir;
#ifdef SUBMERGED
  uniform vec3 uVeil;
#endif
#ifdef TUNER
  uniform float uStation;
#endif
#ifdef SUN_FACE
  uniform float uGasp;
#endif
#ifdef BOT_SCREEN
  uniform sampler2D uFaceAtlas;
  uniform float uFace;
#endif
#ifdef ROUND_TOY
  varying mat3 vAxes;
  uniform mat4 projectionMatrix;
#endif
${caustic}
float dotMask(vec2 p,float r) { return 1.-smoothstep(r-.028,r+.028,length(p)); }
void main(){
  vec3 base=vTint.rgb, q=normalize(vDetail.xyz+vec3(.00001));
  vec3 N=normalize(vNormal);
  vec3 V=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-vWorld);
  float kind=vDetail.w;
  #ifdef ROUND_TOY
    // Intersect this eye's view ray with each ellipsoid inside its conservative
    // polygon shell. Reproject the hit so overlapping parts keep true depth.
    gl_FragDepth=gl_FragCoord.z;
    if(kind>19.5){
      kind-=20.;
      vec3 D=V*vAxes;
      vec3 P=vDetail.xyz;
      float A=dot(D,D),B=dot(D,P);
      float disc=B*B-A*(dot(P,P)-1.);
      if(disc<0.) discard;
      float travel=(B-sqrt(disc))/A;
      q=P-travel*D;
      N=normalize(vAxes*q);
      vec4 clip=projectionMatrix*viewMatrix*vec4(vWorld-travel*V,1.);
      gl_FragDepth=.5+.5*clip.z/clip.w;
    }
  #endif
  float shine=0.;
  if (kind>.5 && kind<1.5) {
    base=mix(base,vec3(1.,.906,.66),.91*(1.-smoothstep(-.40,-.36,q.y-.24*q.z)));
    base=mix(base,vec3(1.,.58,.57),.67*dotMask(vec2(abs(q.x)-.77,q.y-.035),.14)*step(.3,q.z));
    float speck=dotMask(q.zy-vec2(-.52,.40),.10)+dotMask(q.zy-vec2(-.32,.55),.055);
    base=mix(base,vec3(1.,.97,.78),speck*.78);
  } else if (abs(kind-2.)<.1) {
    vec2 iris=q.xy-vec2(.01,.017);
    base=mix(base,vec3(.245,.194,.273),step(0.,q.z)*dotMask(iris,.456));
    shine=dotMask(iris-vec2(-.135,.19),.123)*step(0.,q.z);
  } else if (abs(kind-3.)<.1) {
    float a=atan(q.x,q.z)*1.114;
    vec2 grid=vec2(fract(a)-.5,q.y-.48);
    float spots=dotMask(grid,.165)+dotMask(vec2((fract(a+.5)-.5)*.51,(q.y-.829)*1.8),.112);
    base=mix(base,vec3(1.,.966,.779),clamp(spots+smoothstep(.96,.97,q.y),0.,1.));
    base=mix(base,vec3(1.,.85,.728),1.-smoothstep(-.18,-.11,q.y));
  } else if (abs(kind-4.)<.1) {
    float bands=sin(q.x*4.+sin(q.z*6.))+sin(q.y*8.-q.x*3.)+cos(q.z*6.);
    base=mix(base,vec3(.62,.974,.78),smoothstep(.27,.34,bands));
    base=mix(base,vec3(.92,.98,1.),smoothstep(.81,.87,abs(q.y)));
    #ifdef TUNER
      if(uStation==2.){
        base=mix(vec3(.4,.886,.735),vec3(1.,.945,.794),step(.31,q.y));
        base=mix(base,vec3(1.,.647,.182),smoothstep(.70,.77,q.y));
      }else if(uStation==3.){
        base=mix(vec3(1.,.755,.212),vec3(.944,.371,.21),smoothstep(.765,.865,bands*.42));
      }else if(uStation==4.){
        base=mix(vec3(.75,.655,.96),vec3(.49,.39,.732),smoothstep(.56,.73,.45*bands));
      }else if(uStation==5.){
        base=mix(vec3(.338,.876,.735),vec3(1.,.5,.648),smoothstep(-.1,.1,sin(q.y*11.)));
      }
    #endif
  } else if (abs(kind-5.)<.1) {
    float a=atan(q.x,q.y);
    base=mix(base,vec3(1.,1.,.91),dotMask(q.xy,.43+.115*cos(5.*a))*step(0.,q.z));
  } else if (abs(kind-7.)<.1) {
    base=mix(base,vec3(.87,.99,1.),.62*pow(1.-abs(dot(N,V)),1.6));
    shine=.85*dotMask(q.xy-vec2(-.39,.51),.19)*step(0.,q.z);
  } else if (abs(kind-8.)<.1) {
    shine=.93*dotMask(q.xy-vec2(-.22,.31),.21)*step(0.,q.z);
  } else if(abs(kind-12.)<.1){
    base=mix(base,vec3(1.,.98,.88),1.-smoothstep(-.04,-.01,q.y));
    // Paint the face on the curved surface instead of adding five spheres.
    float face=step(0.,q.z);
    vec2 eye=(vec2(abs(q.x),q.y)-vec2(.362,.166))*vec2(1.,.79);
    base=mix(base,vec3(.23,.20,.27),dotMask(eye,.129)*face);
    base=mix(base,vec3(1.,.51,.56),dotMask(vec2(abs(q.x)-.55,(q.y+.074)*1.6),.136)*face);
    shine=.92*dotMask(q.xy-vec2(-.34,.57),.142)*face;
  } else if(abs(kind-13.)<.1){
    base=mix(base,vec3(.21,.62,.65),.74*smoothstep(.86,.95,cos(vDetail.y*25.13)));
  } else if(abs(kind-10.)<.1){
    base=mix(base,vec3(.39,.17,.236),dotMask(q.xy,.624));
    base=mix(base,vec3(.989,.51,.49),dotMask((q.xy-vec2(0.,-.512))*vec2(.82,1.6),.42)*dotMask(q.xy,.624));
  } else if (abs(kind-9.)<.1) {
    base=mix(vec3(.86,.47,.23),base,1.-smoothstep(.74,.82,length(q.xy)));
  }


  #ifdef FISH
    if(abs(kind-17.)<.1){
      float r=length(q.xz),stripe=sin(atan(q.z,q.x)-r*16.);
      base=mix(base,vec3(1.,.452,.557),smoothstep(.20,.42,stripe)*(1.-smoothstep(.626,.74,r)));
    }else if(abs(kind-18.)<.1){
      // Three distinct banded fish: an aged brass patina, fried sesame
      // sprinkles, and the creamy white rings of the orbital goldfish.
      if(base.g>base.r){
        float scale=cos(17.*q.z+2.7*cos(12.*q.y));
        base=mix(base,vec3(.97,.721,.411),.71*step(.872,scale)*step(q.z,.51));
      }else if(base.r>.93){
        float band=abs(q.z-.085*sin(q.y*4.));
        base=mix(base,vec3(1.,.955,.813),.941*(1.-smoothstep(.149,.192,abs(band-.39))));
      }else{
        float spot=sin(q.x*9.+q.y*2.)+sin(q.z*9.-q.x*3.)+cos(q.y*14.);
        base=mix(base,vec3(.709,.268,.181),.65*smoothstep(.647,.982,spot));
      }
      base=mix(base,vec3(1.,.906,.66),.9*(1.-smoothstep(-.4,-.347,q.y-.24*q.z)));
    }else if(abs(kind-19.)<.1){
      vec3 cell=floor(q*4.);
      base=mix(base,vec3(.36,.44,.735),.56*step(.32,sin(cell.x*3.+cell.z*5.+cell.y)));
      base=mix(base,vec3(1.,.964,.751),step(cell.y,-2.5));
    }else if(abs(kind-14.)<.1){
      vec2 uv=vec2(atan(q.x,q.z)*.457+.5,(vDetail.y+.19)*2.635+.5);
      if(max(abs(uv.x-.5),abs(uv.y-.5))<.5)base=texture2D(uLabels,vec2(uv.x,.507+.486*uv.y)).rgb;
    }else if(abs(kind-16.)<.1 && vDetail.z>.05){
      vec2 uv=vec2(vDetail.x*.846+.5,(vDetail.y-.212)*2.394+.5);
      if(max(abs(uv.x-.5),abs(uv.y-.5))<.5)base=texture2D(uLabels,vec2(uv.x,.007+.486*uv.y)).rgb;
    }
  #endif
  #ifdef SUN_FACE
    if(abs(kind-15.)<.1) {
      vec3 ink=vec3(.236,.161,.218);
      float heat=min(uGasp,1.),open=max(uGasp-1.,0.);
      base=mix(base,vec3(1.,.51,.25),heat*(.74-.25*q.y));
      if(q.z>.0){
        vec2 face=vec2(abs(q.x),q.y);
        vec2 e=face-vec2(.362,.122+.043*heat);
        vec2 brow=face-vec2(.366,.428-.115*heat);
        float white=dotMask(e*vec2(1.,.93),.201+.044*open);
        float iris=dotMask((e-vec2(-.024,.012+.036*heat))*vec2(1.,.94),.108-.033*heat);
        float eyebrow=dotMask(vec2(brow.x,(brow.y+.54*brow.x-.22*brow.x*brow.x)*4.),.166);
        float cheek=dotMask((face-vec2(.568,-.112))*vec2(.86,1.42),.156+.12*heat);
        base=mix(base,vec3(1.,.327,.34),cheek*(.716+.284*heat));
        base=mix(base,vec3(1.,.989,.91),white);
        base=mix(base,ink,max(iris,eyebrow));
        vec2 mouth=vec2(q.x,(q.y+.214+.097*open)*(.714+.78*(1.-open)));
        float o=dotMask(mouth,.079+.073*heat+.105*open);
        base=mix(base,ink,o);
        base=mix(base,vec3(.987,.415,.445),o*dotMask(mouth+vec2(.07,.252),.164));
        shine=dotMask(e-vec2(-.061,.071+.042*heat),.034)+dotMask(q.xy-vec2(-.131,.663),.089);
      }
    }
  #endif
  #ifdef SEASCAPE
    if(abs(kind-16.)<.1){
      float a=atan(q.x,q.z),w=sin(9.*a+q.y*2.);
      float marble=w+cos(q.y*13.+.7*w)+.6*sin(14.*a-q.y*4.);
      base=mix(base,vec3(.982,.597,.316),.64*smoothstep(.86,1.38,marble));
      base=mix(base,vec3(.584,.228,.15),.62*smoothstep(.819,.917,cos(14.*q.x+5.*q.z)));
    }else if(abs(kind-17.)<.1){
      float r=length(q.xz),stripe=sin(atan(q.z,q.x)-r*16.);
      base=mix(base,vec3(1.,.452,.557),smoothstep(.20,.42,stripe)*(1.-smoothstep(.566,.64,r)));
    }else if(abs(kind-18.)<.1){
      float holes=sin(q.x*8.+q.y*3.)+cos(q.z*7.-q.x*3.);
      base=mix(base,vec3(.92,.51,.164),.77*smoothstep(1.41,1.53,holes));
    }else if(abs(kind-19.)<.1){
      base=mix(base,vec3(1.,.816,.214),smoothstep(.08,.98,q.y));
      shine=.88*dotMask(q.xz-vec2(-.32,.19),.143)+.84*dotMask(q.xz-vec2(-.522,-.052),.077);
    }
  #endif
  float grain=texture2D(uPaper,gl_FragCoord.xy/256.).r-.5;
  float wrapped=clamp((dot(N,uLightDir)+.45)/1.45+grain*.027,0.,1.);
  float band=smoothstep(.36,.48,wrapped*vTint.a);
  vec3 shadow=base*vec3(.67,.69,.79)+vec3(.069,.052,.054);
  vec3 col=mix(shadow,base,.12+.71*band+.17*wrapped);
  col+=.048*smoothstep(.72,1.,wrapped)+.009*grain;
  vec3 H=normalize(uLightDir+V);
  col+=uSoftGloss*smoothstep(.90,.96,pow(max(dot(N,H),0.),18.));
  float fresnel=1.-max(dot(N,V),0.);
  col=mix(col,base*.55+vec3(.11,.14,.15),smoothstep(.76,.90,fresnel)*.48);
  col=mix(col,vec3(1.,1.,.99),shine);
  if(abs(kind-11.)<.1){
    float r=length(vDetail.xz);
    if(vDetail.y>.496){
      col=mix(vec3(1.,.96,.859),vec3(.81,.698,.618),.64*exp(-r*r*5.));
      col+=.056*smoothstep(.81,.92,r);
    }
  }
  #ifdef SUBMERGED
    float depth=max(0.,uFloor-vWorld.y);
    float veil=smoothstep(.08,1.92,depth);
    col=mix(col,uVeil,veil*.74);
    col+=vec3(.085,.15,.13)*caustic(vWorld.xz+vWorld.y*.3,uTime)*(.55+.45*N.y);
  #endif
  #ifdef FISH
    if(uReach>0.)col=mix(col,vec3(.69,1.,.94),uReach*.84*smoothstep(.34,.86,fresnel));
    if(uFossil>.0) col+=vec3(.11,.35,.29)*(.71+.29*sin(uTime*6.))*uFossil;
  #endif
  #ifdef BOT_SCREEN
    if(abs(kind-14.)<.1) {
      vec2 uv=vec2(mod(uFace,4.),3.-floor(uFace/4.));
      col=texture2D(uFaceAtlas,(uv+.5+vDetail.xy*.985)*.25).rgb;
    }else if(abs(kind-19.)<.1){
      col=texture2D(uFaceAtlas,(vec2(1.)+vDetail.xy*.99)*vec2(.1875,.25)).rgb;
    }
  #endif
  #ifdef DESK_FOCUS
    col*=1.-.55*uFocusDim;
  #elif defined(ROOM_FOCUS)
    col*=1.-.45*uFocusDim;
  #endif
  float alpha=1.;
  ${outputColor}
}`

export function ToyFlatCelShader(underwater=false, fish=false, rounded=fish) {
  const defines: Record<string,number> = {}
  if (underwater) defines.SUBMERGED=1
  if (fish) defines.FISH=1
  if (rounded) defines.ROUND_TOY=1
  return new ShaderMaterial({
    name:'ToyFlatCelShader', vertexShader, fragmentShader, defines,
    uniforms:{
      uTime:clockTime, uLabels:{value:labels}, uFossil:{value:0}, uReach:{value:0}, uShiny:{value:0}, uFloor:floorLevel, uPaper:{value:paper},
      uVeil:{value:new Vector3(.111,.53,.645)},uSoftGloss:{value:fish?.18:0}, uWigglePhase:{value:0}, uSquash:{value:0},
      uLightDir:{value:new Vector3(-.44,.82,.39).normalize()},
    },
  })
}
