# 《星塘开洞》M0 + M1 标准交付验收单

**工程门禁和桌面实拍自检已通过。待总控审图、Quest 3S 佩戴实测后再放行 M2。**

[直接打开桌面版](milestones/M1/星塘开洞.html) · [启动和操作](milestones/M1/README.md) · [原始测量记录](milestones/M1/captures/metrics.json)

![蘑菇星湖全景](milestones/M1/captures/sim_floor_pond.png)

## 1. 契约核验

[核心契约](../src/types/contracts.ts) 的 SHA-256 与[冻结清单](M0_FREEZE_MANIFEST.md)一致。

```text
eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f
```

草案原文保留，补齐 30 种星塘鱼和 6 种跨塘奇物。原案未逐项给出的名称、短评、数值和第六塘传说鱼由本轮补全。六塘物种表已经冻结，当前可进入的场景只有蘑菇星湖。

## 2. Gate 1 自动化门禁

| 命令 | 结果 | 检查内容 |
| --- | --- | --- |
| `npm run typecheck` | PASS | TypeScript 5.9.3，strict、noUncheckedIndexedAccess，0 错误 |
| `npm run test` | PASS | 6 个测试文件，48/48。包括 SHA-256、36 种分类、长轨迹和缺口、地板和桌面、XR 事件模拟、几何预算、Stencil、逐帧 AST 分析 |
| `npm run build` | PASS | Vite 7.3.8 生产构建，含独立离线入口，无循环依赖警告 |
| `npm run audit:assets` | PASS | 两种发行入口合计 1,102,223 字节，约 1,076.4 KiB，最大纹理 256 × 256 |

| 单件或场景 | 三角面数 | 上限 |
| --- | ---: | ---: |
| 左手套、右手套 | 每只 764 | 850 |
| 调频仪与星球 | 796 | 800 |
| 糖果钓竿与浮标 | 940 | 950 |
| 六鱼及一件奇物 | 382–548 | 每只 550 |
| 蘑菇星湖，含鱼群、遮罩和洞环 | 14,010 | 16,000 |
| 水族台预览 | 1,112 | 1,800 |

静态估算覆盖全长轨迹、双手、鱼塘、水族台和两个眼睛，未扣除视锥剔除。MR 为 **44 次绘制、39,316 三角面**，含模拟客厅的 VR 回退为 **48 次绘制、43,200 三角面**。上限为 50 次、55,000 面。该结果不含设备帧率。AST 检查遍历项目源码的动画入口、update 与可解析的项目内调用，不能代替头显运行时的内存剖析。

## 3. Gate 2 WebGL2 实拍

Playwright 驱动无头 Chrome 159.0.8154.113，1600 × 960，开启 WebGL2 和 Stencil。脚本用连续指针事件画圈，检查重定位后的圆心和半径、桌面预览、陈列室放大还原和独立文件往返。回环 HTTPS 握手通过。未连接头显，未公开发布。

| 实拍图 | 绘制次数 | 三角面数 | 桌面 FPS |
| --- | ---: | ---: | ---: |
| [画圈过程](milestones/M1/captures/sim_drawing.png) | 22 | 19,446 | 60 |
| [地板全景](milestones/M1/captures/sim_floor_pond.png) | 20 | 19,216 | 60 |
| [俯视水底](milestones/M1/captures/sim_underwater.png) | 14 | 15,952 | 60 |
| [旋转侧视](milestones/M1/captures/sim_side.png) | 14 | 15,952 | 60 |
| [水族台预览](milestones/M1/captures/sim_desk_preview.png) | 19 | 18,624 | 60 |
| [六鱼和双手装备](milestones/M1/captures/showcase_assets.png) | 20 | 9,312 | 60 |
| [歪皇冠长脚呆王鱼](milestones/M1/captures/showcase_king.png) | 2 | 908 | 60 |
| [粉色烤面包机](milestones/M1/captures/showcase_toaster.png) | 2 | 932 | 60 |

实拍流程中模拟器绘制峰值 22 次，面数峰值 19,454。画圈时只有一个池塘。俯视时收起双手，侧视使用 H 隐藏双手，水族台模式收起右竿。屏幕 HUD 的 DC、TRI 对应当前帧，绘制读数取自 Three.js 的 renderer.info.render。桌面 60 FPS 与 Quest 3S 的 72 / 90 FPS 目标分开验收。

## 4. 审图记录

- 对照[客厅基准](references/01_mr_floor_pond_benchmark.jpg)和[世界设定板](references/02_alien_ponds_worlds_sheet.jpg)，全景、侧视和俯视中可辨认不同高度的波点蘑菇岛、鱼、珊瑚和水底。池壁深 2.2 米，环宽 5.2 厘米。仅一次 scene 渲染，遮罩、池内、洞沿依次使用 renderOrder 1、2、3。
- 首次实拍后调远了手持道具，修正水族台构图与右竿穿插。鱼和手套的圆形部位在单次绘制中按视线计算曲面和深度，近看可见平滑轮廓。没有实时阴影、粗黑反面描边、写实污渍或裸露前臂。
- 蘑菇星湖中有本塘五种鱼。为满足六鱼检视，另提供溏心温泉拉面大鳗的模型预览。粉色烤面包机在「乱入奇物」单独展示。

## 5. 文件与边界

| 目录 | 本轮新增内容 |
| --- | --- |
| 根目录 | 独立 Git 仓库、包清单与锁、Vite 和 TypeScript 配置、入口页面、图标、Mac 与 Windows 启动脚本、操作说明 |
| `docs/` | 原始五份 Markdown、契约草案、两张参考图、冻结清单、验收单、实拍和 JSON。原资料的 reference 目录按文档链接复制为 references |
| `src/types/`、`src/core/`、`src/audio/` | 契约、XR 会话与手柄桥接、性能 HUD、用户手势解锁的开塘音效和轻震 |
| `src/spatial/`、`src/shaders/` | 双平面识别、射线、轨迹、单池移动与开启、玩具着色、水、池壁、光柱、气泡和洞环 |
| `src/assets/`、`src/sim/`、`src/main.ts`、`src/style.css` | 程序化几何、鱼和装备、桌面底座、模拟客厅、陈列室、交互和界面 |
| `scripts/`、`tests/` | 构建单文件、资产审计、Playwright 捕获、契约和渲染等六组测试 |

本轮按阶段一施工。钓竿和浮标供检视，尚未实装咬钩、收线、实抓入缸、啵啵机、养成和后续池塘。桌面底座的三个按钮只展示造型。Windows 启动脚本未在 Windows 上运行。

## 6. Gate 3 真机首测记录

以下条目均待佩戴 Quest 3S 验证。用[启动说明](milestones/M1/README.md)打开 HTTPS 根入口，记录浏览器版本、姿势、平均帧率、峰值以及任何异常的复现步骤。

- [ ] 进入彩色透视，真实房间保留，虚拟客厅隐藏，双眼均可见手套和道具。
- [ ] 站姿和坐姿各在 10 秒内完成地板画圈，未扫描区域仍可用。
- [ ] 绕塘观察、低头近看、大小圈交替重画。池壁不漏底，边缘稳定，始终只有一个切口。
- [ ] 实体桌面和侧握虚拟桌面都能放置底座，池塘仍保留。
- [ ] 核对开塘声音、轻震，退出后读取会话数据。绘制不超过 50 次，三角面不超过 55,000，实测 72 或 90 FPS 的稳定性另记。
