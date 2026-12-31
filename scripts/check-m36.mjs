// Cross-check the browser suites against one built game and the rendered
// files on disk. Rerunning a partial suite must not mask stale evidence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync as file,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'

const folder='docs/captures/m36'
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
function describeFrame(g,pond){
  if(!g)return ''
  if(pond && g.shot?.style==='swing' && !g.shot.rim && (g.phase==='bobber_flying'||g.phase==='waiting_bite')){
    // Measure both axes on the same pond so the release and the actual
    // splash can be compared without guessing distance from perspective.
    const point=g.phase==='waiting_bite'?g.bobber:g.shot.end
    const x=Math.round(100*(point[0]-pond.center[0]))
    const z=Math.round(100*(point[2]-pond.center[2]))
    const horizontal=x===0?'居中':(x<0?'左':'右')+Math.abs(x)+' cm'
    const depth=Math.abs(z)<2?'前后差不到 2 cm':(z<0?'远':'近')+Math.abs(z)+' cm'
    return '挥速 '+g.shot.speed.toFixed(2)+' m/s · '+(g.phase==='waiting_bite'?'入水':'预计落点')+'相对塘心 '+horizontal+' · '+depth
  }
  if(g.phase==='charging_cast' || g.phase==='bobber_flying'){
    const pull=g.drawBack>.005?' · 后拉 '+Math.round(g.drawBack*100)+' 厘米':''
    const target=g.shot.orb>=0?'水球':g.shot.rim?g.shot.bumped?'池沿回弹':'将碰池沿':'水面'
    const input=g.shot.style==='swing'?'挥速 '+g.shot.speed.toFixed(2)+' m/s':'稳瞄'+pull
    const force=g.phase==='charging_cast'?g.charge:g.castPower
    return input+' · 力度 '+Math.round(force*100)+'% · '+target
  }
  if(g.phase==='reeling_fight'){
    const label=g.payingOut?'倒轮':g.reelLocked?'握住':g.crank?'靠近':''
    const size=g.reelScale>1.01?'摇把 '+g.reelScale.toFixed(2)+'×':''
    return [g.struggling?'冲刺':'喘气',label,size,'张力 '+g.tension.toFixed(2),'棘轮 '+g.ratchets+' 次'].filter(Boolean).join(' · ')
  }
  if(g.body==='leaping')return '自动破水 · '+Math.round(g.bodyTime*1000)+' ms'
  if(g.body==='dangling'){
    return '悬线 '+(100*distance(g.tip,g.hookPoint)).toFixed(1)+' cm'+(g.nearFish?' · 左手已靠近':'')
  }
  if(g.xrMarketOpen && g.market.clearance>0){
    return (g.pointingHand==='right'?'右手':g.pointingHand==='left'?'左手':'面板')+' · 净空至少 '+(g.market.clearance*100).toFixed(1)+' cm'
  }
  if(g.rightGlove || g.xrMarketOpen){
    const hand=g.pointingHand==='left'?'左手指向':g.pointingHand==='right'?'右手指向':''
    return [hand,g.rightGlove?'右手换手套':'',g.xrMarketOpen?'面板展开':''].filter(Boolean).join(' · ')
  }
  return g.focusDim>0?'聚焦 '+Math.round(g.focusDim*100)+'%':''
}
function distance(a,b){return Math.hypot(...a.map((v,i)=>v-b[i]))}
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
  gallery[name]=[width,height,r.drawCalls,r.triangles,r.fps,r.game?.station??null,describeFrame(r.game,r.pond)]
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
const tankGlove=xr('cards_tank_glove')
assert(tankGlove.rightGlove && (tankGlove.hover===4 || tankGlove.hover>=6))
assert(!xr('cards_direct_cast').rightGlove && xr('cards_direct_cast').phase==='charging_cast')
for(const key of ['projection_desk','projection_rest','projection_unhook','cards_right_bot','cards_right_reader','cards_market','cards_dex','cards_rod_return']){
  assert(!xr(key).tunerVisible && xr(key).tunerMix<.01,key+' tuner should be stowed')
}
for(const [pull,rest] of [[sim('fight_pull'),sim('fight_rest')],[xr('projection_struggle'),xr('projection_rest')]]){
  assert(pull.struggling && pull.spray>0 && pull.tension<.48 && pull.flex[1]>.10)
  assert(!rest.struggling && rest.spray===0 && rest.flex[1]<.04)
}
assert.equal(sim('auto_leap').body,'leaping')
assert.equal(xr('projection_breakwater').body,'leaping')
const haptics=s.results.synthetic_projection_pop.actions
const main=haptics.findIndex(([h,f,t])=>h==='right'&&f===.96&&t===120)
assert(main>=0 && haptics.slice(main+1).some(([h,f,t])=>h==='right'&&f===.56&&t===86))
for(const g of [sim('fish_catch'),...['pop','swing','handoff','unhook'].map(key=>xr('projection_'+key))]){
  assert.equal(g.body,'dangling')
  assert(g.focusDim===0 && !g.curtain)
  assert(Math.abs(distance(g.tip,g.hookPoint)-.28)<1e-5 && distance(g.hookPoint,g.lineEnd)<1e-5)
}
assert(distance(xr('projection_pop').tip,xr('projection_swing').tip)>.30)
assert(xr('projection_pop').position[0]-xr('projection_handoff').position[0]>.215)
assert(xr('projection_unhook').nearFish && xr('projection_unhook').hookGlow>0)
assert.equal(xr('projection_held').body,'held')
assert.equal(xr('projection_tank').deskCount,1)
assert.deepEqual(xr('feel_sling').shot.end,xr('feel_steady').shot.end)
assert.equal(xr('feel_sling').charge,xr('feel_steady').charge)
const throws=[]
for(const [key,speed] of [['left',1.50],['center',1.50],['right',1.50],['light',.72],['strong',2.38]]){
  const g=xr('throws_'+key),w=xr('throws_'+key+'_water')
  assert(g.phase==='bobber_flying' && g.shot.style==='swing' && !g.shot.rim)
  assert(Math.abs(g.shot.speed-speed)<.035,key)
  assert(w.phase==='waiting_bite' && Math.hypot(w.bobber[0]-g.shot.end[0],w.bobber[2]-g.shot.end[2])<.001)
  throws.push(g.shot.end)
}
assert(throws[0][0]<-.245&&Math.abs(throws[1][0])<.09&&throws[2][0]>.245)
assert(throws[3][2]>throws[1][2]+.35 && throws[4][2]<throws[1][2]-.35)
for(const tab of ['market','dex'])for(const view of ['front','side']){
  const name=tab+'_'+view
  const desktop=m.results['desktop_space_'+name]
  const panel=desktop.game.market
  assert(panel.position[1]-panel.scale/2-desktop.deskHeight>=.08,name)
  for(const screen of [panel,xr('cards_'+name).market]){
    assert.equal(screen.tab,tab)
    assert(screen.scale>=.56 && screen.scale<=.60 && screen.clearance>=.08,name)
  }
}
const a=m.results.desktop_space_focus_before,b=m.results.desktop_space_focus_after
assert.equal(a.game.focusDim,0)
assert(b.game.focusDim===1 && !b.game.curtain)
assert.deepEqual(a.pose,b.pose)
assert.equal(b.maskProbes.length,12)
for(const probe of b.maskProbes){
  assert(probe.floor && probe.top && probe.clear && probe.maxInteriorAlpha===0)
  assert(probe.maxAlpha===115 && probe.feather>150 && probe.plateau>200)
  assert(probe.calls===1 && probe.triangles===2)
}
const luminance={}
for(const [key,expected] of [['tank',.45],['reader',.45],['floor',.55],['pond',1]]){
  const ratio=b.luminance[key].mean/a.luminance[key].mean
  assert(Math.abs(ratio-expected)<(key==='pond'?.12:.066),key)
  luminance[key]=ratio
}
const alpha=s.results.synthetic_projection_focus_after
assert(xr('projection_focus_before').focusDim===0 && !xr('projection_focus_before').curtain)
assert(xr('projection_focus_after').focusDim===1 && xr('projection_focus_after').curtain)
assert.deepEqual(alpha.views,s.results.synthetic_projection_focus_before.views)
assert(alpha.dimmed.every(n=>n>900)&&alpha.feather.every(n=>n>8000))
assert(alpha.outsideAlpha.every(a=>Math.abs(a-.45)<.01))
for(const prefix of ['tour','fallback']){
  const p4=xr(prefix+'_moon_focus')
  assert(p4.focusDim===1 && p4.gimmick.orbs[1].visible && p4.gimmick.orbIndex===0)
  assert.equal(p4.curtain,prefix==='tour')
}

const meter=read('audio')
assert(meter.buses===1 && meter.overall<1 && meter.matchedReversal>0 && meter.quietBeforeUnwind<1e-6)
assert(meter.peaks.pull_drag_slap>.001 && meter.peaks.silentRest<1e-6)
for(const [name,n] of Object.entries(meter.peaks))assert(['mutedCastAndSplash','silentRest'].includes(name)?n<.000001:n>.001,name)
function checkStartup(key){
  const cold=read(key)
  assert.equal(cold.runs.length,3)
  for(const trial of cold.runs){
    assert.equal(trial.constructors.length,1)
    assert.equal(trial.clicks.length,5)
    assert(trial.hz>0 && trial.clicks.every(t=>Number.isFinite(t) && t>=0))
    assert(Math.abs(trial.clicks[0]-trial.constructors[0]-trial.extraFirstClickMs)<.05)
  }
}
checkStartup('audio-startup')
// The initial investigation is retained alongside the repeatable command.
if(existsSync(join(folder,'audio-initial.json')))checkStartup('audio-initial')
const saves=read('migration').runs
assert.deepEqual(saves.map(r=>r.name),['M2','prototype','M2.5','M3','M3.5'])
for(const r of saves){
  assert(r.oldFieldsPreserved&&r.errors.length===0)
  assert.equal(r.book.schema,1)
  if(['M2.5','M3','M3.5'].includes(r.name)){
    assert.equal(r.secondCharge,0,r.name+' paid stamp')
    assert.equal(r.beforeSHA256,hash(file('docs/milestones/'+r.name+'/星塘开洞.html')))
    assert(r.unchangedBeforeInput)
  }
  if(['M3','M3.5'].includes(r.name))assert(r.oldVoyageChecked)
  if(r.name==='M3.5')assert(r.oldBookChecked)
}
const {run}=v,{summary}=e
assert.deepEqual(run.stages.at(-1).parts,[1,2,3,4,5])
assert.equal(run.landed,run.sold)
assert.equal(run.earned-run.spent,run.coins)
assert(summary.manual&&summary.caught===summary.sold&&summary.tankPeak===8&&summary.chums===4)
assert(summary.manualRatchets>0&&summary.manualTurns>0&&summary.manualSeconds>0)
assert(summary.missed&&summary.snapped&&summary.drag&&summary.upgrades===6&&summary.baits===6)
const {tests,warnings,tactile}=read('feel')
const {casts,physics,placement}=tactile
assert.equal(casts.shots,4500)
assert(casts.missed===0 && casts.wrong===0 && casts.nonmonotone===0 && casts.worstAzimuth<5 && casts.drift===0)
assert(physics.cycles===350 && physics.frames>200000 && physics.maxError<1e-6 && physics.minHeight>-1e-6 && physics.maxSettle<.01)
assert(placement.shots===5000 && placement.minEye>=.48 && placement.minTank>=.06 && placement.minBottom>=.08)
assert(Object.values(placement.layouts).every(n=>n>0))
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
assert(Number.isFinite(frames.firstAudioMs))
for(const series of ['P1 steady draw','P1 release through landing','24 pond changes']){
  const trace=frames.records[series]
  assert(trace.frames>0 && trace.ms>5000 && trace.fps>0 && trace.p95Ms>0,series)
  assert(trace.peakCalls<=limits.vr && trace.peakTriangles<=limits.triangles,series)
}
const {recordings}=read('recordings')
const movies={}
for(const [id,title] of [['xr','xr-preview'],['desktop','preview']]){
  const film=recordings[id]
  assert.equal(film.offlineSHA256,offlineSHA256)
  assert.equal(film.fileName,title+'.mp4')
  assert.equal(film.cover,title+'.jpg')
  assert.equal(film.width,1280)
  assert.equal(film.height,768)
  const data=file(join(folder,film.fileName))
  assert.equal(hash(data),film.sha256)
  assert.equal(data.length,film.bytes)
  assert.equal(data.toString('ascii',4,8),'ftyp')
  assert(data.includes('avc1')&&data.includes('mp4a'))
  assert(film.sampleRate>0 && film.frames>0 && film.seconds>0)
  assert.equal(hash(file(join(folder,film.cover))),film.coverSHA256)
  assert(film.chapters.length>=5)
  let last=-1
  for(const [name,time] of film.chapters){
    assert(name && time>=0 && time>last && time<film.seconds)
    last=time
  }
  movies[id]={file:film.fileName,chapters:film.chapters}
}
write(join(folder,'movies.js'),'window.pondMovies='+JSON.stringify(movies)+'\n')
const result={contract,offlineSHA256,budgets,throws,luminance,individualReports:evidence,
  counts:{capture:Object.keys(m.results).length,stereo:Object.keys(s.results).length,play:Object.keys(e.results).length,
    voyage:Object.keys(v.results).length,total:Object.keys(screenshots).length},screenshots}
write(join(folder,'manifest.json'),JSON.stringify(result,null,2)+'\n')
// A classic script keeps the gallery usable over file:// without fetch.
write(join(folder,'gallery.js'),'window.pondShots='+JSON.stringify(gallery,null,0)+'\n')
console.log('PASS',offlineSHA256,result.counts)
