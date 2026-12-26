import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToyComedyAudioSynth } from '../src/audio/ToyComedyAudioSynth'

afterEach(()=>vi.unstubAllGlobals())

function instrument(){
  const resume=vi.fn(async()=>{}), start=vi.fn(), calls:number[][]=[]
  const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(){},
    setValueAtTime:(...args:number[])=>calls.push(args),linearRampToValueAtTime:(...args:number[])=>calls.push(args),
    exponentialRampToValueAtTime:(...args:number[])=>calls.push(args)})
  const node=()=>({connect:(dest:unknown)=>dest,start,frequency:param(),gain:param(),Q:param()})
  let made=0
  class Context {
    sampleRate=48000
    currentTime=1
    constructor(){made++}
    createGain=node
    createOscillator=node
    createBufferSource=node
    createBiquadFilter=node
    createBuffer=()=>({getChannelData:()=>new Float32Array(128)})
    resume=resume
  }
  vi.stubGlobal('AudioContext',Context)
  return {count:()=>made,start,resume,calls}
}
describe('Web Audio + optional haptics',()=>{
  it('creates voices only after a gesture and reuses them for every cue, even after mute',()=>{
    const mock=instrument(),sound=new ToyComedyAudioSynth()
    const play=()=>{
      sound.playPortalBubbleOpen()
      sound.playCastWhistle()
      sound.playSplash()
      sound.playBiteAlert()
      sound.playHook()
      sound.playReelClick(.38)
      sound.playFishPopOut('legendary')
      sound.playBoopBotGibberish(false)
      sound.playSqueak()
      sound.playBounce()
      sound.playMiss()
      sound.playCoin()
    }
    play()
    expect(mock.count()).toBe(0)
    expect(mock.calls).toHaveLength(0)
    sound.unlockFromUserGesture()
    expect(sound.enabled).toBe(true)
    expect(mock.start).toHaveBeenCalledTimes(19)
    play()
    const events=mock.calls.length
    expect(events).toBeGreaterThan(100)
    expect(mock.calls.flat().every(Number.isFinite)).toBe(true)
    sound.enabled=false
    play()
    expect(mock.calls).toHaveLength(events)
    sound.unlockFromUserGesture()
    play()
    expect(mock.count()).toBe(1)
    expect(mock.start).toHaveBeenCalledTimes(19)
    expect(mock.resume).toHaveBeenCalledTimes(2)
    expect(mock.calls).toHaveLength(events*2)
  })
  it('routes weaker and stronger vibration independently of audio permission',async()=>{
    const sound=new ToyComedyAudioSynth()
    const l=vi.fn(async()=>true),r=vi.fn(async()=>true)
    const source=(pulse:()=>Promise<boolean>)=>({gamepad:{hapticActuators:[{pulse}]}} as unknown as XRInputSource)
    sound.left=source(l)
    sound.right=source(r)
    sound.playPortalBubbleOpen()
    sound.playSplash()
    sound.playBiteAlert()
    sound.playHook()
    expect(l).toHaveBeenCalledWith(.08,65)
    expect(r).toHaveBeenCalledWith(.18,30)
    expect(r).toHaveBeenCalledWith(.48,62)
    expect(r).toHaveBeenCalledWith(.7,75)
    sound.pulseHaptic('left',2,45)
    expect(l).toHaveBeenCalledWith(1,45)
    sound.left=source(async()=>{throw Error('Disconnected')})
    sound.playSqueak()
    await Promise.resolve()
    sound.right=undefined
    expect(()=>sound.playHook()).not.toThrow()
  })
})
