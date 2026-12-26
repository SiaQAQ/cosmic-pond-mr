# 《星塘开洞 / Cosmic Pond MR》质量控制标准、工程红线与 M0→M4 实施步骤手册

> **文档角色**：本项目最高工程质量红线与多 Agent 协同交付手册。所有承接阶段施工的执行 Agent 在编码、自测与提审时，必须 100% 遵守本手册条款。

---

## 一、三方治理架构与研发门禁流水线

延续经过验证的 **「老板（终审拍板）+ 总设计师/总控官（设计冻结与把关）+ 执行 Agent（按里程碑施工）」** 分级模式：

```mermaid
flowchart TD
    A["总控派单 复制对应阶段施工令与冻结契约哈希"] --> B["执行 Agent 按目录边界实现功能"]
    B --> C["Gate 1 自动化静态门禁 typecheck test ZeroGC build audit"]
    C -->|失败| B
    C -->|全绿| D["Gate 2 Playwright 无头 WebGL2 实拍 sim 与 showcase 截图"]
    D -->|画风跑偏或超预算| B
    D -->|通过| E["提交标准交付验收单附截图与性能读数"]
    E --> F{"总控审图与源码复核"}
    F -->|打回附缺陷单| B
    F -->|准予放行| G["部署局域网 HTTPS 或 GitHub Pages"]
    G --> H["Gate 3 老板佩戴 Quest 3S MR 真机验收"]
    H -->|手感或视觉微调| I["转译定向修复单"]
    I --> B
    H -->|验收通过| J["放行下一里程碑"]
```

---

## 二、Quest 3S WebXR MR 硬性性能红线（Hard Budgets）

Meta Quest 3S（Snapdragon XR2 Gen 2 + Meta Quest Browser）运行 `immersive-ar` 彩色透视 + 单通道 Stencil 地板立体鱼塘世界，必须严守以下硬指标：

| 指标 | MR 地板开塘常规上限 | 终极澡堂 Boss 互动上限 | 检测方式 |
| :--- | :---: | :---: | :--- |
| **目标帧率** | 稳定 **72 / 90 FPS** | 稳定 **72 / 90 FPS** | 真机实测 + 桌面 HUD |
| **DrawCalls（每帧）** | **≤ 50** | **≤ 60** | `renderer.info.render.calls` |
| **同屏三角面数** | **≤ 55,000** | **≤ 70,000** | `renderer.info.render.triangles` |
| **同屏 Stencil 地板鱼塘** | **最多 1 个**（新画圆圈平滑替换旧池塘）+ 1 个无 Stencil 桌面水族箱 | 同左 | 场景节点审计 |
| **总静态资源体积** | 全部静态资产 ≤ **12 MiB**（支持零外部模型/音频纯程序化运行） | 同左 | `npm run audit:assets` |
| **单张纹理分辨率** | 纸纹噪点 / 气泡 Atlas ≤ **512²**，严禁 2K 写实 PBR 贴图 | 同左 | `npm run audit:assets` |

### 6 条不可逾越的工程禁令
1. **禁止引入重型物理引擎**：严禁引入 Ammo.js、Rapier、Cannon-es 等 WASM/JS 物理引擎；鱼线采用 12 节点预分配 `Float32Array` 解析悬链线/阻尼弹性模型，怪鱼跃出弹跳、漂浮水泡、烤面包机、肥皂泡全部采用轻量解析运动学 + 对象池 `InstancedMesh`。
2. **禁止全屏后处理 Pass 与实时阴影**：严禁挂 `EffectComposer`、`UnrealBloomPass`、`OutlinePass` 或任何 `castShadow = true` 实时阴影灯；全部玩具风赛璐珞、同色系柔边、清澈卡通水面与气泡高光必须在单 Pass Shader 内完成。
3. **强制 Zero-GC 渲染循环**：`setAnimationLoop` 与所有每帧 `update()` 回调内严禁出现 `new THREE.Vector3/Matrix4/Color/Quaternion` 或临时对象/数组分配；**必须落地 `tests/render.test.ts` 进行全 `src/` TypeScript AST Zero-GC 自动静态审计**。
4. **单通道 Stencil MR 透明合成铁律**：初始化 `WebGLRenderer({ alpha: true, stencil: true, antialias: true })`；MR 透视模式下强制 `scene.background = null` 且 `clearAlpha = 0`；地板鱼塘必须走单遍 `renderOrder`（`1` 地板遮罩写 Stencil → `2` 洞内立体微缩鱼塘 `EqualStencilFunc` → `3` 淡彩洞环与前景手套/钓竿/跃出客厅的活鱼）。
5. **严禁强制房间扫描才能开塘**：WebXR `plane-detection` 仅作为 0.20m 内软吸附增强项；无扫描数据或未命中区域 **100% 自动回落至 `local-floor`（`y = 0`）或桌面默认高度并顺利开洞，绝不向玩家报“平面无效”**！
6. **Web Audio 必须在首次点击手势内解锁**：`AudioContext.resume()` 必须绑定至「进入 MR 开塘 / 开始试玩」按钮点击回调，杜绝 Quest Browser 静音拦截。

---

## 三、三层质量门禁标准（含清爽玩具风一票否决项）

### Gate 1：自动化工程门禁（全部 0 报错方可提审）
- `npm run typecheck`：`tsc --noEmit`（`strict: true` + `noUncheckedIndexedAccess: true`）0 报错；
- `npm run test`：Vitest 全量通过（覆盖：双平面画圈拟合与容错、地板/桌面语义判定、抛竿与张力状态机、6 池塘喜剧物理机制、时光倒流反向收线、36 种图鉴收集与金冠/词缀、存档损坏回退、**Zero-GC AST 审计**、**`contracts.ts` SHA-256 防篡改校验**）；
- `npm run build`：Vite 生产构建通过，零循环依赖警告，可直接部署静态页（GitHub Pages / Cloudflare Pages）；
- `npm run audit:assets`：资源体积、纹理尺寸、面数与 DrawCall 静态规范全部 `PASS`。

### Gate 2：Playwright 无头真渲染肉眼审美门禁
执行 Agent 每次提审前必须运行 `npm run capture`，输出以下高清 WebGL2 实拍截图（附带左上角实时 `DrawCalls / Triangles / FPS` 预算 HUD）：
- `?sim=1` 桌面 MR 客厅模拟器（明亮木地板背景）：① 地板画圈开出立体蘑菇星湖/拉面池俯视图；② 怪鱼跃出洞口悬浮在客厅上空特写；③ 桌面水族箱与「啵啵机」联动图；
- `?showcase=1` 资产检视室：手套、玩具钓竿、星球调频仪、多款程序化呆萌外星鱼近景平铺图。

> [!WARNING]
> **总控官审美一票否决项（命中任意一条立即打回！）**：
> 1. 出现**生硬粗黑漫画描边**或**写实脏污/裂纹/锈迹纹理**；
> 2. 地板切口是一块**挡住视线的绿色旋涡平面贴片**，而不是清澈透明、能看进数米深水底的立体微缩鱼塘世界；
> 3. 整体像**油腻打蜡塑料球**或阴影出现**死黑一片**（失去清爽马卡龙奶油潮玩哑光质感）；
> 4. 手部出现**裸露写实皮肤或手臂**（必须齐腕薄荷奶油手套收口）；
> 5. 角色出现明显山寨《瑞克与莫蒂》的锯齿星形瞳孔、毒液绿黏液口水或脏乱车库元素。

### Gate 3：Quest 3S 真机验收清单（老板佩戴实测）
- 局域网 HTTPS 或 GitHub Pages 一键进入 `immersive-ar` 彩色透视；
- 站姿或坐姿不弯腰，左手遥控器指向地板 10 秒内画圈开出立体鱼塘，绕着洞口走动双目立体视差自然无穿帮；
- 右手轻甩抛竿不偏不歪，咬钩震动清脆，左手靠近自动吸附摇轮 & 舒适电动收线都丝滑顺手；
- 拉出的外星怪鱼破水蹦进真实客厅扑腾吐槽，左手可实抓凑近眼前看并丢进茶几上的桌面水族箱；
- 切换 6 大星塘瞬切顺滑、全程 72/90 FPS 无卡顿无眩晕。

---

## 四、M0 → M4 五阶段详细实施步骤与交付清单

| 阶段 | 执行步骤拆解 | 关键产物与 Gate 检查点 |
| :--- | :--- | :--- |
| **M0 · 独立建仓与契约冻结** | 1. 新建独立工程目录 `cosmic-pond-mr/`（与 `rift-quarry` 零耦合）；<br>2. 搭建 Vite + TS(`strict`) + Three.js(`~0.180`) + Vitest + `@vitejs/plugin-basic-ssl` + `playwright-core` 脚手架与 `start-dev.cmd`；<br>3. 将本套总控文档与 `references/` 拷入 `docs/`；<br>4. 基于 `04_frozen_contracts_draft.ts` 补全全部 36 种离谱鱼与杂物清单，落盘至 `src/types/contracts.ts`，计算并写入 `docs/M0_FREEZE_MANIFEST.md` 的 SHA-256 校验值；<br>5. 编写 `scripts/audit-assets.mjs`、`scripts/capture.mjs` 与 `tests/render.test.ts`（Zero-GC AST 审计 + 契约哈希测试）。 | Gate 1 全绿，契约冻结生效。 |
| **M1 · 清爽玩具风定调、MR 地板立体开塘与首塘原型** | 1. 落地 `ToyFlatCelShader`、`StylizedPondWaterShader`、`PastelPortalRimShader` 与单通道 `StencilPondWindow`；<br>2. 实现 `FloorDeskCircleRecognizer`（远距射线零弯腰画圈，地板开立体池塘 + 桌面生成水族箱底座，永不报平面无效）；<br>3. 构建程序化玩具风基础资产：**全指齐腕薄荷奶油手套**、**糖果玩具钓竿**、**迷你星球调频仪**、**首批 6 种程序化呆萌外星鱼**与**池塘 1（蘑菇星湖）完整立体水底世界**；<br>4. 落地 `?sim=1`（明亮木地板模拟客厅，支持键鼠画圈开塘、调换洞口大小与视角俯瞰）与 `?showcase=1` 资产检视室。 | **画风定生死关！** 通过 Gate 1 + Gate 2 Playwright 审图（严查无黑边、清爽玩具质感、地板立体通透视差、DrawCall ≤ 50），并在 Quest 3S 真机首测地板开洞！ |
| **M2 · 爽快钓鱼手感、客厅实抓怪鱼与桌面水族箱闭环** | 1. 实现 `IFishingEngine`（软磁精准抛竿、12 节点动态鱼线、浮标咬钩与扬竿 `BOOP! / YOINK!`、左手靠近自动吸附手摇轮 + 右摇杆/A 键舒适电动收线双模式、张力曲线）；<br>2. 实现怪鱼破洞跃出过渡（`stencilFunc` 自动释放进入客厅前景层）、落地 Q 弹扑腾动画、**左手实抓活鱼凑眼前 360° 赏玩并扔进桌面水族箱或交给「啵啵机」结算**；<br>3. 落地「啵啵机 / BoopBot」表情动画与毒舌短句气泡、桌面活鱼水族箱（最多 8 条游动）、4 阶双轨改装转盘与 6 种奇葩诱饵；<br>4. 实现纯 Web Audio `ToyComedyAudioSynth`（气泡开洞、滑音哨抛竿、棘轮哒哒、橡皮鸭捏响、软萌外星嘟囔语音）与手柄分层震动。 | 在 Quest 3S 与 `?sim=1` 完整爽玩蘑菇星湖 + 客厅抓鱼 + 桌面水族箱全闭环，确认零挫败、极度上头！ |
| **M3 · 一键切塘动画与 5 大无厘头星际池塘机制全通** | 1. 实现 `PondMorphTransition`（0.45s Q 弹微缩池塘原地切换动画，不切黑屏、全程稳在 MR 客厅）；<br>2. 补齐池塘 2～5 的立体微缩世界与专属喜剧机制：**拉面浓汤池**（热泡喷泉 + 天降巨筷拔河）、**惊恐太阳芝士湾**（太阳惊呼木头人张力控线）、**失重水泡月球坑**（水球飘出地板进客厅半空垂钓 + 左手啵啵轻弹波弹开烤面包机）、**时光倒流复古池**（间歇倒放 `<< REWIND` 反向收线 + 鱼骨逆生长复活）；<br>3. 补全前 5 塘 25 种怪鱼 + 6 种跨星系乱入奇葩杂物（烤面包机/条纹袜/尖叫鸡/迷你平行钓鱼人等）与金冠/性格词缀系统。 | 逐一通过 5 大星塘单测与 Playwright 实拍，严守 MR DrawCall ≤ 50 / Triangles ≤ 55,000 红线，Zero-GC 零警告。 |
| **M4 · 终极大黄鸭澡堂 Boss 池、鱼鉴收藏与线上自动部署** | 1. 落地集齐 5 零件解锁的**池塘 6（云端大黄鸭澡堂海）与小海怪「咕噜波 / Gloopo」三阶段 MR 客厅喜剧互动战**（钓竿拍回肥皂泡 → 甩钩三轮拔河宇宙金浴缸塞 → 彩虹泡泡与呆鱼烟花喷满客厅 → 咕噜波变小常驻桌面水族箱顶）；<br>2. 落地翻页《宇宙离谱鱼鉴》（未发现显示剪影与获取线索、金冠/词缀盖章）与通关后**无尽奇遇鱼塘模式**；<br>3. 打磨 15 秒零文字压力的新手引导提示，并配置 `.github/workflows/deploy.yml` 自动发布至 GitHub Pages。 | 全流程 60～90 分钟主线通关验收、Quest 3S 真机最终拍板、公网 HTTPS 分享即玩！ |

---

## 五、执行 Agent 每次提审必交的《标准交付验收单》模板

```markdown
### 【M? 阶段标准交付验收单】
1. **契约核验**：`src/types/contracts.ts` SHA-256 = `<hash>`（与 M0_FREEZE_MANIFEST 一致：是/否）
2. **Gate 1 自动化门禁结果**：
   - `npm run typecheck`：PASS (0 errors)
   - `npm run test`：PASS (X/X tests, 含 Zero-GC AST 审计)
   - `npm run build`：PASS
   - `npm run audit:assets`：PASS (总资源 X KiB / 最大纹理 X px)
3. **Gate 2 性能 HUD 实测读数（Playwright 无头 WebGL2）**：
   - `?sim=1` 地板开塘常规状态：`DrawCalls = X / 50`，`Triangles = X / 55,000`
   - `?showcase=1` 资产检视状态：`DrawCalls = X`，`Triangles = X`
4. **Gate 2 审定截图清单**：附上 `sim_floor_pond.png`、`sim_fish_catch.png`、`showcase_assets.png` 等实拍图路径
5. **本阶段新增/修改文件列表与已知边界说明**：...
```
