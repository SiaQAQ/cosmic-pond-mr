# 《星塘开洞》M2 标准交付验收单

**Gate 1 工程门禁通过，Gate 2 WebGL2 实拍与自检通过。待项目方审图、Quest 3S 真机验收。** 依本轮确认停在 M2，尚未开始 M3。

[直接试玩](../dist/星塘开洞.html)　[键鼠操作](../README.md)　[真机步骤和记录栏](QUEST_3S_M2.md)　[桌面测量](captures/metrics.json)　[连续试玩](captures/endurance.json)　[合成双眼测量](captures/synthetic-stereo.json)

![蘑菇头八爪啵在客厅跃出星湖](captures/sim_fish_catch.png)

## 1. 契约核验

[冻结契约](../src/types/contracts.ts) 的 SHA-256 经独立计算和自动化测试，与 [M0 清单](M0_FREEZE_MANIFEST.md) 一致。

```text
eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f
```

[阶段一的离线版与操作说明](milestones/M1/README.md) 和 [M0 + M1 验收单](M0_M1_ACCEPTANCE.md) 已单独保留。本轮以该版为基础，不代签先前的真机验收。

## 2. Gate 1 工程门禁

| 命令 | 结果 | 本轮核对 |
| --- | --- | --- |
| `npm run typecheck` | PASS | TypeScript 严格检查，0 错误 |
| `npm run test` | PASS | 11 个测试文件，87 / 87。覆盖契约、双平面识别、两手输入、摇轮、张力、越界裁切、投放、存档、音频触发及 Zero-GC AST 检查 |
| `npm run build` | PASS | 生产构建与独立 HTML 均生成，网页可独立缓存 Three.js |
| `npm run audit:assets` | PASS | 两种入口合计 1,295,768 字节，约 1,265.4 KiB，低于 12 MiB。最大纹理 512 × 512 |

### 双眼预算

| 统计口径 | 绘制调用 / 50 | 三角面 / 55,000 |
| --- | ---: | ---: |
| MR 静态上界 | 44 | 48,808 |
| 含客厅的 VR 回退静态上界 | 48 | 52,692 |

上界按左右眼各绘制一次相加，保守纳入隐藏和被剔除的物件。包括一个地板切口、8 个满容量鱼位、额外一条高面数渔获、双手、两种浮标、鱼线、全长轨迹、全部特效槽及两块空间文字面板。水族台无需另一个 Stencil。单次场景渲染，不使用物理引擎、实时阴影和全屏后处理。

| 单件 | 面数 | 上限 |
| --- | ---: | ---: |
| 左 / 右手套 | 828 / 764 | 各 850 |
| 调频仪与星球 | 796 | 800 |
| 钓竿、收起与在用浮标、12 节点鱼线合计 | 940 | 950 |
| 蘑菇星湖，含裁切、光环和游鱼 | 13,542 | 16,000 |
| 六鱼及一件陈列奇物 | 382–548 | 各 550 |
| 水族箱和三按钮转盘 | 1,316 | 1,800 |
| 啵啵机 | 570 | 700 |

渲染检查遍历 `src/` 的动画入口、逐帧更新与可解析的项目内调用。鱼线、轨迹、鱼群矩阵和漫画特效复用固定缓冲。入缸、结算、存档等离散事件单独处理。静态分析无法替代头显上的内存及帧耗时剖析。

## 3. Gate 2 WebGL2 实拍和性能读数

Chrome 159.0.8154.113，桌面分辨率 1600 × 960，另测 390 × 844。全部使用构建产物和真实浏览器输入。页面的只读 `pondReport()` 与左上角 HUD 取自同一渲染器。下表为截图前的采样帧，HUD 约每 0.55 秒刷新一次，动态水花、气泡及星星会造成少量差值。桌面帧率单列，不据此判断 Quest 帧率。

| 完整实拍图 | 绘制调用 | 三角面 | 桌面 FPS |
| --- | ---: | ---: | ---: |
| [画圈过程](captures/sim_drawing.png) | 14 | 18,934 | 60 |
| [地板全景](captures/sim_floor_pond.png) | 12 | 18,704 | 60 |
| [俯视水底](captures/sim_underwater.png) | 10 | 15,484 | 60 |
| [旋转侧视](captures/sim_side.png) | 10 | 15,484 | 60 |
| [腰高画圈放置水族台](captures/sim_desk_preview.png) | 15 | 18,996 | 60 |
| [抛竿](captures/sim_cast.png) | 14 | 18,812 | 55 |
| [落水与涟漪](captures/sim_splash.png) | 15 | 18,840 | 60 |
| [BOOP! 咬钩](captures/sim_bite.png) | 15 | 18,814 | 60 |
| [YOINK! 扬竿](captures/sim_hook.png) | 16 | 19,372 | 60 |
| [收线与张力](captures/sim_reeling.png) | 15 | 19,352 | 60 |
| [怪鱼跃出客厅](captures/sim_fish_catch.png) | 14 | 19,276 | 60 |
| [落地扑腾](captures/sim_bounce.png) | 14 | 19,258 | 60 |
| [左手抓鱼与吐槽](captures/sim_fish_close.png) | 14 | 19,246 | 60 |
| [水族箱与啵啵机](captures/sim_aquarium.png) | 15 | 17,912 | 60 |
| [改装台与诱饵](captures/sim_workshop.png) | 15 | 17,912 | 60 |
| [啵啵机结算](captures/sim_settle.png) | 15 | 17,374 | 60 |
| [陈列室全景](captures/showcase_assets.png) | 20 | 9,268 | 60 |
| [歪皇冠长脚呆王鱼](captures/showcase_king.png) | 2 | 908 | 60 |
| [粉色烤面包机](captures/showcase_toaster.png) | 2 | 932 | 60 |

窄屏补充实拍涵盖 [首页](captures/sim_mobile.png)、[改装台](captures/sim_mobile_workshop.png)、[手持赏玩](captures/sim_mobile_inspect.png) 与 [入缸](captures/sim_mobile_tank.png)。页面控件未横向越界。另在临时浏览器中损坏主存档，验证能恢复上一份有效记录。两份存档都不可读时可重新游玩。重置存档需再次确认。

![水族箱中的蘑菇头八爪啵与啵啵机](captures/sim_aquarium.png)

## 4. 互动验收

**常规实拍**　`npm run capture` 通过。按键蓄力、点击水面、滚轮收线、稳竿和马达都走玩家输入路径。实拍期间验证了钩上鱼受洞口裁切、跃出后解除裁切、落地弹跳、抓起旋转、入缸取出、刷新恢复和交鱼结算。独立单文件在 Chrome 通过 `file://` 打开后也完成一整轮钓鱼、刷新、取回同一条鱼、结算与陈列室往返，网络请求数为 0。本地 HTTPS 回环握手通过。另在临时 Chrome 中仅信任项目开发证书，直接访问 Vite HTTPS 根地址，验证了快速抓起、入缸、刷新取回同一条鱼、结算与陈列室加载。

**破水瞬间的操作**　解决了抓鱼按钮刚出现时按 G 偶尔漏接的问题。若按键发生在鱼体通过洞口前的几帧，只记住首个抓取、入缸或结算动作。通过洞口再执行，避免提早解除裁切。手柄提前松开或断开连接会取消未完成的抓取。新增 6 项测试覆盖这些情况。

**浏览器音效**　`npm run test:audio` 通过。[48 kHz 峰值记录](captures/audio.json) 来自独立 HTML 里实际运行的 Web Audio 音频图。在用户操作前没有输出连接，点击后仅使用一条主输出。开塘、抛竿、入水、咬钩、扬竿、马达、破水、弹跳、抓鱼和结算时均测得信号，总采样峰值 0.1013（满幅为 1）。静音再抛竿和落水均测得 0，再次打开后恢复。只检测浏览器内部信号，未读取麦克风和系统声音。

**连续试玩**　`npm run test:play` 通过。独立临时浏览器从空存档开始，仅用正常输入赚取星币。最终构建共钓获并结算 17 条，含露珠小跑鱼 2 条、薄荷月饼鲽 3 条、蘑菇头八爪啵 3 条、彗星泡泡鳅 4 条、歪皇冠长脚呆王鱼 5 条。共赚 619 星币，花费 579，刷新后余额 40。两件装备均达到 T4，6 种饵全部可重复切换。每轮随机渔获、耗时和余额会有变化。

| 连续试玩证据 | 绘制调用 | 三角面 | 桌面 FPS |
| --- | ---: | ---: | ---: |
| [过度手摇断线](captures/sim_snap.png) | 13 | 18,720 | 60 |
| [八条活鱼与啵啵机](captures/sim_tank_full.png) | 16 | 21,252 | 60 |
| [八条独立鱼的重量记录](captures/sim_residents.png) | 15 | 21,246 | 60 |
| [满缸与第九条鱼](captures/sim_ninth_fish.png) | 17 | 21,794 | 60 |
| [四阶外观与声纳](captures/sim_upgraded.png) | 12 | 18,704 | 55 |
| [双轨满级与诱饵解锁](captures/sim_upgrades_full.png) | 12 | 18,704 | 60 |

验证了漏钩后重试、静音持续、纯手摇上鱼、直接拖入鱼缸、连续八条鱼入缸、刷新后逐个取回。满缸时第九条仍在手边，仍可交给啵啵机，重复按结算键只入账一次。本轮模拟器峰值 19 次绘制、24,528 个三角面。

**合成双眼测试**　`npm run test:stereo` 通过。在桌面 Chromium 中以 768 × 768 像素每眼、64 毫米模拟眼距，注入运行时会话、手柄和头部姿态。应用使用 Three.js 的 XR 渲染流程与真实 WebGL2 帧缓冲。读取双眼像素，检查透明通道、左右眼差异、Stencil、VR 回退及退出会话统计。下列画面是模拟合成测试，透明区由查看器显示，未拍摄真实房间。

| 测试路径 | 双眼绘制 | 双眼三角面 |
| --- | ---: | ---: |
| [投影层 MR 开塘](captures/synthetic_projection_pond.png) | 26 | 33,732 |
| [基础图层 MR 开塘](captures/synthetic_base_pond.png) | 26 | 33,732 |
| [侧边水族台](captures/synthetic_projection_desk.png) | 34 | 37,508 |
| [扬竿与收线](captures/synthetic_projection_fight.png) | 34 | 38,580 |
| [破水](captures/synthetic_projection_pop.png) | 34 | 38,472 |
| [握持](captures/synthetic_projection_held.png) | 34 | 38,372 |
| [送入鱼缸](captures/synthetic_projection_tank.png) | 38 | 38,640 |
| [不透明 VR 客厅回退](captures/synthetic_vr_pond.png) | 30 | 37,616 |

**审图自检**　地板、俯视和侧视画面中可辨识池壁、多个深度的鱼群与蘑菇岛。鱼跃出后不受地板圆形边界限制，落地可继续抓玩。左右手均为齐腕薄荷奶油手套。啵啵机和三枚旋钮可见，鱼缸玻璃能看透。未见遮住池底的旋涡平面、粗硬黑边或裸露手臂。

## 5. 本轮实现与文件变更

| 目录 | 本轮文件与用途 |
| --- | --- |
| `src/gameplay/` | 新增 `FishingLoopEngine.ts`、`FishingSession.ts`、`CatchBody.ts`、`Angling.ts`、`WorkshopManager.ts`。共用状态机、轻甩吸附、弹性鱼线、两种收线、抓玩、投放与交易 |
| `src/core/` | 新增 `SaveStorage.ts`、`XRFishingInput.ts`。修改 `WebXRSessionManager.ts`、`PerfBudgetHUD.ts`，桥接两手输入和退出会话统计 |
| `src/audio/` | `ToyComedyAudioSynth.ts` 替代 `OpeningSound.ts`。在用户主动操作后解锁 Web Audio，复用音源，按左右手分发震动 |
| `src/assets/` | 新增 `FishingRig.ts`、`DeskAquarium.ts`、`BoopBot.ts`、`ToyBatch.ts`。修改 `DeskPreview.ts`、`Handheld.ts`、`ProceduralToyFishBuilder.ts`、`ShroomlightReef.ts` |
| `src/shaders/` | 新增 `CanvasArt.ts`、`ComicBubblePopFX.ts`。修改 `ToyFlatCelShader.ts`、`PondShaders.ts`，加入表情、漫画气泡、装备颜色与声纳 |
| `src/interface/` | 新增 `DesktopFishingUI.ts`、`SpatialUI.ts`、`WorkshopIcons.ts`、`fishing.css`。桌面按钮、空间信息、改装台与诱饵插图 |
| 输入与入口 | 修改 `src/spatial/Drawing.ts`、`src/spatial/DrawGuide.ts`、`src/sim/DesktopMRSimulator.ts`、`src/main.ts`、`src/style.css` 和 `index.html` |
| 构建和实拍 | 修改 `package.json`、`vite.config.ts`、`scripts/offline.mjs`、`scripts/audit-assets.mjs`、`scripts/capture.mjs`。新增 `scripts/fishing-evidence.mjs`、`scripts/endurance.mjs`、`scripts/stereo-evidence.mjs`、`scripts/audio-evidence.mjs` |
| `tests/` | 新增 `fishing.test.ts`、`workshop.test.ts`、`catches.test.ts`、`audio.test.ts`、`xr-fishing.test.ts`，保留原门禁 |
| 文档和交付物 | 更新 [项目说明](../README.md) 与历史验收链接，增加本验收单、[真机清单](QUEST_3S_M2.md)、M1 归档、截图、JSON 和 `dist/` 产物 |

## 6. 取舍、已知边界及 Gate 3

- **阶段范围**　蘑菇星湖的五种本地鱼可钓。保留 M1 陈列室的跨塘样品。M3 的换塘、特殊机制、词缀、金冠及主线零件尚未启用。本轮没有发布公网版本。
- **手感选择**　轻甩以 0.5 m/s 为参考，轻微动作也能投中。浮标下沉后可上抬右手或用右扳机扬竿。握住左扳机绕轮轴转动即可手摇，按 A 或下推右摇杆则使用自动减速的舒适马达。右侧握键可稳竿，B 收空钩。
- **空间交互**　未扫描也能在虚拟腰高画圈。左侧握键可让唯一一条在外的渔获直接到手，无需弯腰。可以实际投掷，也提供快捷入缸与握鱼结算。离手路径采用运动学和目标吸附，不做真实房间碰撞。鱼体中心越过当地地板下方 5 厘米时解除裁切。
- **数值选择**　初始塘半径上限 1.10 米，调频仪二阶后为 1.35 米。四档费用、物种权重和等待时间是本轮试玩参数。诱饵采用一次解锁、重复使用，六种在首塘均有效。M3 专属效果待后续阶段。
- **存档**　沿用 V1 根字段，在 `m2` 下保存鱼的实例、待处理鱼和解锁诱饵。同一浏览器同一来源自动保存，备份仅保留前一次有效写入。禁用或写入失败时保留本页内存进度。桌面文件、电脑 HTTPS 和 Quest 浏览器之间没有云同步。
- **待真机核验**　尚未连接 Quest 3S。彩色透视、真实手柄震动、声音听感、视差舒适度、手势容错和 72 / 90 FPS 稳定性待实测。Windows 启动脚本未在 Windows 上运行。开发证书的信任取决于设备环境。

按 [Quest 3S 记录栏](QUEST_3S_M2.md) 完成佩戴测试。退出沉浸会话可查看平均 FPS、峰值绘制次数、峰值面数、长帧次数和最长间隔。**M3 继续等待用户真机验收。**
