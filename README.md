# 星塘开洞 · Cosmic Pond MR

**M2 试玩版 · 蘑菇星湖**　[打开单文件桌面版](dist/星塘开洞.html)　[Quest 3S 验收步骤](docs/QUEST_3S_M2.md)　[M2 交付验收单](docs/M2_ACCEPTANCE.md)

双击 `dist/星塘开洞.html`，用支持 WebGL2 的浏览器打开。第一竿可以只用空格。**按住再松开抛竿，看到 BOOP! 按一下扬竿，看到 YOINK! 长按收线**。等鱼跃出塘口，点鱼或按 G 拿到手里。选「入缸」留下它，或交给啵啵机换星币。

![鱼从蘑菇星湖跃出](docs/captures/sim_fish_catch.png)

## 桌面操作

| 想做什么 | 操作 |
| --- | --- |
| 画塘 | 左键拖出接近闭合的圈，松开移塘。按 Esc 可取消笔画。`-` 或 `=` 微调半径。 |
| 抛到指定位置 | 点击水面。也可按住黄色按钮或空格蓄力，松开会自动瞄准。点右上角扬声器可切换音效。 |
| 扬竿与收线 | 浮标下沉时按空格、点击水面或上划。上钩后，按住空格、A 或屏幕按钮电动收线。也能滚动滚轮，或在画面中心、右手轮轴附近拖动转圈。 |
| 控线 | 张力变红时慢摇或松手，按住 Shift 稳竿。`B` 收空钩，下一次抛竿重新开始。改装台可选「扬竿后自动收线」。 |
| 抓鱼 | 点鱼或按 `G` 抓起，再按放下。拖动旋转，滚轮缩放，方向键也能转。直接从地板把鱼拖到鱼缸或啵啵机即可交鱼。 |
| 存鱼与结算 | `F` 入缸，`S` 交给啵啵机换星币。没有水族台时会自动摆台。可在缸中或改装台内点鱼取出再玩。满缸时第九条留在手边，可结算。 |
| 水族台 | 点「水族台」或按 `D`，在腰高处画小圈。按 `T` 或点「移到面前」快捷摆台。点「收起」隐藏，鱼仍保留。 |
| 改装 | 点右上角星币、台座彩钮，或按 `E`。钓竿、调频仪各有四档，六种诱饵解锁后可免费换用。升级提示写明下一级的价格和效果。 |
| 观察 | 右键拖动或按住 Shift 拖动，滚轮缩放。`V` 切换俯视，`H` 切换工具显示，`R` 恢复默认场景。点「玩具陈列」近看基础资产。 |

![水族箱与啵啵机](docs/captures/sim_aquarium.png)

## 在 Quest 3S 上打开

1. 电脑和头显使用可互通的同一局域网。Mac 双击 [start-dev.command](start-dev.command)，Windows 双击 [start-dev.cmd](start-dev.cmd)。保留终端窗口。
2. 在头显浏览器打开终端打印的 **Quest 3S** HTTPS 根地址，点「进入 MR 开塘」。`?sim=1` 强制桌面预览。自签开发证书是否允许沉浸访问取决于设备环境。
3. 按住左扳机向地板画圈。用右扳机蓄力，轻甩松开。咬钩时右手轻抬，按住 A 收线。用左侧握键抓鱼，按 X 快速摆台，在缸口松开左手。
4. 详细控制、核验项目和记录栏见 [Quest 3S 验收清单](docs/QUEST_3S_M2.md)。结束后在电脑终端按 Ctrl+C 停止服务。

## 存档和范围

- 游戏在当前浏览器的 localStorage 中保存星币、装备、诱饵、水族箱和一条待安置的鱼。无需注册。不同设备、协议、端口、浏览器及本地文件地址可能各用一份进度。存储被禁用时只在本次页面内保留。
- R 仅重置场景。需清空进度时，在改装台先选「重置存档」，再选「确认清空」。只会删除本游戏的两项存档。未确认时关闭面板即可取消。
- 当前可钓蘑菇星湖的五种鱼。陈列室中的其他样品仅供看造型。M3 等待真机验收后再做。
- [上一版 M1 单文件](docs/milestones/M1/星塘开洞.html) 和 [M0 + M1 交付记录](docs/M0_M1_ACCEPTANCE.md) 已存档。

## 工程与复测

当前 Mac 已准备好依赖。终端没有全局 npm 时，在本项目根目录执行 `export PATH="$PWD/.local/bin:$PATH"`。新检出环境使用 Node.js 22.12 以上兼容版本及其 npm，先执行 `npm ci`。

```sh
npm run dev
```

根地址按设备选择 MR、VR 客厅或桌面，`?sim=1` 强制模拟器，`?showcase=1` 查看陈列。构建生成静态服务入口 `dist/index.html` 和可直接打开的 `dist/星塘开洞.html`。

```sh
npm run typecheck && npm run test && npm run build && npm run audit:assets
npm run capture
npm run test:play
npm run test:stereo
npm run test:audio
```

`capture` 使用本机 Chrome 或 Chromium，可用 `CHROME_PATH` 指定。脚本检查回环 HTTPS 握手，并在独立临时浏览器环境中通过键鼠实拍 WebGL2。长测 `test:play` 从空存档开始，手摇断线、钓满八条、验证第九条、取鱼结算、反复抛竿赚取全套改装和鱼饵。长测耗时随渔获而变。`test:stereo` 在桌面 Chrome 注入合成头部、双眼和手柄姿态，使用实际 WebGL2 渲染器检查两种 XR 图层和 VR 回退，输出[模拟记录](docs/captures/synthetic-stereo.json)。`test:audio` 在离线版的游戏总输出并联分析器，验证用户操作解锁、各阶段有声、静音及恢复，输出[音效峰值](docs/captures/audio.json)。这些脚本只在回环地址上启动临时服务。

[指导文档](docs/README.md)　[契约冻结清单](docs/M0_FREEZE_MANIFEST.md)　[实拍读数](docs/captures/metrics.json)　[连续试玩记录](docs/captures/endurance.json)
