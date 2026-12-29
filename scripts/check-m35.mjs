// Cross-check the browser suites against one built game and the rendered
// files on disk. Rerunning a partial suite must not mask stale evidence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'

const folder='docs/captures/m35'
const hash=data=>createHash('sha256').update(data).digest('hex')
const contract=hash(file('src/types/contracts.ts'))
const offlineSHA256=hash(file('dist/星塘开洞.html'))
assert.equal(contract,'eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f')
const evidence={}
function read(key){
  const data=file(join(folder,key+'.json'))
  const record=JSON.parse(data)
  if(key!=='feel')assert.equal(record.offlineSHA256,offlineSHA256,key+' belongs to a different build')
  evidence[key]=hash(data)
  return record
}
const {measurements,limits}=read('assets')
assert.deepEqual(limits,{mr:46,vr:48,triangles:55000})
const count=k=>measurements[k].count
for(const [k,v] of Object.entries(measurements))assert(v.count>0 && v.count<=v.limit,k)
const budgets=[]
for(let i=1;i<=5;i++){
  const mr='P'+i+' MR stereo ',vr='P'+i+' VR fallback stereo '
  const guard={pond:i,mrDC:count(mr+'calls'),mrTRI:count(mr+'triangles'),vrDC:count(vr+'calls'),vrTRI:count(vr+'triangles')}
  assert(guard.mrDC<=limits.mr && guard.vrDC<=limits.vr && Math.max(guard.mrTRI,guard.vrTRI)<=limits.triangles)
  budgets.push(guard)
}
const m=read('metrics'),s=read('synthetic-stereo'),v=read('voyage'),e=read('endurance')
// Compact, display-only notes next to the source images. These are
// observations from the renderer, never extra elements in the player's HUD.
function describeFrame(g){
  if(!g)return ''
  if(g.phase==='charging_cast' || g.phase==='bobber_flying'){
    const pull=g.drawBack>.005?' · 后拉 '+Math.round(g.drawBack*100)+' 厘米':''
    const target=g.shot.orb>=0?'水球':g.shot.rim?g.shot.bumped?'池沿回弹':'将碰池沿':'水面'
    return '力度 '+Math.round(g.charge*100)+'%'+pull+' · '+target
  }
  if(g.phase==='reeling_fight'){
    const label=g.payingOut?'倒轮':g.reelLocked?'握住':g.crank?'靠近':''
    const size=g.reelScale>1.01?'摇把 '+g.reelScale.toFixed(2)+'×':''
    return [label,size,'张力 '+g.tension.toFixed(2),'反馈 '+g.ratchets+' 次'].filter(Boolean).join(' · ')
  }
  if(g.rightGlove || g.xrMarketOpen){
    const hand=g.pointingHand==='left'?'左手指向':g.pointingHand==='right'?'右手指向':''
    return [hand,g.rightGlove?'右手换手套':'',g.xrMarketOpen?'面板展开':''].filter(Boolean).join(' · ')
  }
  return ''
}
const screenshots={},gallery={}
for(const suite of [m,s,v,e])for(const [name,entry] of Object.entries(suite.results)){
  const r=entry.report??entry
  assert(r.webgl2&&r.stencil&&r.withinBudget && r.drawCalls>0&&r.triangles>0,name)
  assert.equal(r.activeStencilPonds,name.startsWith('showcase_')?0:1,name)
  const vr=r.mode==='vr_living_room_fallback'
  assert(r.peakCalls<=(vr?limits.vr:limits.mr) && r.peakTriangles<=limits.triangles,name)
  const png=file(join(folder,name+'.png'))
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a',name)
  assert.equal(png.toString('ascii',png.length-8,png.length-4),'IEND',name)
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
  if(suite===s){
    assert.deepEqual([width,height],[2*s.eyePixels,s.eyePixels])
    assert(entry.different>0&&entry.filled.every(n=>n>0),name)
    assert(entry.clear.every(n=>vr?n===0:n>0),name)
  }else if(name.startsWith('mobile_'))assert.deepEqual([width,height],[390,844])
  else if(name.startsWith('desktop_'))assert.deepEqual([width,height],[1600,960])
  assert(/^[a-z0-9_]+$/.test(name)&&!screenshots[name],name)
  screenshots[name]={width,height,sha256:hash(png)}
  gallery[name]=[width,height,r.drawCalls,r.triangles,r.fps,r.game?.station??null,describeFrame(r.game)]
}
assert(m.loopbackHttps&&m.offlinePreview&&m.offlineFishing&&m.offlineRequests===0)
const stations=read('stations').screens
assert.deepEqual(stations.map(x=>x.stage),[1,2,3,4,5])
for(const p of stations)assert.equal(m.results[p.name].game.gimmick.worldId,p.world)
for(const name of ['market','food','lures','pass','gear','dex','entry','silhouettes','oddities']){
  for(const prefix of ['desktop_','mobile_','synthetic_cards_'])assert(screenshots[prefix+name],prefix+name)
}
const sim=key=>m.results['sim_'+key].game
assert(!sim('sling_preview').shot.rim&&sim('sling_rim_aim').shot.rim&&sim('sling_bounce').shot.bumped)
assert.equal(sim('cast').phase,'bobber_flying')
assert(sim('p4_pop').shot.orb===0&&sim('p4_pop').shot.end[1]>0)
assert(sim('reel_near').reelScale>1.27&&sim('reel_locked').reelLocked&&sim('reel_ratchet').ratchets>0)
assert(sim('line_danger').tension>=.78 && sim('line_danger').visual==='danger')
assert(sim('reel_unwind').reelState==='release'&&sim('reel_unwind').payingOut)
assert(sim('reel_unwind').tension<.055 && sim('reel_unwind').visual==='relaxed')
const xr=key=>s.results['synthetic_'+key].report.game
assert(xr('feel_sling').drawBack>.1&&xr('feel_whip').phase==='bobber_flying')
assert(xr('feel_locked').reelState==='locked'&&xr('feel_locked').ratchets===0)
assert.equal(xr('feel_ratchet').ratchets,4)
assert.equal(xr('feel_unwind').reelState,'release')
for(const action of ['right_reader','right_bot','right_poke']){
  const g=xr('cards_'+action)
  assert(g.rightGlove&&g.pointingHand==='right',action)
}
assert(!xr('cards_rod_return').rightGlove)
const meter=read('audio')
assert(meter.buses===1 && meter.overall<1 && meter.matchedReversal>0 && meter.quietBeforeUnwind<1e-6)
for(const [name,n] of Object.entries(meter.peaks))assert(name==='mutedCastAndSplash'?n<.000001:n>.001,name)
const saves=read('migration').runs
assert.deepEqual(saves.map(r=>r.name),['M2','prototype','M2.5','M3'])
for(const r of saves){
  assert(r.oldFieldsPreserved&&r.errors.length===0)
  if(r.name==='M2.5'||r.name==='M3')assert.equal(r.secondCharge,0,r.name+' paid stamp')
}
assert.equal(saves.at(-1).beforeSHA256,hash(file('docs/milestones/M3/星塘开洞.html')))
const {run}=v,{summary}=e
assert.deepEqual(run.stages.at(-1).parts,[1,2,3,4,5])
assert.equal(run.landed,run.sold)
assert.equal(run.earned-run.spent,run.coins)
assert(summary.manual&&summary.caught===summary.sold&&summary.tankPeak===8&&summary.chums===4)
assert(summary.manualRatchets>0&&summary.manualTurns>0&&summary.manualSeconds>0)
assert(summary.missed&&summary.snapped&&summary.drag&&summary.upgrades===6&&summary.baits===6)
const {tests,warnings}=read('feel')
assert.equal(new Set(tests.map(t=>t.fish)).size,25)
assert.equal(tests.length,800)
assert.equal(new Set(tests.map(t=>[t.fish,t.mode,t.tier,t.hz,t.chum].join('/'))).size,800)
for(const trial of tests){
  const {group,turns,seconds,cycle,pull,rest}=trial
  assert(group==='common'?turns>=6 && turns<=8:group==='rare+' && turns>=8 && turns<=12,trial.fish)
  assert(seconds>=6 && seconds<=12 && cycle>=3.5 && cycle<=5,trial.fish)
  assert(pull>=1.5 && pull<=2 && rest>=2 && rest<=3,trial.fish)
}
assert.equal(warnings.length,25)
assert.equal(new Set(warnings.map(w=>w.pond+'/'+w.hz)).size,25)
for(const w of warnings)assert(w.seconds>=1.8 && w.seconds<=2.5,w.pond)
const frames=read('frames')
assert(Number.isFinite(frames.firstAudioMs)&&frames.records['24 pond changes'].frames>0)
const result={contract,offlineSHA256,budgets,individualReports:evidence,
  counts:{capture:Object.keys(m.results).length,stereo:Object.keys(s.results).length,play:Object.keys(e.results).length,
    voyage:Object.keys(v.results).length,total:Object.keys(screenshots).length},screenshots}
write(join(folder,'manifest.json'),JSON.stringify(result,null,2)+'\n')
// A classic script keeps the gallery usable over file:// without fetch.
write(join(folder,'gallery.js'),'window.pondShots='+JSON.stringify(gallery,null,0)+'\n')
console.log('PASS',offlineSHA256,result.counts)
