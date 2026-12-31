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
        this.renderBoop(ctx)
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
    this.chirp(940+speedNormalized*470,355,.056,.091,0,true,.002)
    this.chirp(557,276,.044,.035,.01,false,.003)
  }
  /** A short drag of the clutch and a damped water slap. No ambient loop:
   * stopping the pull also stops scheduling the sound. */
  playPull(strength:number){
    this.spray(.15+.07*strength,.142)
    this.chirp(173+52*strength,82,.095,.082,0,true,.004)
    this.chirp(311,145,.071,.047,.034,false,.003)
  }
  playUnwind(){
    this.chirp(514,262,.093,.055,0,false,.009)
    this.spray(.055,.107)
  }
  playCharge(power:number){
    const p=249+418*power
    this.chirp(p,p*1.065,.16,.026,0,false,.039)
  }
  playRim(){
    this.chirp(686,414,.16,.064)
    this.chirp(503,710,.18,.042,.077)
    this.pulseHaptic('right',.16,33)
  }
  playFishPopOut(rarity:FishRarity){
    this.spray(.36,.34)
    this.chirp(125,548,.18,.14)
    const p=rarity==='legendary'?577:426
    this.chirp(p,p*1.012,.35,.098,.094,true,.029)
    this.chirp(p*1.25,p*1.26,.31,.069,.123,true,.032)
    this.chirp(p*1.51,p*1.52,.37,.061,.16,true,.04)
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
  private syllables?:AudioBuffer
  private backwards?:AudioBuffer
  private nextBackwards=false
  private readonly speak=()=>{
    const ctx=this.ctx,clip=this.nextBackwards?this.backwards:this.syllables
    if(!ctx||!this.enabled||!this.output||!clip)return
    const voice=ctx.createBufferSource()
    voice.buffer=clip
    voice.connect(this.output)
    voice.start()
  }
  /** Render the bot's own five nonsensical chirps once on audio unlock.
   * The tape plays those exact samples in reverse (including the envelope). */
  private renderBoop(ctx:AudioContext){
    const sr=ctx.sampleRate,n=Math.ceil(sr*.524)
    const forward=this.syllables=ctx.createBuffer(1,n,sr)
    const backward=this.backwards=ctx.createBuffer(1,n,sr)
    const a=forward.getChannelData(0),b=backward.getChannelData(0)
    for(let i=0;i<5;i++){
      const hz=302+191*Math.random(),start=Math.floor(i*.097*sr)
      for(let j=0;j<sr*.124;j++){
        const t=j/sr,u=t/.124,ph=6.283185*hz*t*(1+(i%2?-.23:.395)*u)
        const envelope=Math.sin(Math.PI*Math.min(1,u*2.9)*.5)*(1-u)**2
        a[start+j]=a[start+j]!+envelope*(.102*Math.sin(ph)+.047*Math.sin(1.93*ph))
      }
    }
    for(let i=0;i<n;i++) b[n-1-i]=a[i]!
  }
  playBoopBotGibberish(reversed:boolean) {
    if(!this.enabled)return
    this.nextBackwards=reversed
    queueMicrotask(this.speak)
  }
  playGasp(){
    this.spray(.19,.62)
    for(let i=0;i<3;i++) this.chirp(211+i*68,529+i*96,.31,.11,.25*i,true,.094)
    this.pulseHaptic('left',.17,103)
  }
  playScream(){
    this.chirp(261,648,.29,.116,0,true,.039)
    this.chirp(621,875,.434,.099,.206,true,.128)
    this.chirp(886,338,.623,.096,.502,true,.088)
    this.chirp(1385,602,.662,.047,.55,false,.109)
    this.pulseHaptic('right',.32,143)
  }
  playDeflect(){
    this.spray(.24,.173)
    this.chirp(206,915,.191,.11)
    this.chirp(356,1148,.175,.094,.084,true)
    this.pulseHaptic('left',.32,63)
  }
  playRewind(){
    this.chirp(1022,103,.467,.091,0,true,.105)
    this.chirp(1362,521,.418,.058,.071)
    this.playBoopBotGibberish(true)
    this.pulseHaptic('left',.21,116)
  }
  playChicken(){
    for(let i=0;i<3;i++) this.chirp(971-56*i,468+i*66,.236,.102,i*.127,true,.015)
    this.pulseHaptic('left',.21,86)
  }
  playMiss(){
    this.chirp(606,302,.219,.087,0,true)
    this.chirp(373,136,.277,.072,.126,true)
    this.pulseHaptic('right',.21,64)
  }
  playLineStrain(){
    this.chirp(683,1630,.105,.065,0,true,.012)
    this.chirp(1410,1094,.19,.052,.082,true,.018)
    this.chirp(1177,1567,.078,.038,.16,true,.014)
  }
  playSprinkle(){
    this.spray(.24,.45)
    for(let i=0;i<6;i++) this.chirp(320+87*i,600+137*i,.135,.081,.066*i)
    this.pulseHaptic('left',.18,65)
  }
  playStamp(){
    this.spray(.42,.27)
    this.chirp(231,66,.19,.19,0,true,.003)
    this.chirp(482,656,.27,.11,.08)
    this.chirp(982,1202,.29,.089,.15)
    this.chirp(1690,2113,.4,.06,.22)
    this.pulseHaptic('left',.42,88)
  }
  playCoin(){
    this.chirp(1048,1135,.131,.071)
    this.chirp(1502,1580,.23,.069,.076)
  }
}
