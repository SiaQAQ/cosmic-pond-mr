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

/** M0 定稿。每塘 2 普通、2 稀有和 1 传说，末尾为跨塘奇物。 */
export const FISH_CATALOG_SUMMARY = [
  {
    id: 'dew_guppy', nameZh: '露珠小跑鱼', pond: 'shroomlight_reef',
    rarity: 'common', preferredBait: 'gummy_worm', baseWeightKg: 0.28, fightStrength: 0.32, coinReward: 8,
    boopBotQuipZh: '它刚跑完第一圈。水里哪来的操场？', bodyArchetype: 'round_chubby', accessory: 'tiny_feet',
    primaryColorHex: '#FFAD5C', accentColorHex: '#FFF2A4',
  },
  {
    id: 'mint_moon', nameZh: '薄荷月饼鲽', pond: 'shroomlight_reef',
    rarity: 'common', preferredBait: 'any', baseWeightKg: 0.41, fightStrength: 0.38, coinReward: 10,
    boopBotQuipZh: '它坚持说自己是圆月，别咬。', bodyArchetype: 'flat_pancake', accessory: 'none',
    primaryColorHex: '#49D6BB', accentColorHex: '#FFEF92',
  },
  {
    id: 'orchid_octo', nameZh: '蘑菇头八爪啵', pond: 'shroomlight_reef',
    rarity: 'rare', preferredBait: 'catnip_marble', baseWeightKg: 0.86, fightStrength: 0.64, coinReward: 26,
    boopBotQuipZh: '八条腿同时打了个结。', bodyArchetype: 'octo_blob', accessory: 'egg_hat',
    primaryColorHex: '#B799F4', accentColorHex: '#FFADC5',
  },
  {
    id: 'comet_loach', nameZh: '彗星泡泡鳅', pond: 'shroomlight_reef',
    rarity: 'rare', preferredBait: 'cheese_puff', baseWeightKg: 0.63, fightStrength: 0.72, coinReward: 28,
    boopBotQuipZh: '憋了三天的泡泡，归你了。', bodyArchetype: 'capsule_eel', accessory: 'space_bubble',
    primaryColorHex: '#66BEFC', accentColorHex: '#FF92AD',
  },
  {
    id: 'crooked_king', nameZh: '歪皇冠长脚呆王鱼', pond: 'shroomlight_reef',
    rarity: 'legendary', preferredBait: 'mini_duck_lure', baseWeightKg: 2.4, fightStrength: 0.92, coinReward: 75,
    boopBotQuipZh: '国王陛下决定走回去。', bodyArchetype: 'round_chubby', accessory: 'crooked_crown',
    primaryColorHex: '#FF7567', accentColorHex: '#FFCE59', grantsKeyPart: 1,
  },
  {
    id: 'scallion_fry', nameZh: '葱花小滑头', pond: 'cosmic_ramen_bowl',
    rarity: 'common', preferredBait: 'noodle_knot', baseWeightKg: 0.35, fightStrength: 0.38, coinReward: 11,
    boopBotQuipZh: '刚才那根葱在眨眼。', bodyArchetype: 'capsule_eel', accessory: 'none',
    primaryColorHex: '#81D599', accentColorHex: '#FEF1A2',
  },
  {
    id: 'naruto_disc', nameZh: '旋风鱼板鲽', pond: 'cosmic_ramen_bowl',
    rarity: 'common', preferredBait: 'gummy_worm', baseWeightKg: 0.55, fightStrength: 0.42, coinReward: 12,
    boopBotQuipZh: '这片鱼板晕船。', bodyArchetype: 'flat_pancake', accessory: 'none',
    primaryColorHex: '#FFF0D7', accentColorHex: '#FF8EAA',
  },
  {
    id: 'sesame_puff', nameZh: '胡椒喷嚏河豚', pond: 'cosmic_ramen_bowl',
    rarity: 'rare', preferredBait: 'cheese_puff', baseWeightKg: 1.1, fightStrength: 0.78, coinReward: 32,
    boopBotQuipZh: '捏之前先捂耳朵。', bodyArchetype: 'round_chubby', accessory: 'tiny_feet',
    primaryColorHex: '#F8B562', accentColorHex: '#BF795D',
  },
  {
    id: 'noodle_octo', nameZh: '八倍加面章鱼', pond: 'cosmic_ramen_bowl',
    rarity: 'rare', preferredBait: 'noodle_knot', baseWeightKg: 1.4, fightStrength: 0.86, coinReward: 36,
    boopBotQuipZh: '它又打了八个蝴蝶结。', bodyArchetype: 'octo_blob', accessory: 'none',
    primaryColorHex: '#FF9C87', accentColorHex: '#FFE6A5',
  },
  {
    id: 'onsen_eel', nameZh: '溏心温泉拉面大鳗', pond: 'cosmic_ramen_bowl',
    rarity: 'legendary', preferredBait: 'noodle_knot', baseWeightKg: 3.8, fightStrength: 1.09, coinReward: 95,
    boopBotQuipZh: '面条预约了下周的温泉。', bodyArchetype: 'capsule_eel', accessory: 'egg_hat',
    primaryColorHex: '#FFC359', accentColorHex: '#FBF4DC', grantsKeyPart: 2,
  },
  {
    id: 'crumb_carp', nameZh: '饼干屑小鲤', pond: 'nervous_sun_cheese_bay',
    rarity: 'common', preferredBait: 'cheese_puff', baseWeightKg: 0.45, fightStrength: 0.43, coinReward: 14,
    boopBotQuipZh: '它自带下午茶。', bodyArchetype: 'round_chubby', accessory: 'none',
    primaryColorHex: '#EAA469', accentColorHex: '#FFF0A3',
  },
  {
    id: 'meatball_skipper', nameZh: '逃跑肉丸鱼', pond: 'nervous_sun_cheese_bay',
    rarity: 'common', preferredBait: 'any', baseWeightKg: 0.75, fightStrength: 0.54, coinReward: 16,
    boopBotQuipZh: '小心，它想滚到沙发底下。', bodyArchetype: 'round_chubby', accessory: 'tiny_feet',
    primaryColorHex: '#D7775F', accentColorHex: '#F8BE90',
  },
  {
    id: 'fondue_ray', nameZh: '奶酪披风鳐', pond: 'nervous_sun_cheese_bay',
    rarity: 'rare', preferredBait: 'cheese_puff', baseWeightKg: 1.3, fightStrength: 0.87, coinReward: 40,
    boopBotQuipZh: '这条披风要低温手洗。', bodyArchetype: 'flat_pancake', accessory: 'crooked_crown',
    primaryColorHex: '#FFE169', accentColorHex: '#FA8E6B',
  },
  {
    id: 'sunbeam_eel', nameZh: '怕晒日光鳗', pond: 'nervous_sun_cheese_bay',
    rarity: 'rare', preferredBait: 'catnip_marble', baseWeightKg: 1.2, fightStrength: 0.91, coinReward: 42,
    boopBotQuipZh: '防晒指数，负二十。', bodyArchetype: 'capsule_eel', accessory: 'space_bubble',
    primaryColorHex: '#FFA75A', accentColorHex: '#F9EEE1',
  },
  {
    id: 'shy_cheese_whale', nameZh: '社恐拉丝芝士圆鲸', pond: 'nervous_sun_cheese_bay',
    rarity: 'legendary', preferredBait: 'cheese_puff', baseWeightKg: 6.2, fightStrength: 1.24, coinReward: 110,
    boopBotQuipZh: '大家别鼓掌，它会化掉。', bodyArchetype: 'round_chubby', accessory: 'egg_hat',
    primaryColorHex: '#FFD166', accentColorHex: '#F9AE93', grantsKeyPart: 3,
  },
  {
    id: 'dust_minnow', nameZh: '陨石尘小鱼', pond: 'zerog_bubble_crater',
    rarity: 'common', preferredBait: 'gummy_worm', baseWeightKg: 0.23, fightStrength: 0.49, coinReward: 18,
    boopBotQuipZh: '净重比月尘多一粒。', bodyArchetype: 'round_chubby', accessory: 'space_bubble',
    primaryColorHex: '#A294DF', accentColorHex: '#8AEEF2',
  },
  {
    id: 'satellite_ray', nameZh: '迷路卫星鳐', pond: 'zerog_bubble_crater',
    rarity: 'common', preferredBait: 'catnip_marble', baseWeightKg: 0.7, fightStrength: 0.61, coinReward: 20,
    boopBotQuipZh: '导航说，前方进入洗手间。', bodyArchetype: 'flat_pancake', accessory: 'tiny_feet',
    primaryColorHex: '#86DFF6', accentColorHex: '#FFB5CF',
  },
  {
    id: 'toast_squid', nameZh: '吐司飞碟鱿', pond: 'zerog_bubble_crater',
    rarity: 'rare', preferredBait: 'noodle_knot', baseWeightKg: 1.65, fightStrength: 0.99, coinReward: 48,
    boopBotQuipZh: '烤面包机在找它。', bodyArchetype: 'octo_blob', accessory: 'space_bubble',
    primaryColorHex: '#F1B482', accentColorHex: '#FFF0C1',
  },
  {
    id: 'lunar_ribbon', nameZh: '绕月丝带鱼', pond: 'zerog_bubble_crater',
    rarity: 'rare', preferredBait: 'rewind_battery', baseWeightKg: 1.48, fightStrength: 1.07, coinReward: 52,
    boopBotQuipZh: '别牵它，它会带你绕月一周。', bodyArchetype: 'capsule_eel', accessory: 'clockwork_key',
    primaryColorHex: '#F194C2', accentColorHex: '#C2B2FA',
  },
  {
    id: 'orbit_goldfish', nameZh: '反重力太空泡金鱼', pond: 'zerog_bubble_crater',
    rarity: 'legendary', preferredBait: 'catnip_marble', baseWeightKg: 2.25, fightStrength: 1.37, coinReward: 128,
    boopBotQuipZh: '我宣布，天花板现在也是鱼缸。', bodyArchetype: 'round_chubby', accessory: 'space_bubble',
    primaryColorHex: '#FF935A', accentColorHex: '#FFE07A', grantsKeyPart: 4,
  },
  {
    id: 'pixel_perch', nameZh: '像素方块鲈', pond: 'rewind_tape_lagoon',
    rarity: 'common', preferredBait: 'rewind_battery', baseWeightKg: 0.65, fightStrength: 0.58, coinReward: 22,
    boopBotQuipZh: '放大看看，少了一个点。', bodyArchetype: 'flat_pancake', accessory: 'none',
    primaryColorHex: '#69CEBF', accentColorHex: '#FFE5BB',
  },
  {
    id: 'pager_eel', nameZh: '寻呼机电鳗', pond: 'rewind_tape_lagoon',
    rarity: 'common', preferredBait: 'gummy_worm', baseWeightKg: 0.88, fightStrength: 0.68, coinReward: 25,
    boopBotQuipZh: '有一条来自上周的未接来电。', bodyArchetype: 'capsule_eel', accessory: 'tiny_feet',
    primaryColorHex: '#7798CB', accentColorHex: '#FFBD90',
  },
  {
    id: 'cassette_octo', nameZh: '卡带缠线章', pond: 'rewind_tape_lagoon',
    rarity: 'rare', preferredBait: 'rewind_battery', baseWeightKg: 1.72, fightStrength: 1.09, coinReward: 56,
    boopBotQuipZh: '麻烦借支铅笔倒个带。', bodyArchetype: 'octo_blob', accessory: 'clockwork_key',
    primaryColorHex: '#D48CBB', accentColorHex: '#8CE2D3',
  },
  {
    id: 'second_hand', nameZh: '秒针追尾鲀', pond: 'rewind_tape_lagoon',
    rarity: 'rare', preferredBait: 'catnip_marble', baseWeightKg: 1.56, fightStrength: 1.16, coinReward: 60,
    boopBotQuipZh: '它刚才撞到了明天的自己。', bodyArchetype: 'round_chubby', accessory: 'clockwork_key',
    primaryColorHex: '#FFC874', accentColorHex: '#6CB5BE',
  },
  {
    id: 'rewind_coelacanth', nameZh: '逆时钟发条腔棘鱼', pond: 'rewind_tape_lagoon',
    rarity: 'legendary', preferredBait: 'rewind_battery', baseWeightKg: 5.68, fightStrength: 1.55, coinReward: 152,
    boopBotQuipZh: '欢迎回来，四亿年前的老朋友。', bodyArchetype: 'capsule_eel', accessory: 'clockwork_key',
    primaryColorHex: '#66BCB3', accentColorHex: '#F7C47E', grantsKeyPart: 5,
  },
  {
    id: 'suds_puffer', nameZh: '泡沫浴河豚', pond: 'cloud_ducky_bath_sea',
    rarity: 'common', preferredBait: 'mini_duck_lure', baseWeightKg: 0.55, fightStrength: 0.65, coinReward: 26,
    boopBotQuipZh: '它要求加一条干毛巾。', bodyArchetype: 'round_chubby', accessory: 'none',
    primaryColorHex: '#91DAF4', accentColorHex: '#FFE8FA',
  },
  {
    id: 'bath_slipper', nameZh: '澡堂拖鞋鲽', pond: 'cloud_ducky_bath_sea',
    rarity: 'common', preferredBait: 'any', baseWeightKg: 0.93, fightStrength: 0.72, coinReward: 29,
    boopBotQuipZh: '另一只还在更衣室。', bodyArchetype: 'flat_pancake', accessory: 'tiny_feet',
    primaryColorHex: '#FFB1C9', accentColorHex: '#FFE79A',
  },
  {
    id: 'towel_squid', nameZh: '毛巾卷小鱿', pond: 'cloud_ducky_bath_sea',
    rarity: 'rare', preferredBait: 'cheese_puff', baseWeightKg: 2.15, fightStrength: 1.18, coinReward: 65,
    boopBotQuipZh: '拧一下就要下雨了。', bodyArchetype: 'octo_blob', accessory: 'egg_hat',
    primaryColorHex: '#B3A1FA', accentColorHex: '#FFAEC9',
  },
  {
    id: 'shower_comet', nameZh: '花洒流星鳗', pond: 'cloud_ducky_bath_sea',
    rarity: 'rare', preferredBait: 'catnip_marble', baseWeightKg: 1.98, fightStrength: 1.28, coinReward: 72,
    boopBotQuipZh: '水温刚好，快接住！', bodyArchetype: 'capsule_eel', accessory: 'space_bubble',
    primaryColorHex: '#58CBDD', accentColorHex: '#FBFBDB',
  },
  {
    id: 'ducky_leviathan', nameZh: '云浴巡游鸭嘴鲸', pond: 'cloud_ducky_bath_sea',
    rarity: 'legendary', preferredBait: 'mini_duck_lure', baseWeightKg: 8.5, fightStrength: 1.8, coinReward: 200,
    boopBotQuipZh: '嘘，大黄鸭的私人救生员来了。', bodyArchetype: 'round_chubby', accessory: 'rubber_ducky',
    primaryColorHex: '#FFDC52', accentColorHex: '#F79A56',
  },
  {
    id: 'pink_toaster', nameZh: '飘丢的粉色烤面包机', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 1.7, fightStrength: 0.75, coinReward: 20,
    boopBotQuipZh: '叮！里面弹出两片焦黄的宇宙哲学。', bodyArchetype: 'oddity_prop', accessory: 'none',
    primaryColorHex: '#FF99B5', accentColorHex: '#FFE29B',
  },
  {
    id: 'lonely_sock', nameZh: '宇宙失踪的左脚条纹袜', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 0.06, fightStrength: 0.3, coinReward: 5,
    boopBotQuipZh: '终于找到了！它的右脚兄弟还在仙女座洗衣机里。', bodyArchetype: 'oddity_prop', accessory: 'none',
    primaryColorHex: '#F5767C', accentColorHex: '#FFF6E7',
  },
  {
    id: 'rubber_carp', nameZh: '坚称自己是锦鲤的尖叫小黄鸡', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 0.18, fightStrength: 0.54, coinReward: 17,
    boopBotQuipZh: '它说它是锦鲤。嘎！', bodyArchetype: 'oddity_prop', accessory: 'rubber_ducky',
    primaryColorHex: '#FFE047', accentColorHex: '#FF9462',
  },
  {
    id: 'tiny_ufo_mug', nameZh: '世界第一钓鱼佬外星马克杯', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 0.35, fightStrength: 0.47, coinReward: 14,
    boopBotQuipZh: '奖杯的主人正在找杯盖。', bodyArchetype: 'oddity_prop', accessory: 'none',
    primaryColorHex: '#91DACB', accentColorHex: '#E3BAFB',
  },
  {
    id: 'expired_ticket', nameZh: '昨天刚刚过期的银河头奖彩票', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 0.01, fightStrength: 0.31, coinReward: 1,
    boopBotQuipZh: '差一天，你就能买下这颗星球。', bodyArchetype: 'oddity_prop', accessory: 'none',
    primaryColorHex: '#FFDD91', accentColorHex: '#EF8994',
  },
  {
    id: 'mini_angler_toy', nameZh: '平行客厅的迷你钓鱼人', pond: 'any',
    rarity: 'cosmic_oddity', preferredBait: 'any', baseWeightKg: 0.15, fightStrength: 0.83, coinReward: 30,
    boopBotQuipZh: '等等，到底谁钓到了谁？', bodyArchetype: 'oddity_prop', accessory: 'none',
    primaryColorHex: '#85C7E9', accentColorHex: '#FFB47B',
  },
] as const satisfies readonly FishSpeciesDef[];

export type FishSpeciesId = (typeof FISH_CATALOG_SUMMARY)[number]['id'];
