/**
 * 《星塘开洞 / Cosmic Pond MR》核心冻结接口契约草案（M0 Freeze Template）
 *
 * 使用方法：
 * 1. M0 阶段将本文件复制到新仓库 `src/types/contracts.ts`；
 * 2. 将 `FISH_CATALOG_SUMMARY` 扩展补齐至全部 36 种物种 ID；
 * 3. 计算本文件 SHA-256 写入 `docs/M0_FREEZE_MANIFEST.md` 并彻底冻结；
 * 4. 后续 M1~M4 执行 Agent 严禁未经书面变更单私自篡改本文件！
 */

export type Vec3Tuple = readonly [number, number, number];
export type QuatTuple = readonly [number, number, number, number];

/** MR 双平面画圈语义（地板开立体鱼塘 / 桌面开水族箱与改装台） */
export type MRDrawSurface = 'floor_pond' | 'desk_aquarium';

/** 六大无厘头星际微缩池塘 ID */
export type PondWorldId =
  | 'shroomlight_reef'       // P1：蘑菇星湖（新手清澈松石水底）
  | 'cosmic_ramen_bowl'      // P2：拉面浓汤池（热泡喷泉 + 天降巨筷抢鱼）
  | 'nervous_sun_cheese_bay' // P3：惊恐太阳芝士湾（太阳惊呼一二三木头人）
  | 'zerog_bubble_crater'    // P4：失重水泡月球坑（水球飘进客厅半空垂钓）
  | 'rewind_tape_lagoon'     // P5：时光倒流复古池（间歇倒放反向收线）
  | 'cloud_ducky_bath_sea';  // P6：云端大黄鸭澡堂海（咕噜波小海怪互动 Boss 战）

export const POND_WORLD_IDS: readonly PondWorldId[] = [
  'shroomlight_reef',
  'cosmic_ramen_bowl',
  'nervous_sun_cheese_bay',
  'zerog_bubble_crater',
  'rewind_tape_lagoon',
  'cloud_ducky_bath_sea',
] as const;

export type FishRarity = 'common' | 'rare' | 'legendary' | 'cosmic_oddity';

/** 荒诞性格/变异词缀 */
export type FishQuirkTag =
  | 'none'
  | 'monday_blues'     // 周一不想上班
  | 'socially_anxious' // 社恐发抖
  | 'just_woke_up'     // 刚睡醒
  | 'static_fuzzy'     // 自带静电
  | 'shiny_pastel';    // 限定闪光糖果色

/** 6 种搞笑奇葩诱饵 */
export type BaitId =
  | 'gummy_worm'       // 免费软糖虫
  | 'cheese_puff'      // 膨化芝士球
  | 'noodle_knot'      // 打结拉面团
  | 'catnip_marble'    // 猫薄荷玻璃珠
  | 'rewind_battery'   // 复古 5 号电池
  | 'mini_duck_lure';  // 闪亮迷你鸭饵

export const BAIT_IDS: readonly BaitId[] = [
  'gummy_worm',
  'cheese_puff',
  'noodle_knot',
  'catnip_marble',
  'rewind_battery',
  'mini_duck_lure',
] as const;

export type UpgradeTier = 1 | 2 | 3 | 4;
export type KeyPartIndex = 1 | 2 | 3 | 4 | 5;
export type ReelControlMode = 'crank_and_assist' | 'comfort_auto_motor';

export type FishingPhase =
  | 'idle'
  | 'charging_cast'
  | 'bobber_flying'
  | 'waiting_bite'
  | 'bite_window'
  | 'reeling_fight'
  | 'popped_into_room' // 怪鱼已破水跃进真实客厅，可左手实抓或入缸
  | 'line_snapped';

export type XRRuntimeMode =
  | 'idle'
  | 'desktop_sim'
  | 'showcase'
  | 'mr_passthrough'
  | 'vr_living_room_fallback';

/** Quest 3S MR 硬性性能红线常量 */
export const PERF_BUDGETS = {
  MR_MAX_DRAW_CALLS: 50,
  BOSS_MAX_DRAW_CALLS: 60,
  MR_MAX_TRIANGLES: 55_000,
  BOSS_MAX_TRIANGLES: 70_000,
  MAX_ACTIVE_STENCIL_PONDS: 1,
  MAX_AQUARIUM_LIVE_FISH: 8,
  MAX_TOTAL_ASSET_BYTES: 12 * 1024 * 1024,
  MAX_TEXTURE_DIMENSION: 512,
  MIN_POND_RADIUS_M: 0.48,
  MAX_POND_RADIUS_M: 1.35,
} as const;

/** 零弯腰自由画圈识别结果（永不抛错；失败仅返回温和引导原因） */
export interface CircleDrawResult {
  readonly accepted: boolean;
  readonly reason?: 'too_small' | 'not_closed';
  readonly surface: MRDrawSurface;
  readonly center: Vec3Tuple;
  readonly radius: number;
  readonly snappedToXRPlane: boolean;
}

/** 激活中的地板立体星塘切口状态 */
export interface ActivePondWindowState {
  readonly id: string;
  readonly worldId: PondWorldId;
  readonly center: Vec3Tuple;
  readonly radius: number;
  readonly openProgress: number;  // 0..1 洞口打开平滑进度
  readonly morphProgress: number; // 0..1 切换星塘时的 Q 弹缩放进度
}

/** 池塘专属喜剧物理事件的实时状态 */
export interface PondGimmickSnapshot {
  readonly worldId: PondWorldId;
  readonly ramenHotBubbleActive: boolean;     // P2 热泡高概率窗口
  readonly ramenChopstickThreat: number;      // P2 0..1 巨筷逼近抢鱼进度
  readonly sunScreamState: 'calm' | 'inhale_warn' | 'screaming'; // P3 太阳惊呼红绿灯
  readonly floatingBubbleCount: number;       // P4 飘出地板进入客厅的水球数量
  readonly timeReversed: boolean;             // P5 时光倒流反向收线开关
  readonly bossPhase: 0 | 1 | 2 | 3;          // P6 咕噜波三阶段进度
}

/** 程序化呆萌外星鱼/奇葩杂物定义 */
export interface FishSpeciesDef {
  readonly id: string;
  readonly nameZh: string;
  readonly pond: PondWorldId | 'any';
  readonly rarity: FishRarity;
  readonly preferredBait: BaitId | 'any';
  readonly baseWeightKg: number;
  readonly fightStrength: number; // 0.3 .. 1.8
  readonly coinReward: number;
  readonly boopBotQuipZh: string; // 「啵啵机」爆笑毒舌短评
  readonly bodyArchetype: 'round_chubby' | 'capsule_eel' | 'flat_pancake' | 'octo_blob' | 'oddity_prop';
  readonly accessory: 'none' | 'crooked_crown' | 'tiny_feet' | 'egg_hat' | 'space_bubble' | 'clockwork_key' | 'rubber_ducky';
  readonly primaryColorHex: string;
  readonly accentColorHex: string;
  readonly grantsKeyPart?: KeyPartIndex;
}

/** 单次渔获记录 */
export interface CaughtFishInstance {
  readonly instanceId: string;
  readonly speciesId: string;
  readonly weightKg: number;
  readonly crown: 'none' | 'mini_gold' | 'giant_gold';
  readonly quirk: FishQuirkTag;
  readonly caughtInPond: PondWorldId;
}

/** 版本化轻量化存档（localStorage，支持损坏回退与一键重置） */
export interface CosmicPondSaveV1 {
  readonly version: 1;
  readonly starCoins: number;
  readonly rodTier: UpgradeTier;
  readonly tunerTier: UpgradeTier;
  readonly equippedBait: BaitId;
  readonly selectedPond: PondWorldId;
  readonly unlockedPonds: readonly PondWorldId[];
  readonly keyPartsCollected: readonly KeyPartIndex[];
  readonly bossCleared: boolean;
  readonly reelMode: ReelControlMode;
  readonly dexCatchCounts: Readonly<Record<string, number>>;
  readonly bestCatchBySpecies: Readonly<Record<string, CaughtFishInstance>>;
  readonly aquariumFishSpecies: readonly string[]; // 最多 8 条展示于桌面鱼缸
}

/** 实时性能预算快照 */
export interface PerfBudgetSnapshot {
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly activeStencilPonds: number;
  readonly withinBudget: boolean;
}

/** 构造全新初始存档（纯函数） */
export function createInitialCosmicPondSave(): CosmicPondSaveV1 {
  return {
    version: 1,
    starCoins: 0,
    rodTier: 1,
    tunerTier: 1,
    equippedBait: 'gummy_worm',
    selectedPond: 'shroomlight_reef',
    unlockedPonds: ['shroomlight_reef'],
    keyPartsCollected: [],
    bossCleared: false,
    reelMode: 'crank_and_assist',
    dexCatchCounts: {},
    bestCatchBySpecies: {},
    aquariumFishSpecies: [],
  };
}

/** 零弯腰双平面画圈拟合器契约 */
export interface IFloorDeskCircleRecognizer {
  beginStroke(worldHitPoint: Vec3Tuple, surface: MRDrawSurface): void;
  appendPoint(worldHitPoint: Vec3Tuple): void;
  finishStroke(snappedToXRPlane: boolean): CircleDrawResult;
}

/** 单通道 Stencil 地板鱼塘窗口渲染器契约 */
export interface IStencilPondWindow {
  openOrMovePond(center: Vec3Tuple, radius: number, worldId: PondWorldId): void;
  switchPondWorld(worldId: PondWorldId): void;
  getState(): ActivePondWindowState | null;
  update(dt: number): void;
}

/** 钓鱼核心引擎契约 */
export interface IFishingLoopEngine {
  getPhase(): FishingPhase;
  getLineTension(): number; // 0..1 (>=1 触发温和断线弹字)
  castLine(rodTipPos: Vec3Tuple, targetWaterPos: Vec3Tuple, worldId: PondWorldId): void;
  trySetHook(upwardPullSpeed: number): boolean;
  applyReelInput(crankDeltaRad: number, comfortAutoMotor: boolean, dt: number): void;
  update(dt: number, gimmick: PondGimmickSnapshot): CaughtFishInstance | null;
}

/** 声学与震动桥接契约 */
export interface IToyComedyAudioHaptics {
  unlockFromUserGesture(): void;
  playPortalBubbleOpen(): void;
  playCastWhistle(): void;
  playSplash(): void;
  playBiteAlert(): void;
  playReelClick(speedNormalized: number): void;
  playFishPopOut(rarity: FishRarity): void;
  playBoopBotGibberish(reversed: boolean): void;
  pulseHaptic(hand: 'left' | 'right', intensity: number, durationMs: number): void;
}
