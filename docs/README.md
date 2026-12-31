# 《星塘开洞 / Cosmic Pond MR》项目总控方案包

**M3.6 体感精修与聚焦模式**　[施工单](08_m36_tactile_physics_focus_order.md)　[试玩手册](M3_6_试玩手册.html)　[标准交付验收单](M3_6_ACCEPTANCE.md)　[Quest 3S 实测清单](QUEST_3S_M3_6.md)　[实拍图库](captures/m36/index.html)

**M3.5 交互手感与界面重塑**　[单文件留档](milestones/M3.5/星塘开洞.html)　[施工单](07_m35_feel_slingshot_dex_order.md)　[试玩手册](M3_5_试玩手册.html)　[标准交付验收单](M3_5_ACCEPTANCE.md)　[Quest 3S 实测清单](QUEST_3S_M3_5.md)　[M3 已验收留档](milestones/M3/星塘开洞.html)

> **产品定位**：面向 Meta Quest 3S（主打 `immersive-ar` 彩色透视 MR，兼顾桌面 `?sim=1` 与无透视设备自动回退）的**清爽玩具风无厘头星际画圈钓鱼 MR 游戏**。  
> **核心一句话**：**在自家客厅地板随手画一个圈，直接把地板“剪开”成一片清澈立体的外星微缩鱼塘世界——不用跳进什么穿越门，就在自己家里拨动星际调频仪切换 6 大离谱星球鱼塘，把长脚戴皇冠的外星呆鱼直接从地板洞里钓飞进客厅！**  
> **与 `rift-quarry` 关系**：完全独立的新项目蓝图，延用并升级了经过真机验证的 WebXR MR 单通道 Stencil 空间开洞、Zero-GC 渲染架构与三层 QA 门禁，**绝不修改或耦合 `rift-quarry` 任何代码**。

---

## 一、文件夹内容导航（直接交给执行 Agent 使用）

| 文件 / 目录 | 角色说明 | 使用时机 |
| :--- | :--- | :--- |
| `01_master_design_document.md` | **总控玩法设计书**：MR 地板开塘 + 桌面水族箱空间魔术、零弯腰双持操控、6 大无厘头星际微缩池塘（各带独立反物理喜剧机制）、36 种《宇宙离谱鱼鉴》、6 种奇葩诱饵与双轨工坊。 | 全阶段（M0–M4）必读 |
| `02_art_and_shader_bible.md` | **清爽玩具风美术与 Shader 圣经**：极简哑光扁平波普卡通风格（彻底杜绝脏乱写实、粗硬黑描边与山寨 R&M 既视感）、单 Pass Shader 数学规范、单通道 Stencil 地板开塘技术规格与纯 Web Audio 喜剧声学。 | M1 美术定生死关核心红线 |
| `03_qa_governance_and_execution_plan.md` | **质量门禁与 M0→M4 实施步骤手册**：Quest 3S 72/90 FPS 硬性预算、6 条工程禁令、三方治理架构、Gate 1/2/3 三层验收标准、分阶段执行步骤与《标准交付验收单》模板。 | 全阶段自检与总控验收 |
| `04_frozen_contracts_draft.ts` | **M0 冻结核心接口契约草案**：直接复制到新仓库 `src/types/contracts.ts` 补全鱼种清单后锁定 SHA-256 哈希，作为全项目唯一真相源。 | M0 建仓即拿即用 |
| `05_agent_dispatch_prompts.md` | **分阶段执行 Agent 一键派单 Prompt 合集**：已按 `M0+M1` / `M2` / `M3` / `M4` 拆好四份标准施工令，直接复制发送给其他 Agent 即可自动按红线施工并跑全套门禁。 | 每次给执行 Agent 派单时复制 |
| `references/01_mr_floor_pond_benchmark.jpg` | **总控审定视觉基准图 1**：现实客厅木地板上无遮挡切开的清澈立体外星鱼塘、长脚戴皇冠呆鱼、清爽薄荷奶油手套、玩具钓竿与迷你星球遥控器。 | M1 画风核验基准 |
| `references/02_alien_ponds_worlds_sheet.jpg` | **总控审定视觉基准图 2**：四大无厘头外星微缩鱼塘设定板（拉面浓汤池、惊恐太阳芝士湾、失重水泡月球坑、云端大黄鸭澡堂海）。 | M1 / M3 场景与配色基准 |

---

## 二、快速交接给其他 Agent 的 4 步流程

1. **新建独立仓库/目录**：建议新仓库命名为 `cosmic-pond-mr`，将本文件夹完整拷贝至新仓库的 `docs/` 目录下，并将 `04_frozen_contracts_draft.ts` 落盘为 `src/types/contracts.ts`。
2. **首轮派单（M0 + M1）**：复制 `05_agent_dispatch_prompts.md` 中的 **「阶段一（M0+M1）施工令」** 发给执行 Agent，要求其先冻结契约哈希、搭建脚手架与画风原型，并通过 Gate 1 + Gate 2（`?sim=1` 与 `?showcase=1` 真实 Playwright WebGL2 截图）才准汇报。
3. **肉眼审图 + Quest 3S 真机首测**：对照 `references/` 审阅 M1 截图，重点卡死“画风清爽干净无黑边、地板是清澈立体鱼塘而非贴片旋涡门、DrawCall ≤ 50”，通过后即在 Quest 3S 亲测地板画圈开洞的立体视差！
4. **顺序推进 M2 → M3 → M4**：依次复制 `05_agent_dispatch_prompts.md` 中对应阶段施工令，每阶段跑通全部门禁并自动部署至 GitHub Pages，边迭代边在 Quest 3S 真机爽玩验收。
