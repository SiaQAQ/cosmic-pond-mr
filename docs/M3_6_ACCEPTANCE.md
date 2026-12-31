# 《星塘开洞》M3.6 标准交付验收单

**本地 Gate 1、Gate 2 通过，Quest 3S 佩戴验收待测。** 基于 M3.5 `850049e`，完成[第 08 号施工单](08_m36_tactile_physics_focus_order.md)的六项改造。范围止于 M3.6，未启动 M4，未推送或部署。

[打开桌面版](../dist/星塘开洞.html)　[图解与可导出记录](M3_6_试玩手册.html)　[合成 XR 右眼实录](captures/m36/xr-preview.mp4)　[桌面实录](captures/m36/preview.mp4)　[原图和单眼放大](captures/m36/index.html)　[Quest 3S 实测清单](QUEST_3S_M3_6.md)　[M3.5 留档](milestones/M3.5/星塘开洞.html)

**推荐试玩**　先关闭自动收线。沿同一方向慢拉停住，再试左、中、右快甩。上钩后空等一轮，听拍水声、看白浪和竿尖。最后一圈保持右手静止，等鱼自己破水。左右移竿，等鱼荡向左手时摘下放入缸。用右手开商店，左手翻页，再回到水面直接扣右扳机。

![收满后鱼悬在实时竿尖，摇把没有大圆环或文字招牌](captures/m36/sim_fish_catch.png)

## 1　冻结契约与旧档

| 核验项 | 结论 |
| --- | --- |
| [冻结契约](../src/types/contracts.ts) | SHA-256 `eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f`，与 [M0 清单](M0_FREEZE_MANIFEST.md) 和底座一致。该文件无差异 |
| [增量类型](../src/types/contracts-m36.ts) | 收纳聚焦 uniform、两种抛竿方式及去掉等待提竿后的鱼体状态。均为运行时信息 |
| 保存格式 | V1、`cosmic-pond-mr.v1`、备份键和既有扩展不变。未改动存储读写代码，手柄速度历史、悬吊速度和明暗系数不写入存档 |
| [M3.6 单文件](../dist/星塘开洞.html) | 1,077,351 字节，SHA-256 `99b61320147fb8dc58e62bc673ef5ffc8ca591130c6498a1df5e5951816102a9`。双击离线游玩，离线验证外部请求数为 0 |
| [M3.5 归档](milestones/M3.5/星塘开洞.html) | SHA-256 `9abc9b8a60ebc96e7d65ad8c1426476605f92b1baec1a5f7ccfd3990b85521df`，与上次交付一致 |

### 旧档实测

[隔离浏览器迁移记录](captures/m36/migration.json)由五份旧版单文件各自通过正常操作生成。每组只在相同来源替换游戏 HTML，再次加载和实际保存，未读写项目方浏览器。M2 与中间原型检查余额、鱼缸、挂鱼、摘鱼入篓和刷新。其余版本实际赚币、购票、留缸鱼、锁定、入篓并保留一条悬鱼，再从新版前往 P2。

| 来源 | 原档状况 | 载入与复存 | 已购 P2 再扣 |
| --- | --- | --- | ---: |
| M2 | 余 8 星币，缸内 1 条、挂钩 1 条 | 通过 | 无旧票 |
| M2.5 早期原型 | 余 8 星币，缸内 1 条、挂钩 1 条 | 通过 | 无旧票 |
| M2.5 | 12 条后购票，余 138 星币，缸内 1 条、篓内 1 条、锁定 1 条、挂钩 1 条 | 通过 | 0 |
| M3 | 6 条后购票，余 48 星币，缸内 1 条、篓内 1 条、锁定 1 条、挂钩 1 条 | 通过，含航线 | 0 |
| M3.5 | 9 条后购票，余 106 星币，缸内 1 条、篓内 1 条、锁定 1 条、挂钩 1 条 | 通过，含全鱼鉴 | 0 |

- M3 与 M3.5 逐项核对航线、悬赏进度、星币、鱼种、装备、票、锁、窝料和实例 ID。M3.5 另核对整份鱼鉴，单测包含已售最小鱼和续写备份。P5 挂骨刷新后仍在原钩上，倒放复活只登记一次。
- 没有历史最小重量的旧版只能从现有记录推导「已知最小」。从同一设备、浏览器和原地址进入才能读到原存档。换域名、协议、端口、浏览器或本地文件路径可能会看到独立进度。

## 2　Gate 1 工程与物理门禁

| 命令 | 结果 | 本次读数 |
| --- | --- | --- |
| `npm run typecheck` | 通过 | TypeScript 无错误 |
| `npm run test` | 通过 | 20 个测试文件，297 / 297 项通过，含原有 [Zero-GC AST 审计](../tests/render.test.ts) |
| `npm run build` | 通过 | 静态入口 [index.html](../dist/index.html) 与离线单文件 |
| `npm run audit:assets` | 通过 | [78 项检查](captures/m36/assets.json)，全部 dist 文件共 2,104.1 KiB / 12,288 KiB，最大纹理 512 px |
| `npm run audit:feel` | 通过 | [800 场搏鱼、25 组过载](captures/m36/feel.json)，覆盖 25 种本塘鱼、两种收线方式、四档竿、72 / 90 Hz 与普通或稳线球，另含带扰动的挥竿、悬吊及面板检查 |
| `npm run audit:evidence` | 通过 | [文件校验表](captures/m36/manifest.json)核对构建号、浏览器数据、物理状态、图像及视频摘要 |

### 双眼预算上界

计入双眼、满缸 8 条、最高面数在钩鱼、手套、钓竿、两个终端、面板、场景机关和满容量特效。按[资源审计](../scripts/audit-assets.mjs)取保守上界。DC 是整帧绘制调用数，TRI 是三角形数。

| 星塘 | MR DC / 46 | MR TRI / 55,000 | VR DC / 48 | VR TRI / 55,000 |
| --- | ---: | ---: | ---: | ---: |
| P1 | 42 | 50,740 | 44 | 53,756 |
| P2 | 44 | 48,172 | 46 | 51,188 |
| P3 | 44 | 49,696 | 46 | 52,712 |
| P4 | 44 | 50,612 | 46 | 53,628 |
| P5 | 42 | 47,080 | 44 | 50,096 |

MR 暗幕每眼一个四边形，共增加 2 DC、4 TRI。水族台、玻璃、缸鱼、VR 客厅和桌面模拟器均复用已有材质和批次。最紧的预算仍余 MR 2 DC、VR 2 DC、1,244 TRI。未引入物理库、后处理、实时阴影或新贴图。

## 3　六项交互验收

### 3.1　冲刺和喘气

[桌面发力 / 喘气切换](captures/m36/index.html#sim_fight_pull)　[双眼发力 / 喘气](captures/m36/index.html#synthetic_projection_struggle)　[左手锁轮](captures/m36/index.html#synthetic_feel_locked)　[首圈](captures/m36/index.html#synthetic_feel_ratchet)　[倒轮](captures/m36/index.html#synthetic_feel_unwind)

- 摇把轴心不再画内外圈，贴摇把的星点最大直径 4.6 厘米。常规 XR 搏鱼与摘鱼没有步骤招牌。初次开塘、P2 巨筷、P3 太阳、P4 障碍物、P5 倒放和待复活鱼骨仍有必要的短提示。
- 合成 MR 的低张力冲刺帧中有 18 个白浪与水花元素，竿尖弯曲量约 13.6 厘米。喘气帧水花为 0，弯曲量约 1.3 厘米。受钩鱼摆尾相位速率从约 27 rad/s 降至 4.2 rad/s，鱼体上浮，停止卸力声和低张力拖拽震动。
- 左扳机锁定摇把后每 1/4 圈一次棘轮脉冲，首圈实际记录 4 次。正向收线、松开及反摇分开计算，常态反摇泄压是自然松手的 1.8 倍。P5 倒放保留反向拉近。
- 800 场无机关干扰测试中，普通鱼 6.69–7.32 圈、6.08–7.74 秒，稀有及传说 8.57–10.24 圈、7.79–11.63 秒。每轮冲刺与喘气合计 4.00–4.37 秒。25 组过载黄线到红线为 1.900–1.903 秒。真实手摇的停顿、稳竿和机关会改变时长。

### 3.2　自动破水与竿尖悬吊

[破水](captures/m36/index.html#synthetic_projection_breakwater) → [悬吊](captures/m36/index.html#synthetic_projection_pop) → [竿尖左送](captures/m36/index.html#synthetic_projection_swing) → [鱼随竿摆动](captures/m36/index.html#synthetic_projection_handoff) → [左手靠近](captures/m36/index.html#synthetic_projection_unhook) → [摘下](captures/m36/index.html#synthetic_projection_held) → [松手入缸](captures/m36/index.html#synthetic_projection_release)

- 进度满立即进入破水弧线，自动挑竿，用时约 0.45 秒。右手主震指令 0.96 / 120 ms，约 142 ms 后发尾震 0.56 / 86 ms。移除额外提竿等待和 F 键步骤。
- 单摆在世界坐标积分。重力 9.81 m/s²，单步最长 1/180 秒，绳长 0.28 米。沿绳方向约束相对速度，保留切向惯性，含地面与参考空间突变保护。视点只影响鱼的朝向。
- 合成手柄左送时，竿尖横移约 42.6 厘米，鱼体随后的横移约 38.2 厘米。四个悬吊采样帧都检查竿尖到鱼钩为 28 厘米、鱼线末节点到钩点误差小于 0.01 毫米。左手约 25 厘米内有一次轻震与微光，可用 Grip 或扳机摘鱼，远处空握无效。
- [P5 挂骨](captures/m36/index.html#sim_p5_fossil) → [复活中](captures/m36/index.html#sim_p5_regrow) → [复活](captures/m36/index.html#sim_p5_live)。复载保留实例，复活前不提前发零件。

### 3.3　快甩与慢拉

竿身和竿尖归零横向偏移，未弯曲的末端导环局部坐标为 `(0, 0.612, −0.477)` 米。弯曲着色器、竿尖和引线共用同一基准。手柄与未变形竿尖的运动采用 80 ms 滑动窗口，避免把蓄力动画当成挥臂。水平速度主导方向，融入 16% 的竿身方向。下表来自合成手柄，世界 −Z 朝前，起手位置在塘心右侧 5.5 厘米。直挥落点 X 与起手位置相同。点击动作可切换飞行和落水原图。

| 动作 | 水平峰值 m/s | 落点 X | 落点 Z | 碰沿 |
| --- | ---: | ---: | ---: | --- |
| [向左](captures/m36/index.html#synthetic_throws_left) | 1.50 | -0.337 | -1.414 | 否 |
| [正前](captures/m36/index.html#synthetic_throws_center) | 1.50 | 0.055 | -1.469 | 否 |
| [向右](captures/m36/index.html#synthetic_throws_right) | 1.50 | 0.448 | -1.416 | 否 |
| [轻甩](captures/m36/index.html#synthetic_throws_light) | 0.72 | 0.055 | -0.869 | 否 |
| [重甩](captures/m36/index.html#synthetic_throws_strong) | 2.38 | 0.055 | -2.146 | 否 |

[后拉预览](captures/m36/index.html#synthetic_feel_sling)与 3.33 秒后的落点和力度逐项相等，单测另覆盖持续 7 秒。慢拉只看位移，桌面约 1.39 秒单调蓄满。手不动不会周期性改变力度。另验[持扳机快甩](captures/m36/index.html#synthetic_feel_whip)、[过猛回弹](captures/m36/index.html#sim_sling_bounce)、[金圈](captures/m36/index.html#sim_king_clue)、[P4 空中命中](captures/m36/index.html#sim_p4_pop)和[合成 VR 高球](captures/m36/index.html#synthetic_fallback_aim)。

### 3.4　双手与即时回竿

[默认手套](captures/m36/index.html#synthetic_projection_pond)　[右手点小电脑](captures/m36/index.html#synthetic_cards_right_bot)　[右手点鱼鉴](captures/m36/index.html#synthetic_cards_right_reader)　[指尖戳屏](captures/m36/index.html#synthetic_cards_right_poke)　[移回开阔水面](captures/m36/index.html#synthetic_cards_rod_return)　[朝水面直接蓄力](captures/m36/index.html#synthetic_cards_direct_cast)

左手平时只显示手套。主动画圈、摇杆换塘或 P4 主动瞄准和击退烤面包机时，调频仪短暂出现。双手独立命中测试，最近活动手负责悬停，扳机按触发手判定。按住戳屏不会连点。关窗没有额外禁用期，原地可重开。实测还覆盖了缸鱼游过指向水面的射线，鱼不再把右扳机抛竿变成误开商店。电脑、圆屏和彩钮仍可点选。

### 3.5　商店和鱼鉴净空

| 页面 | 合成 MR 双眼 | 桌面 WebGL 旁观视角 |
| --- | --- | --- |
| 啵啵商店 | [正面](captures/m36/synthetic_cards_market_front.png) · [侧面](captures/m36/synthetic_cards_market_side.png) · [右手选卡](captures/m36/synthetic_cards_market.png) | [正面](captures/m36/desktop_space_market_front.png) · [侧面](captures/m36/desktop_space_market_side.png) · [实际桌面菜单](captures/m36/desktop_market.png) |
| 宇宙鱼鉴 | [正面](captures/m36/synthetic_cards_dex_front.png) · [侧面](captures/m36/synthetic_cards_dex_side.png) · [右手选卡](captures/m36/synthetic_cards_dex.png) | [正面](captures/m36/desktop_space_dex_front.png) · [侧面](captures/m36/desktop_space_dex_side.png) · [实际桌面菜单](captures/m36/desktop_dex.png) |

- 面板边长 58 厘米。使用桌台世界坐标、最终缩放、缸顶 0.36 × 缩放和水平安全半径 0.28 × 缩放计算包络。通常底边至少高于缸顶 8.5 厘米。极近或低坐时优先放在缸前。若缸前空间不足以同时满足 48 厘米眼距和净空，沿视线放到缸体远侧安全面。移动桌台或眼睛贴近面板会重新计算。
- [3D 自动断言](../tests/m36-focus-space.test.ts)覆盖每页 288 组高度、距离、缩放、俯仰与偏航组合。两页分别采样展开至稳定的 4 帧，每帧检查 13 × 13 个点，共 389,376 个平面样点。眼距 ≥ 48 厘米，玻璃包络净空 ≥ 6 厘米，常态底边高于缸顶 ≥ 8 厘米。
- 正侧两视角复用同一个已打开的面板。合成双眼保守下界 8.5 厘米，桌面旁观保守下界 11.5 厘米。旁观图用游戏的真实空间面板、桌台和客厅材质渲染。桌面玩家日常仍使用原有平面菜单。

### 3.6　聚焦模式

[桌面常态](captures/m36/desktop_space_focus_before.png) · [桌面聚焦](captures/m36/desktop_space_focus_after.png) · [合成 MR 对照](captures/m36/index.html#synthetic_projection_focus_before) · [P4 MR 高球](captures/m36/index.html#synthetic_tour_moon_focus) · [P4 VR 对照](captures/m36/index.html#synthetic_fallback_moon)

- 蓄力不压暗。浮标在飞行、等咬、咬钩和搏鱼时约 0.35 秒淡入。起鱼、断线、收回或回到商店时约 0.40 秒恢复。鱼竿、双手、鱼线、鱼塘、空中水球不接入环境压暗。
- 同机位读取实际 WebGL 像素，鱼鉴屏保留 44.6%、缸座保留 45.2%、远端地板保留 55.0%。塘内样区约 101.5%，鱼群和水面仍在运动。数值为选区加权 RGB 的前后比值。
- MR 仅绘制一层深蓝灰暗幕。在透明帧缓冲里，聚焦后的远角 alpha 约 0.451，左、右眼分别仍有 432,801 和 433,654 个完全透明像素。将遮挡物移出后，用同一着色器测试两种视高、三种半径及两眼非对称投影。池沿、洞口和上方至 2.95 米空域共 12,350 个可见采样点，alpha 最大值为 0。外区有连续羽化。VR 客厅仅使用共享明暗参数，地板保留塘边亮圈。


### 3.7　输入扰动和极端姿态复核

[`audit:feel` 附加检查](../scripts/audit-tactile.mjs)使用固定种子，可在 [feel.json 的 tactile 字段](captures/m36/feel.json)中查到结果。这里的扰动是测试条件，不能据此推断真机跟踪精度。

| 场景 | 输入 | 结果 |
| --- | --- | --- |
| 挥竿 | 500 种朝向 × 3 个方向 × 3 档速度。60–120 Hz，采样间隔变化 ±16%，水平位置扰动 ±0.8 毫米 | 4,500 条轨迹均命中预期方向，未漏判，轻、中、重距离均递增。对比预期融合方向，最大角度偏差 2.32°。同一后拉位置在第 0 与第 60 秒的蓄力值相同 |
| 单摆 | 350 组连续移竿与急停，帧间隔变化 ±20%，另有约 2% 的间隔加倍 | 共 254,711 帧，触地时未穿地，绳长误差小于 0.001 毫米。停竿 5 秒后最大水平偏移 1.45 毫米 |
| 面板 | 5,000 组眼高、桌高、偏心位置、俯仰、横滚与桌台朝向，逐面采样 81 点 | 最近眼距 51.2 厘米，最小缸体净空 8.5 厘米。上抬、缸前、远侧三种放置路径都已覆盖 |

## 4　Gate 2 本地实拍与完整游玩

浏览器为 Chrome 159.0.8154.113，WebGL2 和模板缓冲均可用。以下数据来自同一个单文件构建。原图共 211 张，其中合成双眼 80 张，每眼 1,152 × 1,152。打开[图库](captures/m36/index.html)可单独放大任一眼，或在动作前后两帧间切换。

### 性能 HUD

| 页面与原图 | 截图时 FPS | DC | TRI | 正在使用模板的星塘 |
| --- | ---: | ---: | ---: | ---: |
| [`?sim=1` 开塘](captures/m36/sim_floor_pond.png) | 30 | 11 | 18,336 | 1 |
| [`?sim=1` 悬吊](captures/m36/sim_fish_catch.png) | 30 | 15 | 18,904 | 1 |
| [`?showcase=1` 玩具陈列](captures/m36/showcase_assets.png) | 30 | 20 | 9,332 | 0 |

这些是指定瞬间的读数。另按合成 XR 的会话记录取双眼峰值，70 张 MR 对应最高 34 DC / 41,064 TRI，10 张 VR 客厅对应最高 36 DC / 42,584 TRI。全场景的保守上界见第 2 节。

截图在选中一帧后短暂停住浏览器动画回调以免拖过咬钩或破水。帧间隔另行实测，测量期间没有截帧、录屏或并行游玩。

### 可复核结果

| 测试 | 本次读数与覆盖 |
| --- | --- |
| [`npm run capture`](captures/m36/metrics.json) | 105 张。离线双击入口、HTTPS 回环、五塘机关、移动与桌面图卡、收线和悬吊、面板双视角、聚焦亮度与暗幕像素均通过 |
| [`npm run test:play`](captures/m36/endurance.json) | 16 张。新存档开局，捕获并出售 31 条，赚 882、花 879、余 3 星币。满缸 8 条、溢出保护、失钩、断线、手动转轮、拖放、锁鱼、四种窝料跨刷新、六种诱饵、六次升级均通过 |
| [`npm run test:voyage`](captures/m36/voyage.json) | 10 张。新档正常游玩 10 分 40 秒，共起鱼及售出 48 条，完成 10 单悬赏。赚 1,879、花 1,708、余 171 星币。四次正常购票，每站刷新，取得[五枚零件](captures/m36/voyage_five_parts.png)后从 P5 返回 P1 |
| [`npm run test:stereo`](captures/m36/synthetic-stereo.json) | 80 张。合成头部、左右手和两眼透视，覆盖投影图层、旧图层回退、VR 客厅、动作序列、双手操作与两眼透明度。所有帧都在预算内 |
| [`npm run test:audio`](captures/m36/audio.json) | 48,000 Hz 单总线，30 个观测项。卸力拍水峰值 0.04365、喘气静段 0，反转音频匹配 25,152 个采样，整段峰值 0.11739，静音时无漏音 |
| [`npm run test:frames`](captures/m36/frames.json) | 17 组独立桌面计时。从出竿到悬鱼为 59.9 FPS，帧间隔 p95 为 16.7 ms。连续换塘 24 次为 60 FPS、p95 为 16.7 ms，最长 16.8 ms，始终只有一座活动星塘 |
| [`node scripts/migration-evidence.mjs`](captures/m36/migration.json) | 五个旧版来源逐一运行，见第 1 节。均从实际游玩存档加载 |
| 开发入口与离线手册 | 另经本地 HTTPS 验证开局、入缸、鱼鉴、售卖、五塘切换与玩具陈列。手册与图库在 320–1,440 像素宽度共 15 组页面尺寸下无横向溢出，16 个视频章节、65 张图解、单眼切换、成对对照及记录导出均通过 |

- 本机桌面首次开启音效的同步处理为 1145.7 ms，单独记录。[首组三次独立启动](captures/m36/audio-initial.json)与[复测三次](captures/m36/audio-startup.json)中，原生 `AudioContext` 构造用时 1024–1608.3 ms，游戏其余点击处理为 9.3–20.3 ms。每个会话仅创建一次音频上下文，后续开关均不超过 0.8 ms。沿用 M3.5 的用户手势解锁和设备默认采样率。Quest 需单独比较第一次和第二次出竿。
- 本次[手摇实测](captures/m36/endurance.json)为露珠小跑鱼，7.05 圈、7.57 秒、28 次棘轮脉冲。完整航行测试另用游戏提供的自动收线，从零星币开始，经游戏界面购买，不预置进度。
- 部分定向截图、音效和录屏用临时测试档准备既有鱼获与通行证，便于复现特定 UI 和晚期机关。合成 XR 使用实际渲染代码和可控手柄姿态，暗幕只在 MR 透视路径使用。桌面截图和音频读数不能代替头显测试。

### 五塘航行记录

钱包取自本站最后一次结算，发生在下一张票扣款之前。点击鱼名查看破水后拿到零件的画面，票价链接到购票回执。每次换塘后刷新再继续。

| 星塘 | 本站钓获 | 获得零件的鱼 | 累计悬赏 | 本站结余 | 下一站票价 |
| --- | ---: | --- | ---: | ---: | ---: |
| P1 | 13 | [歪皇冠长脚呆王鱼](captures/m36/voyage_p1_part.png) | 1 | 153 | [120](captures/m36/voyage_pass_p2.png) |
| P2 | 16 | [溏心温泉拉面大鳗](captures/m36/voyage_p2_part.png) | 4 | 263 | [260](captures/m36/voyage_pass_p3.png) |
| P3 | 9 | [社恐拉丝芝士圆鲸](captures/m36/voyage_p3_part.png) | 7 | 480 | [420](captures/m36/voyage_pass_p4.png) |
| P4 | 9 | [反重力太空泡金鱼](captures/m36/voyage_p4_part.png) | 10 | 657 | [620](captures/m36/voyage_pass_p5.png) |
| P5 | 1 | [逆时钟发条腔棘鱼](captures/m36/voyage_p5_part.png) | 10 | 171 | 航线完成 |

### 影像交付

[录屏记录与文件摘要](captures/m36/recordings.json)包含编码前帧数、音频采样率、分段时间、MP4 和封面摘要。[试玩手册](M3_6_试玩手册.html)可跳到指定动作。

| 实录 | 画面与读数 | 可查动作 |
| --- | --- | --- |
| [合成 XR 右眼](captures/m36/xr-preview.mp4) | 49.98 秒，1,467 帧，浏览器 VR 客厅右眼。旁栏为游戏发出的指令 | 稳瞄、甩竿、发力与喘气、转轮、自动起鱼、摘鱼、双手点屏、鱼鉴 |
| [离线桌面](captures/m36/preview.mp4) | 49.95 秒，1,499 帧，单文件实际运行，标明鼠标操作 | 蓄力、碰沿、白浪、倒轮、破水、入缸、商店、鱼鉴 |

两段均为 1,280 × 768 H.264 / AAC，声音来自游戏总线。分别解码抽检 20 帧和 27 帧。录屏旁注不出现在游戏内。

## 5　改动范围、复现和验收边界

| 目录 | 新增或修改 |
| --- | --- |
| `src/core` 与 `src/gameplay` | [CastMotion](../src/core/CastMotion.ts)、[XRFishingInput](../src/core/XRFishingInput.ts)、WebXRSessionManager、[HookPendulum](../src/gameplay/HookPendulum.ts)、[CatchBody](../src/gameplay/CatchBody.ts)、FishingLoopEngine、[FishingSession](../src/gameplay/FishingSession.ts)、Slingshot |
| `src/assets`、`src/audio`、`src/shaders` | Handheld、FishingRig、DeskAquarium、DeskPreview、ShroomlightReef、ToyComedyAudioSynth、ComicBubblePopFX、ToyFlatCelShader、[FocusMode](../src/shaders/FocusMode.ts) |
| 界面和接入 | [SpatialMart](../src/interface/SpatialMart.ts)、SpatialUI、DesktopFishingUI、LivingRoom、DesktopMRSimulator、Drawing、main、contracts-m36 |
| `tests` | [物理与反馈](../tests/m36-physics.test.ts)、[面板与聚焦](../tests/m36-focus-space.test.ts)、[XR 输入](../tests/xr-fishing.test.ts)、catches、m25-fishing、m35-collection、m35-slingshot、voyage |
| `scripts` 与 `package.json` | [check-m36](../scripts/check-m36.mjs)、desktop-view、desktop-evidence、capture、audit-assets、audit-feel、audit-tactile、audio-evidence、[audio-startup](../scripts/audio-startup.mjs)、fishing-evidence、frame-evidence、migration-evidence、stereo-evidence、world-evidence。未增加运行依赖 |
| 文档和交付物 | 项目与文档目录的 README、M3.5 留档与原链接、M3.6 手册、实测清单、验收单、`docs/captures/m36/` 和 `dist/星塘开洞.html` |

复测命令和需要的五份旧版输入见 [README](../README.md)。游戏入口只需单文件。查看全部图解与实录请保留手册和 `captures/m36` 的相对位置。

**尚待真机确认**　请按 [Quest 3S 实测清单](QUEST_3S_M3_6.md)检查左右手马达实际强度、挥臂和手腕变化、坐站姿舒适度、透视合成、长时间 72 / 90 Hz 表现及热降频。极低坐姿且缸前不足 48 厘米时，优先保留眼距与玻璃净空，面板可能出现在缸后方，使用射线点选。真机复核前仅作本地交付。
