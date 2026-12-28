# 《星塘开洞》M2.5 标准交付验收单

**M2.5 已由项目方确认通过验收。下文保留当时的交付记录，最新进展见 [M3 验收单](M3_ACCEPTANCE.md)。**

[M2.5 桌面单文件](milestones/M2.5/星塘开洞.html)　[27 秒带声演示](captures/m25/preview.mp4)　[操作说明](../README.md)　[Quest 3S 实测清单](QUEST_3S_M2_5.md)　[本轮施工单](06_m25_interaction_overhaul_order.md)

![提竿后薄荷月饼鲽仍挂在短线上](captures/m25/sim_fish_catch.png)

## 1. 交互与关卡

| 环节 | 本版实现 | 验证画面 |
| --- | --- | --- |
| 控线 | 底部张力条和收线进度条均已移除。12 节点鱼线与竿尖一起变化。张力低于 0.55 时浅青微垂，无张力文字。达到 0.55 时拉直变黄并微颤，达到 0.80 时闪红、增强抖动、发出预警声并请求右手脉冲震动。 | [黄线](captures/m25/sim_line_taut.png) · [红线](captures/m25/sim_line_danger.png) |
| 提竿 | 收满时保持咬钩。右手上提或向身前收的速度达到 0.35 m/s 即触发，持续电动收线 0.35 秒也能提起。桌面自动扬竿，也可在收线末段按 F 或上划。约 0.45 秒甩到眼前，出塘时解除洞口裁切。 | [悬鱼](captures/m25/sim_fish_catch.png) · [合成双眼](captures/m25/synthetic_projection_pop.png) |
| 摘鱼 | 目标位在头显水平向前 54.5 厘米、眼下 20 厘米、偏左 6.6 厘米，随竿尖轻晃。左手距鱼身 24 厘米内亮环，握 Grip 摘下。可转腕赏玩，远处握紧不会隔空取鱼。 | [摘鱼提示](captures/m25/synthetic_projection_unhook.png) · [捧在手中](captures/m25/sim_fish_close.png) |
| 安置 | 缸口有虚线环与文字，松手入缸。缸外、电脑旁或缸满时进鱼篓。鱼缸最多 8 条，鱼篓无游戏内条数限制。已登记的鱼在刷新或丢失追踪后可重新取回。 | [缸口](captures/m25/synthetic_projection_release.png) · [满缸与鱼篓](captures/m25/sim_basket_and_tank.png) |
| 售卖与悬赏 | 左手射线点电脑或近触屏幕开店。桌面点电脑或按 K。可单卖、锁定收藏、二次确认批量售出。当前订单的剩余名额按 1.8 倍计价，批量出售时优先给同种高价值渔获。交齐得 1 星尘并刷新下一单，2 星尘可换一份香香粉。 | [卖鱼页](captures/m25/sim_workshop.png) · [确认](captures/m25/sim_confirm_sale.png) · [回执](captures/m25/sim_order_receipt.png) |
| 鱼食与装备 | 四种窝料分别售价 25、35、50、70 星币，主打加速咬钩、减缓张力、大鱼与稀有权重、闪光鱼与奇物。每份生效 3 次实际抛竿，保存剩余次数。另有 6 种可重复使用的挂钩诱饵和两条 T1–T4 装备路线。 | [鱼食](captures/m25/sim_shop_food.png) · [诱饵](captures/m25/sim_all_lures.png) · [满级](captures/m25/sim_upgrades_full.png) |

**呆王鱼挑战**　P2 条件是蘑菇星湖累计至少 4 种本塘鱼、其中包含歪皇冠长脚呆王鱼，并支付 120 星币。已售渔获仍计入鱼种，奇物不计入。累计钓到 10 条本塘鱼仍缺第 4 种时，未发现鱼种优先来访。凑够 4 种还缺呆王鱼时，[紫蘑菇旁出现星形金圈](captures/m25/sim_king_clue.png)。投进圈中即可引来呆王鱼，玩家仍须扬竿收线。已触发线索后，装备闪亮迷你鸭饵或累计钓上 3 条非目标渔获，下一竿也可引来它。

**本轮边界**　P1 默认开放。P2 盖章后获得拉面星徽章、星湖卖鱼加成 10% 和预览航线。新档仍在蘑菇星湖垂钓。P3–P6 展示目标、价格和玩法预告，暂不能购买。旧原型已经拥有的星塘访问权保留。新增实景和换塘机制留给 M3。

![P2 已签发与六站路线](captures/m25/sim_pass_stamp.png)

## 2. 冻结契约与 Gate 1 工程门禁

[原契约](../src/types/contracts.ts) 与 [M0 冻结清单](M0_FREEZE_MANIFEST.md) 的 SHA-256 一致。商店相关扩展放在 [contracts-shop.ts](../src/types/contracts-shop.ts)。

```text
eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f
```

| 命令 | 结果 | 本次读数 |
| --- | --- | --- |
| `npm run typecheck` | 通过 | TypeScript 严格检查，0 错误 |
| `npm run test` | 通过 | 13 个文件，154 / 154，含契约哈希与逐帧 Zero-GC AST 检查 |
| `npm run build` | 通过 | 静态入口和单文件均生成，离线 HTML 为 724,305 字节 |
| `npm run audit:assets` | 通过 | `dist/` 两种入口合计 1,448,484 字节，约 1,414.5 KiB，低于 12 MiB。最大纹理 512 × 512 |

本次开工前的中间版本有 119 项测试通过。本版根据已变更的操作规则，更新了涉及远处抓取、向电脑投鱼即卖、旧通行证直购和商店开关的测试，另外增加张力、甩竿、双手距离、投放、追踪丢失、交易和存档等覆盖。冻结契约和渲染审计规则未改。

| 双眼预算 | 绘制调用 / 50 | 三角面 / 55,000 |
| --- | ---: | ---: |
| MR 静态上界 | 46 | 50,256 |
| 含客厅的 VR 回退静态上界 | 50 | 54,140 |
| 合成双眼运行期间记录到的峰值 | 38 | 38,556 |

静态上界按双眼计入隐藏物件、8 个满容量缸中鱼位、额外一条高面数渔获、双手、两种浮标、鱼线、轨迹、特效及面板。**VR 回退已用完 50 次绘制的预算**。商店仅用一块 512 × 512 动态画布面片，射线悬停更新着色器参数。鱼线、竿尖、悬鱼和撒窝粒子复用缓冲或已有向量。静态审计不等于头显运行时的内存剖析。

| 模型 | 三角面 | 上限 |
| --- | ---: | ---: |
| 左手套、右手套 | 828、764 | 各 850 |
| 调频仪 | 796 | 800 |
| 钓竿、浮标和工作鱼线合计 | 940 | 950 |
| 蘑菇星湖及游鱼 | 14,208 | 16,000 |
| 36 个鱼种和奇物逐个核验 | 236–548 | 各 550 |
| 水族台 | 1,316 | 1,800 |
| 啵啵机 | 570 | 700 |

## 3. Gate 2 桌面 WebGL2 实拍

`npm run capture` 通过。[桌面读数](captures/m25/metrics.json) 来自 Chrome 159.0.8154.113，桌面尺寸 1600 × 960。每行取截图前的实际渲染帧，左上角 HUD 的刷新周期会使画面读数与表中数字略有差异。桌面 FPS 不用于推断 Quest 帧率。两张张力实拍的读数分别为 0.648 和 0.893。测试通过滚轮事件控制速度，没有直接设定游戏的张力值。

| 游戏截图 | 绘制调用 | 三角面 | 桌面 FPS |
| --- | ---: | ---: | ---: |
| [蘑菇星湖全景](captures/m25/sim_floor_pond.png) | 12 | 18,704 | 60 |
| [俯视水底](captures/m25/sim_underwater.png) | 10 | 15,484 | 60 |
| [侧视剖面](captures/m25/sim_side.png) | 10 | 15,484 | 60 |
| [画圈开塘](captures/m25/sim_drawing.png) | 14 | 18,934 | 60 |
| [腰高画水族台](captures/m25/sim_desk_preview.png) | 15 | 18,996 | 60 |
| [蓄力抛竿](captures/m25/sim_cast.png) | 14 | 18,812 | 53 |
| [入水](captures/m25/sim_splash.png) | 15 | 18,840 | 60 |
| [咬钩](captures/m25/sim_bite.png) | 15 | 18,814 | 60 |
| [扬竿与松弛线](captures/m25/sim_hook.png) | 16 | 19,214 | 60 |
| [黄线与「线绷紧了」](captures/m25/sim_line_taut.png) | 16 | 19,196 | 60 |
| [红线与「快断了！松一松」](captures/m25/sim_line_danger.png) | 16 | 19,196 | 60 |
| [松手回落后继续收线](captures/m25/sim_reeling.png) | 15 | 19,194 | 60 |
| [悬鱼待摘](captures/m25/sim_fish_catch.png) | 17 | 19,200 | 60 |
| [左手捧鱼、旋转赏玩](captures/m25/sim_fish_close.png) | 16 | 19,378 | 60 |
| [放入鱼缸](captures/m25/sim_aquarium.png) | 15 | 17,754 | 60 |
| [点击小电脑打开卖鱼页](captures/m25/sim_workshop.png) | 16 | 17,758 | 56 |
| [锁定收藏](captures/m25/sim_lock.png) | 15 | 17,754 | 60 |
| [四种特殊鱼食](captures/m25/sim_shop_food.png) | 16 | 17,760 | 60 |
| [挂钩诱饵](captures/m25/sim_shop_lures.png) | 14 | 17,752 | 60 |
| [六站通行证](captures/m25/sim_shop_pass.png) | 15 | 17,758 | 60 |
| [装备改装](captures/m25/sim_gear.png) | 15 | 17,754 | 60 |
| [单条售出](captures/m25/sim_settle.png) | 14 | 17,372 | 60 |
| [紫蘑菇旁的金圈](captures/m25/sim_king_clue.png) | 12 | 18,704 | 53 |
| [玩具陈列全景](captures/m25/showcase_assets.png) | 20 | 9,268 | 60 |
| [呆王鱼造型](captures/m25/showcase_king.png) | 2 | 908 | 60 |
| [奇物烤面包机](captures/m25/showcase_toaster.png) | 2 | 932 | 60 |

另在 390 × 844 下实拍 [主界面](captures/m25/sim_mobile.png)、[商店](captures/m25/sim_mobile_workshop.png)、[鱼食](captures/m25/sim_mobile_food.png)、[通行证](captures/m25/sim_mobile_pass.png)、[装备](captures/m25/sim_mobile_gear.png)、[赏玩](captures/m25/sim_mobile_inspect.png)、[入缸](captures/m25/sim_mobile_tank.png)。同时检查 320 × 568 下四个分页的横向边界。金圈实拍使用单独的四鱼种 M2 迁移样例，验证瞄准实际水面标记能触发呆王鱼。

单文件由 Chrome 通过 `file://` 载入，完成抛竿、收线、摘鱼、入缸、刷新、取回、进篓与售卖，外部网络请求为 0。另用临时浏览器仅信任当前开发证书，访问 Vite 的 HTTPS 回环根地址，核对安全上下文、WebGL2、存档、交易和陈列室切换。未变更系统证书信任。

## 4. 连续试玩与存档

`npm run test:play` 通过。[连续试玩记录](captures/m25/endurance.json) 从空存档、0 星币开始，全程走正常游戏输入，未加钱或直接写入鱼种。覆盖漏过咬钩、快速手摇断线、纯手摇收线、直接拖鱼入缸、装满 8 条后刷新、收藏保护、批量返回与确认、通行证、全部窝料与装备。整轮记录到的峰值为 18 次绘制和 23,482 个三角面。

- 本轮钓获并售出 **26 条**，含露珠小跑鱼 6 条、薄荷月饼鲽 5 条、蘑菇头八爪啵 5 条、彗星泡泡鳅 1 条、歪皇冠长脚呆王鱼 7 条，另有外星马克杯和左脚条纹袜各 1 件。不同轮次的鱼种和收入会变化。
- 第 9 条是金圈引来的呆王鱼。缸满后入篓，未自动出售。批量收款卖出 8 条，包括缸中的 7 条，锁定的 1 条保留。单独解锁售出后有 241 星币，签发 P2 后余 121 星币。刷新确认未开启新塘。
- 完成 3 单悬赏，4 种鱼食各用满 3 竿，解锁 6 种挂钩诱饵，两件装备各升 3 次达到 T4。累计收入 **959 星币**，支出 879，刷新后余额 **80 星币**。重复换饵不扣费。

| 游戏截图 | 绘制调用 | 三角面 | 桌面 FPS |
| --- | ---: | ---: | ---: |
| [手摇过快断线](captures/m25/sim_snap.png) | 13 | 18,718 | 60 |
| [满缸 8 条](captures/m25/sim_tank_full.png) | 15 | 21,280 | 60 |
| [缸中收藏与分页](captures/m25/sim_residents.png) | 15 | 21,280 | 60 |
| [第 9 条鱼](captures/m25/sim_ninth_fish.png) | 17 | 23,428 | 60 |
| [鱼篓与鱼缸同屏](captures/m25/sim_basket_and_tank.png) | 16 | 21,300 | 60 |
| [批量确认与返回](captures/m25/sim_confirm_sale.png) | 16 | 21,286 | 60 |
| [成交与新悬赏](captures/m25/sim_order_receipt.png) | 16 | 17,950 | 60 |
| [达标待签发](captures/m25/sim_pass_eligible.png) | 15 | 17,404 | 58 |
| [购证盖章](captures/m25/sim_pass_stamp.png) | 15 | 17,460 | 60 |
| [撒入冒泡香香粉](captures/m25/sim_chum_bubble_chum.png) | 14 | 18,804 | 55 |
| [撒入镇静薄荷球](captures/m25/sim_chum_calm_mint_drops.png) | 14 | 18,800 | 60 |
| [撒入巨无霸膨化粮](captures/m25/sim_chum_giant_puff_treat.png) | 14 | 18,800 | 60 |
| [撒入彩虹闪光碎屑](captures/m25/sim_chum_rainbow_shiny_flakes.png) | 14 | 18,800 | 60 |
| [双轨升级后回到星湖](captures/m25/sim_upgraded.png) | 12 | 18,704 | 55 |
| [六种诱饵全部解锁](captures/m25/sim_all_lures.png) | 12 | 18,704 | 60 |
| [双轨升到 T4](captures/m25/sim_upgrades_full.png) | 12 | 18,704 | 60 |

![鱼篓 1 条、缸中 8 条，收藏不参与出售](captures/m25/sim_basket_and_tank.png)

### 旧版进度迁移

[迁移脚本](../scripts/migration-evidence.mjs) 在两个独立的临时浏览器环境中，分别用原版 M2（`2ad500f`）和开工前的中间版本正常钓鱼，先卖 1 条、入缸 1 条、手持 1 条。保持浏览器来源不变，换成 M2.5 页面后刷新。测试没有手动写入存档。详见 [两组逐条对照](captures/m25/migration.json)。

| 来源 | 旧余额与新版余额 | 原缸中鱼 | 原手持鱼恢复并收入鱼篓 |
| --- | ---: | --- | --- |
| M2 | 8 → 8 | 薄荷月饼鲽 0.34 kg | 露珠小跑鱼 0.20 kg |
| 中间版本 | 31 → 31 | 薄荷月饼鲽 0.33 kg | 露珠小跑鱼 0.35 kg |

两组均保留逐条实例 ID、重量、词缀、鱼种统计、最大纪录、星币、装备与已买诱饵。复查主存档损坏时的上一份有效备份、主备均不可读时的重新游玩、清档二次确认，均在临时浏览器内进行。玩家的个人存档未被读取或改写。

存档键仍是 `cosmic-pond-mr.v1`。首次加载补齐 `shop` 字段，下次产生保存动作时写入。P2 证章记录在 `shop.unlockedPasses`，和可加载场景 `unlockedPonds` 独立。存档按设备和浏览器来源隔离，不跨设备同步。存储被禁用或配额耗尽时只保留本次页面内进度。

## 5. 合成双眼与声音

`npm run test:stereo` 通过。[合成双眼记录](captures/m25/synthetic-stereo.json) 使用桌面浏览器生成的头部、双眼和手柄姿态，实际渲染每眼 768 × 768 像素。单独检查投影层、基础层、两眼视差与透明通道，VR 回退两眼为全不透明。模拟了握键远近、松手、商店射线、收藏、翻页签、批量确认与收款。合成截图中最高为 38 次绘制、38,516 个三角面，运行计数器另捕捉到 38,556 个三角面的瞬间峰值。

| 合成双眼帧 | 绘制调用 | 三角面 |
| --- | ---: | ---: |
| [MR 投影层开塘](captures/m25/synthetic_projection_pond.png) | 26 | 33,732 |
| [水族台](captures/m25/synthetic_projection_desk.png) | 34 | 37,508 |
| [收线](captures/m25/synthetic_projection_fight.png) | 32 | 38,428 |
| [破水提竿](captures/m25/synthetic_projection_pop.png) | 38 | 38,516 |
| [左手靠近与摘鱼提示](captures/m25/synthetic_projection_unhook.png) | 38 | 38,452 |
| [摘下赏玩](captures/m25/synthetic_projection_held.png) | 32 | 38,220 |
| [缸口松手提示](captures/m25/synthetic_projection_release.png) | 32 | 38,220 |
| [缸中游动](captures/m25/synthetic_projection_tank.png) | 38 | 38,468 |
| [空间商店与射线选中](captures/m25/synthetic_projection_market.png) | 34 | 38,380 |
| [空间鱼食页](captures/m25/synthetic_projection_food.png) | 34 | 38,388 |
| [空间通行证页](captures/m25/synthetic_projection_pass.png) | 36 | 38,404 |
| [空间装备页](captures/m25/synthetic_projection_gear.png) | 36 | 38,408 |
| [空间售卖确认](captures/m25/synthetic_projection_confirm.png) | 34 | 38,368 |
| [MR 基础层开塘](captures/m25/synthetic_base_pond.png) | 26 | 33,732 |
| [VR 客厅回退](captures/m25/synthetic_vr_pond.png) | 30 | 37,616 |

![合成双眼中的左手近距摘鱼提示](captures/m25/synthetic_projection_unhook.png)

`npm run test:audio` 通过。[音效记录](captures/m25/audio.json) 在离线 HTML 的 Web Audio 最终增益节点并联分析器，共 18 个测量点，单条主输出，采样率 48 kHz。交互前无主输出连接。预警、摘鱼、入缸、开店、售卖、盖章、撒窝均检测到信号，最高采样峰值 0.13755（满幅为 1），静音抛竿与入水为 0，再次打开后恢复。仅盖章和撒窝的独立音效用例预先设置购证资格和余额。

[带声桌面短片](captures/m25/preview.mp4) 约 27 秒，1280 × 768，H.264 与 AAC。为在一竿内展示关键动作，从已有 4 种本塘鱼和 150 星币的临时演示存档开始。录制时标出鼠标点击位置，声音直接取自游戏。已抽取 12 个时间点验证可解码，并比对导出音轨。短片用于看动作节奏，经济与解锁结论取自上面的空档连续试玩。

## 6. 本轮文件与边界

| 模块 | 新增或修改 |
| --- | --- |
| 契约与存档 | `src/types/contracts-shop.ts`、`src/core/SaveStorage.ts` |
| 玩法与经济 | `src/gameplay/` 内的 `Angling.ts`、`BoopMart.ts`、`CatchBody.ts`、`FishingLoopEngine.ts`、`FishingSession.ts`、`WorkshopManager.ts` |
| 输入与界面 | `index.html`、`src/main.ts`、`src/core/WebXRSessionManager.ts`、`src/core/XRFishingInput.ts`、`src/sim/DesktopMRSimulator.ts`、`src/interface/` 内的 `DesktopFishingUI.ts`、`SpatialMart.ts`、`SpatialUI.ts`、`WorkshopIcons.ts`、`fishing.css` |
| 资产、着色器与声音 | `src/assets/` 内的 `BoopBot.ts`、`DeskAquarium.ts`、`FishingRig.ts`、`Handheld.ts`、`ShroomlightReef.ts`、`ToyBatch.ts`，`src/shaders/` 内的 `ComicBubblePopFX.ts`、`PondShaders.ts`、`ToyFlatCelShader.ts`，以及 `src/audio/ToyComedyAudioSynth.ts` |
| 自动验收 | `tests/` 中的 `catches.test.ts`、`workshop.test.ts`、`xr-fishing.test.ts`、`m25-fishing.test.ts`、`m25-shop.test.ts`。`scripts/` 中的 `audit-assets.mjs`、`capture.mjs`、`fishing-evidence.mjs`、`endurance.mjs`、`stereo-evidence.mjs`、`audio-evidence.mjs`、`migration-evidence.mjs` |
| 说明与产物 | `README.md`、`docs/06_m25_interaction_overhaul_order.md`、本验收单、[头显操作清单](QUEST_3S_M2_5.md)、`docs/captures/m25/`、`dist/` |

**待真机核验**　头显透视、实体手柄震感、可选手部追踪、悬鱼和入缸的舒适距离、文字清晰度、持续 72 或 90 Hz 表现。开发服务器使用自签 HTTPS 证书，能否进入沉浸模式取决于设备信任环境。仅在当前 Mac 上验证，未实测 Windows 启动器。未发布到线上，未启动 M3。

本次离线 HTML 的 SHA-256 为 `43ba58fc37152e746aa8e87db12413a724a88faf4cdb2ba44d269ec48512e540`。
