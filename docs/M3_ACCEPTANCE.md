# 《星塘开洞》M3 标准交付验收单

**M3 五座星塘已经项目方 Quest 3S 佩戴验收。** 对应版本 `4dee4fa`。本页保留当时的实测记录。后续交互调整见 [M3.5 验收单](M3_5_ACCEPTANCE.md)。

[五站试玩手册](M3_试玩手册.html)　[M3 单文件留档](milestones/M3/星塘开洞.html)　[82 秒带声实录](captures/m3/preview.mp4)　[Quest 3S 实测清单](QUEST_3S_M3.md)　[操作与解锁](../README.md)

![P4 水球和鱼离开地板，漂入客厅](captures/m3/sim_p4_moon.png)

## 1. 本轮可以玩什么

在同一浏览器、同一地址打开上次的存档。**已买拉面池票的玩家可直接去 P2**。空手时横拨左摇杆，回中后再拨一次。桌面按 P 指定目的地，或用 `[`、`]` 循环切换。原地换塘耗时 0.45 秒，洞口缩至 77% 时替换景物，回弹后恢复原半径。切换期间保留当前会话、房间和洞口中心。画圈、抛竿、收线和持鱼期间锁定换塘。

| 地点 | 核心动作与结果 | 关键鱼与零件 |
| --- | --- | --- |
| P1 蘑菇星湖 | 保留变色鱼线、甩竿到眼前、左手摘鱼、入缸、鱼篓和点击小电脑开店。缺呆王鱼时按[金圈线索](captures/m3/sim_king_clue.png)找鱼。 | 歪皇冠长脚呆王鱼 · 软木浮标芯 |
| P2 拉面浓汤池 | 蛋黄岛热泡期投进金圈保底稀有或传说并附带性格。挂打结拉面团引大鳗。扬竿后约 2.8 秒内收回 34% 即可逃出巨筷，失败不计渔获。 | 溏心温泉拉面大鳗 · 防烫弹簧圈 |
| P3 惊恐太阳芝士湾 | 每 18 秒平静 12 秒、吸气预警 3 秒、尖叫 3 秒。尖叫时张力的正增长变为 3 倍。停摇松键可以降压。挂膨化芝士球在预警或尖叫期间瞄准太阳下方。 | 社恐拉丝芝士圆鲸 · 静音软耳塞 |
| P4 失重水泡月球坑 | 两颗水球升进客厅，瞄准高处橙色金鱼，浮标触球才破泡。左扳机瞄准逼近的烤面包机，桌面点击或按 Q 弹开。每次搏鱼最多撞线一次。 | 反重力太空泡金鱼 · 微型失重环 |
| P5 时光倒流复古池 | 每轮 20 秒中最后 8 秒倒放。听啵啵机倒着说话，看气泡下沉。松线或反摇拉近，正向收线拉远。装复古 5 号电池投进金圈，提起鱼骨后等倒放复活。此时才登记鱼种和零件，刷新也不会重复入账。 | 逆时钟发条腔棘鱼 · 倒转小发条 |

每塘 5 种本地鱼，加 6 种跨塘奇物，本轮可钓 **31 种**。两档尺寸金冠和 5 种性格按物种留存，出售后仍保留。可在陈列室切换 [P2](captures/m3/showcase_p2.png)、[P3](captures/m3/showcase_p3.png)、[P4](captures/m3/showcase_p4.png)、[P5](captures/m3/showcase_p5.png) 和 [奇物](captures/m3/showcase_oddities.png)。[捏响小黄鸡](captures/m3/sim_squeak.png)用左扳机或 G。[迷你钓鱼人](captures/m3/sim_angler.png)收进鱼篓时会[自己跳回洞里](captures/m3/sim_angler_dive.png)，纪念手办保留一份。

**关卡设置**　沿用施工单的票价和 P2 条件。本轮把 P3、P4、P5 的里程碑分别定为前站发现 3、4、4 种本地鱼，全程累计完成 2、3、4 单悬赏。票价依次为 260、420、620 星币，须按顺序签发。奇物不占本地鱼名额。悬赏在每个星塘独立保存，进度跨塘累计。五枚零件来自五条传说鱼，漏掉可以免费回访补齐。

## 2. 冻结契约与 Gate 1

[核心契约](../src/types/contracts.ts) 的 SHA-256 与 [M0 冻结清单](M0_FREEZE_MANIFEST.md) 一致。

```text
eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f
```

| 命令 | 结果 | 本轮读数 |
| --- | --- | --- |
| `npm run typecheck` | 通过 | TypeScript 严格检查，0 错误 |
| `npm run test` | 通过 | 15 个文件，217 / 217，含契约哈希与逐帧 Zero-GC AST 检查 |
| `npm run build` | 通过 | 静态入口和单文件，离线 HTML 为 797,580 字节 |
| `npm run audit:assets` | 通过 | 整个 `dist/` 为 1,594,965 字节，约 1,557.6 KiB，限额 12 MiB。纹理最大 512 × 512 |

[工程检查原始输出](captures/m3/gate-one.txt) · [星塘规则测试](../tests/world-rules.test.ts) · [换塘、存档与交互测试](../tests/voyage.test.ts) · [渲染审计](../tests/render.test.ts)

217 项中包含 4 项装备参数测试，内部共跑 240 个组合。四档竿 × 五条关键鱼 × 手摇和 A 键两种方式 × 六组抛投时机，交替使用 30–120 Hz 的帧间隔。按各塘规则松线、反摇或弹走障碍时，入门竿也可成功收回五条关键鱼。另测了巨筷抢走、太阳尖叫拉断、月球水球落空、倒放误收线、鱼骨重进和全部 31 种渔获的抽取。

[手柄输入回归](../tests/xr-fishing.test.ts)另用 1.02、1.23、1.72、1.94 米四种眼高、0.50 至 1.09 米四种洞口半径，分别测试 P4 抬竿锁定、破泡、左手弹开障碍、收线到眼前和近距摘鱼。P5 在 72 与 90 Hz 的模拟手柄采样下，让左手围绕竿上轮轴正转、松开和反转。确认倒放期间正摇拉远，松手自动拉近，反摇增益大于松手。这里的频率为测试输入，真机刷新率另测。

### 双眼静态预算

| 场景 | 池塘、鱼群及机关面数 / 16,000 | MR 绘制 / 50 | MR 面数 / 55,000 | VR 回退绘制 / 50 | VR 回退面数 / 55,000 |
| --- | ---: | ---: | ---: | ---: | ---: |
| P1 | 14,208 | 44 | 50,260 | 48 | 54,144 |
| P2 | 12,924 | 46 | 47,692 | 50 | 51,576 |
| P3 | 13,686 | 46 | 49,216 | 50 | 53,100 |
| P4 | 14,144 | 46 | 50,132 | 50 | 54,016 |
| P5 | 12,378 | 44 | 46,600 | 48 | 50,484 |

[预算脚本](../scripts/audit-assets.mjs)把隐藏物件、8 个满容量缸中鱼位、另一条最高面数渔获、双手、两种浮标、鱼线、笔迹、满粒子池和面板一并计入，再按双眼计数。**VR 客厅回退在 P2–P4 已用满 50 次绘制预算。** 单个星塘和单帧实际显示量详见下一节。

左右手套 828 / 764 面，各限 850。调频仪 796 / 800 面，鱼竿连双浮标和工作鱼线 940 / 950 面，水族台 1,316 / 1,800 面，啵啵机 570 / 700 面。冻结目录 36 条记录逐一核验，本阶段 31 种渔获各 320–550 面，发光鱼骨 504 面。第六站的目录记录保留，当前不开放。

## 3. Gate 2 实拍与逐帧读数

`npm run capture` 通过。Chrome 159.0.8154.113，Playwright 无头 WebGL2，桌面视口 1600 × 960。以下为截图前的 HUD 采样，绘制调用与面数的上限分别为 50 和 55,000。每个垂钓画面只有一个 Stencil 洞口。陈列室不画洞口。

| 点击画面查看原图 | 绘制调用 | 三角面 | 采样 FPS |
| --- | ---: | ---: | ---: |
| [?sim=1 · 常规画圈开塘](captures/m3/sim_floor_pond.png) | 11 | 18,704 | 60 |
| [提竿到眼前](captures/m3/sim_fish_catch.png) | 16 | 19,276 | 60 |
| [啵啵机与水族箱](captures/m3/sim_aquarium.png) | 14 | 17,830 | 60 |
| [?showcase=1 · 玩具陈列](captures/m3/showcase_assets.png) | 20 | 9,268 | 60 |
| [P1 · 蘑菇星湖](captures/m3/sim_p1_reef.png) | 11 | 18,704 | 48 |
| [P1 → P2 · 洞口收缩](captures/m3/sim_m3_morph.png) | 11 | 18,704 | 60 |
| [P2 · 蛋黄岛和热泡](captures/m3/sim_p2_ramen.png) | 12 | 17,182 | 60 |
| [P2 · 巨筷拔河](captures/m3/sim_p2_chopsticks.png) | 15 | 18,492 | 60 |
| [P2 · 夹走渔获](captures/m3/sim_p2_stolen.png) | 14 | 18,408 | 60 |
| [P3 · 芝士湾](captures/m3/sim_p3_cheese.png) | 12 | 18,446 | 60 |
| [P3 · 脸红预警](captures/m3/sim_p3_warn.png) | 13 | 18,460 | 60 |
| [P3 · 太阳尖叫](captures/m3/sim_p3_scream.png) | 13 | 18,460 | 60 |
| [P4 · 水球飘进客厅](captures/m3/sim_p4_moon.png) | 13 | 19,024 | 60 |
| [P4 · 瞄准高球](captures/m3/sim_p4_target.png) | 13 | 19,026 | 60 |
| [P4 · 浮标碰球](captures/m3/sim_p4_pop.png) | 16 | 19,736 | 60 |
| [P4 · 弹走障碍](captures/m3/sim_p4_boop.png) | 16 | 19,702 | 51 |
| [P5 · 磁带池](captures/m3/sim_p5_tape.png) | 12 | 16,960 | 60 |
| [P5 · ◀◀ REWIND](captures/m3/sim_p5_rewind.png) | 12 | 16,980 | 60 |
| [P5 · 发光鱼骨](captures/m3/sim_p5_fossil.png) | 16 | 17,594 | 60 |
| [P5 · 逆生长](captures/m3/sim_p5_regrow.png) | 15 | 17,592 | 60 |
| [P5 · 复活后可摘](captures/m3/sim_p5_live.png) | 16 | 17,676 | 60 |
| [六件奇物](captures/m3/showcase_oddities.png) | 12 | 5,114 | 60 |

[五塘读数](captures/m3/stations.json) · [全部 68 张采样数据](captures/m3/metrics.json) · [通行证](captures/m3/sim_m3_passport.png) · [奇物满缸](captures/m3/sim_oddity_tank.png) · [迷你冠](captures/m3/sim_mini_crown.png) · [巨无霸金冠](captures/m3/sim_giant_crown.png) · [手机水球](captures/m3/sim_m3_mobile_moon.png) · [手机通行证](captures/m3/sim_m3_mobile_pass.png)

五塘定点截图、特定奇物、合成双眼巡游和录像用独立测试档，便于复现罕见动作。新玩家从 P1 开始。手册能在桌面和 Quest 键位间切换，已检查 6 个分页、30 个图例、录像章节、离线入口和 320 至 1600 像素的六种窗口宽度。

### 单独复测商店与换塘

同机并行运行浏览器测试时，[P4 购票截图](captures/m3/voyage_pass_p4.png)的 HUD 曾采到 **11 FPS**。普通截图中[通行证页](captures/m3/sim_shop_pass.png)和[装备页](captures/m3/sim_gear.png)也曾采到 29 和 26 FPS。保留这些记录。关闭并行测试及截图、录屏后运行 `npm run test:frames`，从 P1 实钓一条鱼入缸、点击电脑、锁定并看完四个分页。再加载能够购买 P4 的测试档，全程记录浏览器动画回调的时间戳。

| 阶段 | 平均 FPS | 95% 帧间隔不超过 | 最长间隔 | 超过 20 ms 次数 |
| --- | ---: | ---: | ---: | ---: |
| P1 售卖与锁定 | 59.64 | 16.7 ms | 49.9 ms | 1 |
| P1 特殊鱼食 | 58.64 | 16.8 ms | 50.1 ms | 5 |
| P1 通行证 | 59.43 | 16.8 ms | 66.6 ms | 1 |
| P1 装备改装 | 60.00 | 16.7 ms | 16.8 ms | 0 |
| P1 连续切页 20 次 | 60.00 | 16.7 ms | 16.8 ms | 0 |
| P3 空闲 | 60.00 | 16.8 ms | 16.8 ms | 0 |
| 打开通行证页 | 60.00 | 16.8 ms | 16.8 ms | 0 |
| 在 P3 签发 P4 | 60.00 | 16.8 ms | 16.8 ms | 0 |
| 首次去 P4 | 60.00 | 16.7 ms | 16.8 ms | 0 |
| P4 空闲 | 60.00 | 16.7 ms | 16.8 ms | 0 |
| P4 通行证页 | 60.00 | 16.8 ms | 16.8 ms | 0 |
| 连续换塘 24 次 | 59.94 | 16.7 ms | 33.3 ms | 1 |

[完整帧间隔记录](captures/m3/frames.json) · [复测脚本](../scripts/frame-evidence.mjs)

P3 的 438 星币购票后剩 18。随后在 P1–P4 连换 24 次，逐次核对场景、洞口中心、半径、余额和单洞口限制。P1 的鱼食页和通行证页各有一次超过 50 毫秒的间隔。随后连续切页 20 次，最长间隔 16.8 毫秒。单独复测未重现持续低帧，低采样的具体原因仍待确认。桌面浏览器回调不代表头显合成器帧率，首次换塘和开店仍列入真机检查。

## 4. 从空存档跑到五枚零件

`npm run test:voyage` 通过。独立临时浏览器从零星币、零鱼种记录、无渔获开始，打开游戏内的自动收线选项，按真实时间操作按键、鼠标和商店，不写入测试存档。每站的余额记录在下一次购票前。P5 为完成时余额。

| 本站关键鱼 | 本站钓获 | 累计完成悬赏 | 星币余额 | 累计零件 | 票据 |
| --- | ---: | ---: | ---: | ---: | --- |
| [P1 蘑菇星湖](captures/m3/voyage_p1_part.png) | 10 | 2 | 122 | 1 | [签发 P2](captures/m3/voyage_pass_p2.png) |
| [P2 拉面浓汤池](captures/m3/voyage_p2_part.png) | 15 | 6 | 265 | 2 | [签发 P3](captures/m3/voyage_pass_p3.png) |
| [P3 惊恐太阳芝士湾](captures/m3/voyage_p3_part.png) | 10 | 10 | 438 | 3 | [签发 P4](captures/m3/voyage_pass_p4.png) |
| [P4 失重水泡月球坑](captures/m3/voyage_p4_part.png) | 14 | 13 | 643 | 4 | [签发 P5](captures/m3/voyage_pass_p5.png) |
| [P5 时光倒流复古池](captures/m3/voyage_p5_part.png) | 2 | 13 | 172 | 5 | [五枚齐全](captures/m3/voyage_five_parts.png) |

本次共钓获并卖出 51 条，收入 1,880 星币。购票花费 1,420，升级鱼竿花费 228，诱饵花费 60，剩余 **172 星币**。自动按键几乎没有等待或赏玩停顿，约 413 秒跑完本次流程。实际游玩时长受探索、命中、鱼种和操作习惯影响。[逐竿记录与余额](captures/m3/voyage.json)

![五枚零件、五站印章与剩余星币](captures/m3/voyage_five_parts.png)

### 其他回归验证

| 复测 | 结果与证据 |
| --- | --- |
| `npm run test:play` | [首塘连续试玩](captures/m3/endurance.json)从空存档钓起并卖出 29 条，收入 890、支出 879，完成 4 单悬赏。覆盖错过咬钩、断线、手摇、拖放、[满缸与第九条鱼](captures/m3/sim_basket_and_tank.png)、刷新、锁定、批量确认、4 种窝料、6 种诱饵和双线满级。 |
| 旧版升级 | [迁移脚本](../scripts/migration-evidence.mjs)分别用 M2、中间版、[M2.5 留档](milestones/M2.5/星塘开洞.html)实际游玩，再在相同来源换成 M3。M2.5 钓 10 条后存有 197 星币，花 120 星币买 P2，升级后余额 77，原缸鱼、收藏、鱼篓和待摘鱼保留。进入 P2 后核对余额，未重复收费。[三份迁移记录](captures/m3/migration.json) |
| 浏览器与离线版 | 通过 Vite 的 HTTPS 回环入口验证页面能加载并打开 WebGL2。开发版实际完成抛竿、刷新、取回、结算和五站往返。生产版用 `file://` 完成抛竿、入缸、刷新、取回和售卖，再进入陈列室并返回。外部网络请求 0 次。 |
| `npm run test:audio` | [单文件游戏输出](captures/m3/audio.json)在 48 kHz 下测量 24 个状态，最大采样峰值 0.11393，静音抛竿和落水为 0。小黄鸡峰值 0.05724。倒放语音与正放音频逐点逆序相符，共 25,152 个采样点。 |
| `npm run test:stereo` | [合成双眼记录](captures/m3/synthetic-stereo.json)共 23 组，每眼 768 × 768。覆盖透明 MR 的投影层和基础层、VR 客厅回退、左右手交互、跨塘和商店。左右眼每组至少有 89,892 个像素超过差异阈值。运行峰值为 36 次绘制和 39,060 面。 |

[双眼开塘](captures/m3/synthetic_projection_pond.png) · [左手摘鱼](captures/m3/synthetic_projection_unhook.png) · [缸口松开](captures/m3/synthetic_projection_release.png) · [点电脑](captures/m3/synthetic_projection_market.png) · [悬空瞄准](captures/m3/synthetic_tour_aim.png) · [弹开障碍](captures/m3/synthetic_tour_boop.png) · [倒放](captures/m3/synthetic_tour_rewind.png)

[试玩录像](captures/m3/preview.mp4)为桌面游戏原画面与游戏自身音效，使用已开放五站的独立测试档。约 2 秒进入拉面池，8–9 秒看巨筷抢鱼，26 秒听太阳尖叫，45 秒看高球瞄准，48 秒弹走烤面包机，74–75 秒看鱼骨复活。全套 117 张 PNG 和录像都在文档目录内，游戏运行不会加载这些验收材料。

## 5. 文件变更和验收边界

以[已验收的 M2.5](M2_5_ACCEPTANCE.md)为对照。冻结契约、依赖锁文件、双眼渲染预算和 Zero-GC 审计规则保持不变。

| 目录 | 新增 | 修改 |
| --- | --- | --- |
| 工程根目录 | — | `index.html`、`README.md`、`package.json` |
| `src/` | — | `main.ts`、`style.css` |
| `src/assets/` | `ClockworkFossil.ts`、`Dioramas.ts`、`PondActors.ts` | `Handheld.ts`、`Parts.ts`、`ProceduralToyFishBuilder.ts`、`ShroomlightReef.ts` |
| `src/gameplay/` | `PondGimmicks.ts`、`Voyage.ts` | `Angling.ts`、`BoopMart.ts`、`CatchBody.ts`、`FishingLoopEngine.ts`、`FishingSession.ts`、`WorkshopManager.ts` |
| `src/interface/` | `WorldHints.ts` | `DesktopFishingUI.ts`、`SpatialMart.ts`、`SpatialUI.ts`、`fishing.css` |
| `src/spatial/` | `PondMorphTransition.ts` | `StencilPondWindow.ts` |
| `src/audio/`、`src/core/` | — | `ToyComedyAudioSynth.ts`、`SaveStorage.ts`、`XRFishingInput.ts` |
| `src/shaders/`、`src/sim/` | — | `ComicBubblePopFX.ts`、`PondShaders.ts`、`ToyFlatCelShader.ts`、`AssetShowcase.ts`、`DesktopMRSimulator.ts` |
| `scripts/` | `frame-evidence.mjs`、`oddity-evidence.mjs`、`play-voyage.mjs`、`world-evidence.mjs` | `audio-evidence.mjs`、`audit-assets.mjs`、`capture.mjs`、`endurance.mjs`、`fishing-evidence.mjs`、`migration-evidence.mjs`、`stereo-evidence.mjs` |
| `tests/` | `voyage.test.ts`、`world-rules.test.ts` | `m25-shop.test.ts`、`workshop.test.ts`、`xr-fishing.test.ts` |
| `docs/` | 本验收单、`QUEST_3S_M3.md`、`M3_试玩手册.html`、`captures/m3/` 和 `milestones/M2.5/星塘开洞.html` | `M2_5_ACCEPTANCE.md` 标记已验收并指向留档 |

**原版真机复测方法（对应 `4dee4fa`）**　以下步骤留作 M3 历史记录。当前工作目录的启动脚本会运行 [M3.5](QUEST_3S_M3_5.md)。

在 M3 版本目录中，双击 [Mac 启动脚本](../start-dev.command)，在头显使用终端提示的同网段 HTTPS 根地址。保留之前的地址可读取原进度。用[佩戴清单](QUEST_3S_M3.md)检查透视和双目边缘、坐姿与站姿、左摇杆回中、P4 举手高度与碰撞反馈、P5 反摇手感、首次切换和 72 / 90 Hz 下的稳定出帧。合成姿态和静态审计不能确认实际追踪、震动、舒适度或头显内存表现。

**M3 交付范围**　当时交付可在本地运行的 M3，未更新公网版本。已在 Mac 测试，Windows 启动器未经该轮实机验证。原有存档留在各自的浏览器来源。第六站仅预告。

构建出的单文件 SHA-256 为 `dd1fc8d7a573e77ab7d8c651deb3e600636d89ca465254ae731e68f7c0157b02`，与存档升级复测使用的版本相同。
