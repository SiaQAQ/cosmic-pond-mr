# 《星塘开洞》M3.5 标准交付验收单

**历史交付记录。M3.5 已完成 Quest 3S 试玩，反馈与后续调整见 [M3.6 施工单](08_m36_tactile_physics_focus_order.md)。** 以已验收的 M3 `4dee4fa` 为底座，完成[施工单](07_m35_feel_slingshot_dex_order.md)中的六项改造。第六塘仍为预告，未发布到公网。

[打开桌面版](milestones/M3.5/星塘开洞.html)　[交互试玩手册](M3_5_试玩手册.html)　[50 秒带声实录](captures/m35/preview.mp4)　[实拍图库与单眼放大](captures/m35/index.html)　[Quest 3S 实测清单](QUEST_3S_M3_5.md)　[M3 留档](milestones/M3/星塘开洞.html)

**推荐验收路线**　原设备、原浏览器、原地址续档。先关掉自动收线，投近、中、远三竿。握住摇轮后停两秒，再正转、停转、反转。把鱼放进缸，用右手开商店、左手换页，再用右手开鱼鉴。重点记录哪些提示需要猜、哪次碰触会误点，以及黄线之后是否来得及放松。

![弹弓蓄力时，竿侧力度弧和落点靶环同时可见](captures/m35/sim_sling_preview.png)

## 1　契约核验和兼容范围

| 核验项 | 结论 |
| --- | --- |
| [冻结契约](../src/types/contracts.ts) | SHA-256 `eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f`，与 [M0 清单](M0_FREEZE_MANIFEST.md) 一致 |
| 增量类型 | [contracts-m35.ts](../src/types/contracts-m35.ts) 和 [contracts-shop.ts](../src/types/contracts-shop.ts)，保留 V1 版本号及存储键 `cosmic-pond-mr.v1` |
| 本次单文件 | [星塘开洞.html](milestones/M3.5/星塘开洞.html)，SHA-256 `9abc9b8a60ebc96e7d65ad8c1426476605f92b1baec1a5f7ccfd3990b85521df` |
| 存档边界 | 旧档先在内存中补齐鱼鉴。已有鱼、星币、鱼篓、旧票、锁、窝料、零件、进度及原有字段沿用。未复活鱼骨仍在原钩上，复活前不计入图鉴或奖励 |

旧版没有保存每一条已售鱼的重量。升级时用现存缸鱼、篓鱼、悬鱼和最佳纪录还原能核实的最小值。遇到售出、喂养等导致历史不完整的情况，标注「已知最小」，缺值显示「—」。本版在每次钓获入账时保存重量，之后喂养或出售不会丢失纪录。

## 2　Gate 1 · 自动化与满载上界

| 命令 | 结果 | 检查内容 |
| --- | --- | --- |
| `npm run typecheck` | 通过 | TypeScript 无报错 |
| `npm run test` | 通过 | 18 个文件，264 / 264 项，含 [Zero-GC AST 审计](../tests/render.test.ts)、冻结摘要、慢摇与放线、弹道、双手、鱼鉴和迁移 |
| `npm run build` | 通过 | Vite 静态入口与离线单文件，单文件 1,072,609 字节 |
| `npm run audit:assets` | 通过 | 整个 dist 2,145,125 字节，约 2,094.8 KiB，含两种入口。上限 12,288 KiB，最大纹理 512 px |
| `npm run audit:feel` | 通过 | 800 次常规搏鱼、25 次过载测试，逐项数据见[手感记录](captures/m35/feel.json) |

### 双眼满载上界

| 星塘 | MR 绘制 / 46 | MR 三角面 / 55,000 | VR 客厅绘制 / 48 | VR 三角面 / 55,000 |
| --- | ---: | ---: | ---: | ---: |
| P1 | 40 | 50,736 | 44 | 53,756 |
| P2 | 42 | 48,168 | 46 | 51,188 |
| P3 | 42 | 49,692 | 46 | 52,712 |
| P4 | 42 | 50,608 | 46 | 53,628 |
| P5 | 40 | 47,076 | 44 | 50,096 |

[资源审计](../scripts/audit-assets.mjs)把鱼缸八个满容量鱼位、另一条最高面数渔获、双手、笔迹、鱼线、两枚浮标、面板和 60 个特效位置一起算入，连当前隐藏的网格也计入。五塘中最紧的绘制余量为 MR 4 次、VR 2 次。三角面最紧处仍有 1,244 面余量。[完整上界](captures/m35/assets.json)

- 把左电脑、中鱼缸和右圆屏的外壳合并绘制。桌台连收集终端 1,530 面，啵啵机 570 面。VR 客厅的地面和带天花板的家具场景合计两次单眼绘制。
- 左右手套各 828 面，调频仪 796 面，竿、双浮标和工作鱼线合计 940 面。糖果虚线、靶环、力表、轮轴高亮复用特效池。
- 商店和鱼鉴共用一张 512 × 512 动态画布、一块面片。四张 510 × 510 透明鱼图集由项目内鱼模型离线生成，打包进游戏，现场翻页无需渲染另一套 3D 场景。

### 搏鱼标定

| 目标 | 脚本实测 | 条件 |
| --- | --- | --- |
| 普通鱼 6～8 圈 | 6.69～7.32 圈 | 10 种 |
| 稀有和传说 8～12 圈 | 8.57～10.24 圈 | 15 种 |
| 有效搏鱼 6～12 秒 | 6.078～11.625 秒 | 从扬竿成功到可以提竿，不含咬钩等待与展示 |
| 挣扎、喘息与周期 | 挣扎 1.623～1.943 秒，喘息 2.060～2.745 秒，周期 4.000～4.368 秒 | 五塘本地鱼 |
| 黄线到红线 1.8～2.5 秒 | 1.900～1.903 秒 | 基础竿，持续过载，P3 含尖叫，P5 在正放期 |

[标定脚本](../scripts/audit-feel.mjs)分别用 72 和 90 Hz，每档鱼竿都测了无窝料、稳线球两种条件。手摇按每秒一圈，张力到 0.73 暂停。电动收线另测一组。黄线测试在 30、60、72、90、120 Hz 下各选每塘挣扎最强的一种，以每秒 2.4 圈持续收线。长时间停摇、过快导致打滑、P2 巨筷、P4 受撞和 P5 倒放会改变实战时长。

**桌面跟测**　另用基础竿在 P1 金圈钓呆王鱼。每秒一圈，张力到 0.71 停摇，降到 0.43 再收。9.91 圈、10.93 秒、39 次棘轮反馈，含停摇 0.92 秒。早期模拟鼠标在同一个阈值附近反复启停，曾耗时 15.48 秒。复测时只调整了输入节奏，未更改游戏增益。

**握持回归**　手进入距轮轴 0.28 米的范围时，摇把平滑放大至 1.28 倍。对两只手的相对位置取角度，排除竿身受力动画的影响。静止和亚毫米抖动不会自动收线或误报放线。开始或反向时积累约 1.5 毫米切向位移，小圈最多等 0.04 弧度。转稳后按帧跟随，每四分之一圈有一次棘轮、亮环脉动和左手短震。测试还覆盖每秒 0.12 圈的慢反摇。

**控线回归**　浅青、暖黄和珊瑚红以 0.48、0.78 为界。松开、停摇、松 A 后自然泄压。普通时段反摇的张力下降速度为自然放松的 1.8 倍，进度不增加。右 Grip 或 Shift 让同条件增压速度降到 42%。P5 倒放仍允许松手拉近，反摇更快。

## 3　Gate 2 · 游戏画面与性能读数

[交付记录索引](captures/m35/manifest.json)核对各套浏览器报告使用的构建摘要、原始 PNG 尺寸与文件摘要、界面状态和预算。使用 Chrome 159.0.8154.113、Playwright 和 WebGL2。桌面和手机截图单独运行，表中通过 `pondReport()` 记录截图前一刻的绘制次数与三角面。左上角的字样约每 550 毫秒刷新，物件出现和消失时可能与逐帧读数有少许差异。截图时的 FPS 也会受到编码、浏览器调度影响。稳定帧间隔单独测量，见本节末尾。

| 检查 | 结果 | 复测凭据 |
| --- | --- | --- |
| `npm run capture` | 通过 | [96 张桌面和手机截图](captures/m35/metrics.json)，离线版零外部请求，钓鱼、入缸、刷新取回和出售通过 |
| `npm run test:play` | 通过 | [从新存档开始完整试玩](captures/m35/endurance.json)，漏钩、断线、纯手摇、拖鱼、锁定、批售、升级和重载 |
| `npm run test:stereo` | 通过 | [合成双眼画面 53 组](captures/m35/synthetic-stereo.json)，原图 2304 × 1152，每眼 1152 × 1152 |
| `npm run test:audio` | 通过 | [28 组游戏总线峰值](captures/m35/audio.json)，包含静音对照 |
| `npm run test:voyage` | 通过 | [新档五塘逐笔账本](captures/m35/voyage.json)，依次攒钱签发四张票，五枚零件全部收齐 |
| `npm run test:frames` | 通过 | [独立帧间隔](captures/m35/frames.json)，覆盖持续蓄力、两台终端、购票和连续换塘 |
| 旧版离线文件升级 | 通过 | [四个来源的真实旧档](captures/m35/migration.json)，各旧版先用正常输入产生存档，换新版后保留同一浏览器来源 |

### 桌面 WebGL2 实拍

| 点击查看原图 | 绘制调用 | 三角面 | 采样 FPS |
| --- | ---: | ---: | ---: |
| [?sim=1 · 地板开塘](captures/m35/sim_floor_pond.png) | 11 | 18,336 | 60 |
| [中等力度与落点](captures/m35/sim_sling_preview.png) | 12 | 18,382 | 58 |
| [强力预览](captures/m35/sim_sling_rim_aim.png) | 12 | 18,384 | 60 |
| [出竿](captures/m35/sim_cast.png) | 13 | 18,444 | 60 |
| [池沿弹回](captures/m35/sim_sling_bounce.png) | 14 | 18,464 | 60 |
| [靠近轮轴](captures/m35/sim_reel_near.png) | 16 | 18,980 | 60 |
| [锁定轮轴](captures/m35/sim_reel_locked.png) | 16 | 18,980 | 60 |
| [分段反馈](captures/m35/sim_reel_ratchet.png) | 16 | 18,980 | 60 |
| [反摇放松](captures/m35/sim_reel_unwind.png) | 16 | 18,982 | 60 |
| [甩至眼前](captures/m35/sim_fish_catch.png) | 16 | 18,982 | 60 |
| [放入鱼缸](captures/m35/sim_aquarium.png) | 13 | 17,686 | 60 |
| [两台终端](captures/m35/desktop_reader.png) | 13 | 18,672 | 58 |
| [六条鱼与悬赏](captures/m35/desktop_market.png) | 12 | 18,666 | 60 |
| [双冠鱼鉴](captures/m35/desktop_dex.png) | 12 | 18,666 | 60 |
| [P4 空中破泡](captures/m35/sim_p4_pop.png) | 16 | 19,368 | 60 |
| [P5 反摇拉近](captures/m35/sim_p5_reverse_reel.png) | 15 | 17,228 | 60 |
| [?showcase=1 · 玩具陈列](captures/m35/showcase_assets.png) | 20 | 9,332 | 60 |

垂钓场景只有一个 Stencil 洞口。陈列室为零。五塘基础状态另见[五站实拍](captures/m35/stations.json)。

**开发服复测**　在这台 Mac 用本机回环地址单独启动 Vite HTTPS，直接访问无参数根地址。Chrome 确认安全上下文、WebGL2 和模板缓冲可用。钓鱼入缸、刷新、打开鱼鉴、查看重量、取回卖出均通过。六个分页共 31 个鱼图位置，四张图集均解码为 510 × 510。另用已购票示例档往返五塘，进入陈列室。浏览器未发出外部请求，也没报告页面错误。

### 合成双眼

| 模式 | 画面组数 | 会话峰值绘制 | 会话峰值三角面 | 透明背景检查 |
| --- | ---: | ---: | ---: | --- |
| MR | 44 | 34 | 41,204 | 保留透视区域 |
| VR 客厅 | 9 | 36 | 42,652 | 两眼零透明空洞 |

合成测试使用受控头部和手柄姿态，走真实控制器事件与 WebGL 渲染路径。检查左右眼分别有内容和视差。VR 客厅抬头看[通行证](captures/m35/synthetic_fallback_pass.png)时，天花板与房间合批，两眼顶端均已覆盖。会话峰值是这一趟实际见过的数值，静态上界把更多可能同时出现的物件也算在内。

### 经济与旧档

- **新档试玩**　纯鼠标手摇钓起「彗星泡泡鳅」，9.12 圈、9.65 秒、36 次分段反馈。其中停摇 1 次，累计 0.48 秒。整轮钓获并卖出 26 条，收入 882，支出 879，剩余 3 星币。满缸 8 条后[第九条](captures/m35/sim_ninth_fish.png)进篓。买齐 6 款诱饵，两条改装路线都升至 4 阶，4 种鱼食各实际用完 3 竿。
- **新档五塘**　使用正常游戏时钟、辅助收线和实际界面，靠钓鱼售卖攒钱买票。全程 615 秒，钓售 46 条，完成 12 单悬赏，收入 1,926，支出 1,708，返航后剩 218 星币。每站重载，最终回 P1 仍保有[五枚零件](captures/m35/voyage_five_parts.png)。此时间反映脚本操作速度。
- **迁移验证**　[复测脚本](../scripts/migration-evidence.mjs)使用隔离浏览器，不读写项目方实际存档。先在 M2 和中间原型中获取收入、缸鱼、手中鱼。再分别用 M2.5、M3 买票、存鱼、锁定并留下悬鱼。检查迁移和再保存后原字段、鱼实例、余额、票据及鱼鉴，已购 P2 可直接前往。

| 旧版来源 | 升级时星币 | 检查结果 |
| --- | ---: | --- |
| M2 | 9 | 缸鱼、手中鱼、星币、鱼种与重载一致 |
| 中间原型 | 10 | 原字段与两条实例一致，刷新后可继续操作 |
| M2.5 | 54 | 8 条后签发 P2，升级后再次扣费 0，锁与悬鱼一致 |
| M3 | 37 | 6 条后签发 P2，升级后再次扣费 0，锁与悬鱼一致，原航程保留 |

### 音效和帧间隔

[音效脚本](../scripts/audio-evidence.mjs)在离线游戏的单路最终增益端采样，无需麦克风。采样率 44,100 Hz，蓄力、出竿、碰沿、棘轮和倒轮峰值分别为 0.01506、0.04278、0.03614、0.05053、0.03171，整体峰值 0.11081，停摇到倒轮之间单独测得静音 0，静音抛竿与入水也为 0。P5 啵啵语反放逐样本匹配 23,109 点。手柄记录只证明游戏发出脉冲指令，实际强弱和声音同步需佩戴判断。

[独立帧间隔测试](../scripts/frame-evidence.mjs)在没有截图、录屏和其他浏览器测试同时运行时记录桌面 `requestAnimationFrame`。首次点击音效的同步处理单独耗时 1108.2 毫秒。这段时间未计入下方运行中帧率。另在桌面 Chrome 冷启动六次，分别让浏览器自动选择采样率、指定 44.1 kHz 和指定 48 kHz。每种条件测两次，只在测试页记录构造函数和点击处理时间。

| 测试条件 | 创建 AudioContext 耗时（毫秒） | 其他点击处理（毫秒） |
| --- | ---: | ---: |
| 跟随设备，游戏默认 | 1,316.4 / 974.6 | 12.4 / 8.0 |
| 指定 44.1 kHz | 1,002.6 / 1,022.3 | 9.4 / 13.1 |
| 指定 48 kHz | 1,471.7 / 1,100.1 | 15.0 / 9.8 |

指定采样率仍有首击延迟。正式版继续跟随设备，首次操作时解锁音频。头显端请单独记下首竿和第二竿的差别。早期打开鱼鉴时出现过一次约 633 毫秒的长帧。单独重测三次点圆屏耗时 19、22、19 毫秒，没有稳定复现。下表保留最终独立测量中的最长帧间隔。

| 场景 | 平均 FPS | P95 毫秒 | 最长毫秒 | 超 20 毫秒次数 |
| --- | ---: | ---: | ---: | ---: |
| 持续调整蓄力 | 60 | 16.8 | 16.8 | 0 |
| 首次点击啵啵机 | 59.82 | 16.8 | 33.3 | 1 |
| 鱼食 | 60 | 16.8 | 16.8 | 0 |
| 通行证 | 60 | 16.8 | 16.8 | 0 |
| 改装 | 60 | 16.7 | 16.8 | 0 |
| 商店连续切页 | 60 | 16.7 | 16.8 | 0 |
| 点击圆屏并打开鱼鉴 | 60 | 16.8 | 16.8 | 0 |
| 鱼鉴详情 | 60 | 16.8 | 16.8 | 0 |
| 鱼鉴连续切页 | 60 | 16.7 | 16.8 | 0 |
| P3 等待 | 60 | 16.8 | 16.8 | 0 |
| P3 打开通行证 | 60 | 16.7 | 16.8 | 0 |
| P3 签发 P4 票 | 60 | 16.7 | 16.8 | 0 |
| 前往 P4 | 60 | 16.8 | 16.8 | 0 |
| P4 等待 | 60 | 16.8 | 16.8 | 0 |
| P4 通行证 | 60 | 16.8 | 16.8 | 0 |
| 连续换塘 24 次 | 60 | 16.7 | 16.8 | 0 |

## 4　Gate 2 · 审图索引

[打开 175 张原图的实拍图库](captures/m35/index.html)后，可切换分组、按左右方向键翻页，也可以[选左眼或右眼放大商店](captures/m35/index.html#synthetic_cards_market)。图库在原图外显示当时的后拉距离、力度、摇把倍率、张力、分段反馈或指向手。单眼查看只改变显示裁切，绘制调用与三角面仍按原始整帧显示。

### 蓄力、手摇与放线

方向与力度共同决定落点。蓄力约 1.39 秒到顶，留约 0.32 秒平顶，随后回落，整轮 3.2 秒。头显中后拉 26 厘米最多加 55 个百分点，在满力处封顶。浮标与预览共用同一条抛物线。过猛时碰沿后约 0.23 秒弹回边缘水面。P4 按曲线与球体的首次接触判定，只有视线经过水球不会破泡。

| 动作 | 桌面实拍 | 合成双眼实拍 |
| --- | --- | --- |
| 蓄力、后弯与力表 | [糖果虚线](captures/m35/sim_sling_preview.png) · [将碰沿](captures/m35/sim_sling_rim_aim.png) | [手柄后拉](captures/m35/synthetic_feel_sling.png) |
| 释放或前甩 | [浮标离竿](captures/m35/sim_cast.png) · [轻弹](captures/m35/sim_sling_bounce.png) | [仍扣住扳机，向前短挥](captures/m35/synthetic_feel_whip.png) |
| 摇把放大和锁定 | [靠近](captures/m35/sim_reel_near.png) · [握住](captures/m35/sim_reel_locked.png) | [提示握住](captures/m35/synthetic_feel_near.png) · [静止锁定](captures/m35/synthetic_feel_locked.png) |
| 正摇、反摇与警告 | [棘轮](captures/m35/sim_reel_ratchet.png) · [黄线](captures/m35/sim_line_taut.png) · [红线](captures/m35/sim_line_danger.png) · [反摇](captures/m35/sim_reel_unwind.png) | [首圈四次反馈](captures/m35/synthetic_feel_ratchet.png) · [放线中](captures/m35/synthetic_feel_unwind.png) |
| 空中目标 | [瞄球](captures/m35/sim_p4_target.png) · [破泡](captures/m35/sim_p4_pop.png) · [弹开烤面包机](captures/m35/sim_p4_boop.png) | [仰投](captures/m35/synthetic_tour_aim.png) · [击退](captures/m35/synthetic_tour_boop.png) |
| 提竿、左手摘鱼、入缸 | [挂到面前](captures/m35/sim_fish_catch.png) · [近看](captures/m35/sim_fish_close.png) · [入缸](captures/m35/sim_aquarium.png) | [提起](captures/m35/synthetic_projection_pop.png) · [抓住](captures/m35/synthetic_projection_held.png) · [入缸](captures/m35/synthetic_projection_tank.png) |

**放线复测**　[实际滚轮输入测试](../scripts/fishing-evidence.mjs)在鱼线进入红区后反向滚动，张力由 0.907 降至 0。自引擎识别倒轮的首帧到鱼线恢复浅青下垂，收线进度保持 44.63%。[查看放线原图及当帧读数](captures/m35/index.html#sim_reel_unwind)。

### 啵啵商店与宇宙鱼鉴

界面审图使用同一份可复现的六条鱼示例档，便于比较各端的双冠、词缀、锁、鱼缸、鱼篓和悬赏。下表手机画面为 390 × 844，另在 320 × 568 验证终端点击、六个鱼鉴分页与无横向溢出。桌面按 T 摆台、K 开店、J 看鱼鉴。右圆屏和左电脑也能直接点。

| 画面 | 桌面 | 手机 | 合成双眼 |
| --- | --- | --- | --- |
| 水族台两侧的实体终端 | [桌面](captures/m35/desktop_reader.png) | [手机](captures/m35/mobile_reader.png) | [双眼](captures/m35/synthetic_cards_desk.png) |
| 卖鱼与悬赏 | [桌面](captures/m35/desktop_market.png) | [手机](captures/m35/mobile_market.png) | [双眼](captures/m35/synthetic_cards_market.png) |
| 四种特殊鱼食 | [桌面](captures/m35/desktop_food.png) | [手机](captures/m35/mobile_food.png) | [双眼](captures/m35/synthetic_cards_food.png) |
| 六款诱饵 | [桌面](captures/m35/desktop_lures.png) | [手机](captures/m35/mobile_lures.png) | [双眼](captures/m35/synthetic_cards_lures.png) |
| 星际通行证 | [桌面](captures/m35/desktop_pass.png) | [手机](captures/m35/mobile_pass.png) | [双眼](captures/m35/synthetic_cards_pass.png) |
| 装备改装 | [桌面](captures/m35/desktop_gear.png) | [手机](captures/m35/mobile_gear.png) | [双眼](captures/m35/synthetic_cards_gear.png) |
| 鱼鉴双冠与词缀 | [桌面](captures/m35/desktop_dex.png) | [手机](captures/m35/mobile_dex.png) | [双眼](captures/m35/synthetic_cards_dex.png) |
| 详情卡与重量纪录 | [桌面](captures/m35/desktop_entry.png) | [手机](captures/m35/mobile_entry.png) | [双眼](captures/m35/synthetic_cards_entry.png) |
| 未发现鱼与线索 | [桌面](captures/m35/desktop_silhouettes.png) | [手机](captures/m35/mobile_silhouettes.png) | [双眼](captures/m35/synthetic_cards_silhouettes.png) |
| 六种星际奇物 | [桌面](captures/m35/desktop_oddities.png) | [手机](captures/m35/mobile_oddities.png) | [双眼](captures/m35/synthetic_cards_oddities.png) |

![左啵啵机、中水族箱、右宇宙鱼鉴](captures/m35/desktop_reader.png)

右手[指啵啵机](captures/m35/synthetic_cards_right_bot.png)或[指鱼鉴屏](captures/m35/synthetic_cards_right_reader.png)时，钓竿切为同款手套。左右手各自检测指向。指尖碰触、最近移动和最近操作用于确定高亮，扣扳机按当前那只手的射线取目标。触碰后需移开才能再次触发。另见[右手戳屏](captures/m35/synthetic_cards_right_poke.png)和[关屏回竿](captures/m35/synthetic_cards_rod_return.png)。

卖鱼使用鱼图和角标，点星币价格单卖。锁定的鱼不能批售，批量出售要确认。鱼食为快咬粉 25、稳线球 35、大鱼粮 50、闪光屑 70 星币。鱼鉴收录 25 种本塘鱼与 6 种奇物，支持后续增加分页。切换星塘后已解锁鱼种、双冠和词缀继续保留。

## 5　文件、复测和边界

| 模块 | 本阶段涉及的文件 |
| --- | --- |
| 操作与版本记录 | [README.md](../README.md)、[项目索引](README.md)、[本次试玩手册](M3_5_试玩手册.html)、[Quest 清单](QUEST_3S_M3_5.md)、本验收单、[M3 离线留档](milestones/M3/星塘开洞.html)、[M3 验收单](M3_ACCEPTANCE.md)、[旧手册](M3_试玩手册.html)与[旧清单](QUEST_3S_M3.md)中的历史状态和版本链接 |
| 入口与构建 | `index.html`、`package.json`、`vite.config.ts`、`src/main.ts` |
| 类型和存档 | `src/types/{contracts-shop,contracts-m35}.ts`，`src/core/SaveStorage.ts` |
| 核心交互 | `src/core/{WebXRSessionManager,XRFishingInput,PerfBudgetHUD}.ts`，`src/sim/{DesktopMRSimulator,LivingRoom}.ts`，`src/spatial/{DrawGuide,Drawing}.ts` |
| 玩法 | `src/gameplay/{Slingshot,FishingLoopEngine,FishingSession,Angling,PondGimmicks,BoopMart,CollectionBook,WorkshopManager}.ts` |
| 模型、材质与声音 | `src/assets/{BoopBot,DeskAquarium,DeskPreview,FishingRig,Handheld}.ts`，`src/shaders/{ComicBubblePopFX,ToyFlatCelShader}.ts`，`src/audio/ToyComedyAudioSynth.ts` |
| 桌面和空间界面 | `src/interface/{DesktopFishingUI,SpatialMart,SpatialUI,WorkshopIcons,WorldHints}.ts`、`cards.css`、`fishing.css`、`fish-0.webp` 至 `fish-3.webp` |
| 测试 | `tests/{m35-feel,m35-slingshot,m35-collection,xr-fishing,fishing,m25-fishing,voyage,world-rules}.test.ts` |
| 工具和证据 | `scripts/{audit-assets,audit-feel,check-m35,bake-icons,capture,endurance,play-voyage}.mjs` 与 `scripts/{audio,fishing,frame,m35,migration,stereo,world}-evidence.mjs`。本次原图、视频和记录位于 [captures/m35](captures/m35/)，[本地图册](captures/m35/index.html)从同目录下的 gallery.js 读取文件与帧数据 |

按 [README 复测顺序](../README.md#工程与复测)完成构建、资源与手感审计，再运行浏览器脚本和四版迁移。最后运行 `npm run audit:evidence`，核对构建、报告与截图。录屏为桌面模拟器实录，使用示例存档便于演示双冠和图标页，叠加点击提示。手册支持章节跳转、同页三种设备画面对照和本地导出佩戴反馈。

**仍需真机确认**　左右手实际可触距离、震动和棘轮音同步、自然前挥是否误发、久摇疲劳、小字可读性、头显透视与 72 / 90 Hz 持续帧率均留在 [Quest 3S 清单](QUEST_3S_M3_5.md)。是否能取到真实食指关节由设备与浏览器决定，没有关节数据时用手柄前端戳屏。桌面离线地址和头显 HTTPS 地址可能各有一份存档，续档时保留原来源。项目方确认本阶段后再讨论 M4。
