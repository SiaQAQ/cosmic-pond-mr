import type { FishRarity, IToyComedyAudioHaptics } from '../types/contracts'

/** One persistent oscillator per voice; cues only schedule parameter changes.
 * Nothing is started or resumed before a direct user gesture. */
class Voice {
  private osc:OscillatorNode
  private amp:GainNode
  constructor(ctx:AudioContext,out:AudioNode,type:OscillatorType){
    this.osc=ctx.createOscillator()
    this.amp=ctx.createGain()
    this.amp.gain.value=0
    this.osc.type=type
    this.osc.connect(this.amp).connect(out)
    this.osc.start()
  }
  play(t:number,start:number,end:number,duration:number,level:number,attack=.011) {
    const f=this.osc.frequency,g=this.amp.gain
    f.cancelScheduledValues(t)
    f.setValueAtTime(start,t)
    f.exponentialRampToValueAtTime(end,t+duration*.79)
    g.cancelScheduledValues(t)
    g.setValueAtTime(.00001,t)
    g.exponentialRampToValueAtTime(level,t+Math.min(duration*.75,attack))
    g.exponentialRampToValueAtTime(.00001,t+duration)
    g.setValueAtTime(0,t+duration+.001)
  }
}
function ignoreHapticFailure(){ /* A controller may disconnect mid-pulse. */ }

export class ToyComedyAudioSynth implements IToyComedyAudioHaptics {
  private ctx?:AudioContext
  private output?:GainNode
  private hiss?:GainNode
  private sine:Voice[]=[]
  private reed:Voice[]=[]
  private s=0
  private r=0
  private active=false
  left?:XRInputSource
  right?:XRInputSource
  get enabled(){return this.active}
  set enabled(value:boolean){
    this.active=value
    if(this.output && this.ctx) this.output.gain.setTargetAtTime(value?.58:0,this.ctx.currentTime,.009)
  }
  unlockFromUserGesture() {
    if(typeof AudioContext==='undefined') return
    try {
      if(!this.ctx){
        const ctx=this.ctx=new AudioContext()
        this.output=ctx.createGain()
        this.output.gain.value=.58
        this.output.connect(ctx.destination)
        for(let i=0;i<10;i++) this.sine.push(new Voice(ctx,this.output,'sine'))
        for(let i=0;i<8;i++) this.reed.push(new Voice(ctx,this.output,'triangle'))
        const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.45),ctx.sampleRate)
        const samples=noise.getChannelData(0)
        for(let i=0;i<samples.length;i++) samples[i]=(Math.random()-.5)*.8
        const src=ctx.createBufferSource(), lowpass=ctx.createBiquadFilter()
        src.buffer=noise
        src.loop=true
        lowpass.type='bandpass'
        lowpass.frequency.value=1260
        lowpass.Q.value=.8
        this.hiss=ctx.createGain()
        this.hiss.gain.value=0
        src.connect(lowpass).connect(this.hiss).connect(this.output)
        src.start()
      }
      this.enabled=true
      void this.ctx.resume().catch(()=>{this.enabled=false})
    }catch{this.enabled=false}
  }
  private chirp(start:number,end:number,duration:number,level:number,delay=0,reed=false,attack=.011){
    if(!this.ctx || !this.enabled) return
    const voice=reed?this.reed[this.r++%this.reed.length]!:this.sine[this.s++%this.sine.length]!
    voice.play(this.ctx.currentTime+delay,start,end,duration,level,attack)
  }
  private spray(level:number,duration:number) {
    if(!this.hiss || !this.ctx || !this.enabled) return
    const t=this.ctx.currentTime, g=this.hiss.gain
    g.cancelScheduledValues(t)
    g.setValueAtTime(0,t)
    g.linearRampToValueAtTime(level,t+.015)
    g.exponentialRampToValueAtTime(.00001,t+duration)
    g.setValueAtTime(0,t+duration+.002)
  }
  pulseHaptic(hand:'left'|'right',intensity:number,durationMs:number) {
    const actuator=(hand==='left'?this.left:this.right)?.gamepad?.hapticActuators?.[0]
    if(!actuator?.pulse) return
    try {
      void actuator.pulse(Math.min(1,Math.max(0,intensity)),durationMs).catch(ignoreHapticFailure)
    } catch { /* Optional hardware. */ }
  }
  playPortalBubbleOpen(){
    this.spray(.2,.48)
    for(let i=0;i<3;i++) this.chirp(278+84*i,685+135*i,.18,.094,i*.087)
    this.pulseHaptic('left',.08,65)
  }
  playCastWhistle(){
    this.chirp(414,1410,.37,.075,0,false,.095)
    this.chirp(1390,645,.25,.057,.27,false,.025)
  }
  playSplash(){
    this.spray(.38,.28)
    this.chirp(442,123,.235,.134)
    this.chirp(344,872,.144,.069,.096)
    this.pulseHaptic('right',.18,30)
  }
  playBiteAlert(){
    this.chirp(823,863,.22,.102)
    this.chirp(1162,1230,.29,.098,.127)
    this.pulseHaptic('right',.48,62)
  }
  playHook(){
    this.chirp(210,1306,.148,.118,0,true)
    this.chirp(973,502,.173,.07,.092)
    this.pulseHaptic('right',.7,75)
  }
  playReelClick(speedNormalized:number){
    this.chirp(910+speedNormalized*460,337,.043,.053,0,true,.002)
  }
  playFishPopOut(rarity:FishRarity){
    this.spray(.36,.34)
    this.chirp(125,548,.18,.14)
    const p=rarity==='legendary'?577:426
    this.chirp(p,p*1.012,.35,.098,.094,true,.029)
    this.chirp(p*1.25,p*1.26,.31,.069,.123,true,.032)
    this.chirp(p*1.51,p*1.52,.37,.061,.16,true,.04)
    this.pulseHaptic('right',.42,88)
  }
  playBounce(){
    this.chirp(243,113,.12,.08)
    this.chirp(358,479,.091,.04,.05)
  }
  playSqueak(){
    this.chirp(497,945,.112,.129,0,true,.018)
    this.chirp(913,455,.15,.087,.07,true)
    this.pulseHaptic('left',.21,39)
  }
  playBoopBotGibberish(reversed:boolean) {
    for(let i=0;i<5;i++){
      const n=284+Math.random()*245
      this.chirp(n,n*(i%2?.63:1.75),.114,.061,i*.078,true,reversed?.073:.014)
      this.chirp(n*1.93,n*1.84,.106,.028,i*.078,false,reversed?.067:.017)
    }
  }
  playMiss(){
    this.chirp(606,302,.219,.087,0,true)
    this.chirp(373,136,.277,.072,.126,true)
    this.pulseHaptic('right',.21,64)
  }
  playCoin(){
    this.chirp(1048,1135,.131,.071)
    this.chirp(1502,1580,.23,.069,.076)
  }
}
