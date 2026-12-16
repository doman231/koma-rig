import type { ExpressionId, MotionId, RigParams, PartRole } from '../types/rig';

export const DEFAULT_RIG_PARAMS: RigParams = {
  angleX: 0,
  angleY: 0,
  angleZ: 0,
  eyeLOpen: 1,
  eyeROpen: 1,
  eyeBallX: 0,
  eyeBallY: 0,
  browY: 0,
  mouthOpenY: 0,
  cheekBlush: 0.18,
  bodyAngleX: 0,
  bodyAngleZ: 0,
  breath: 0,
  physicsStrength: 1.0,
  bustPhysics: 0.35,
  hairPhysics: 0.65,
  wind: 0.35,
};

export interface ExpressionPreset {
  id: ExpressionId;
  overrides: Partial<RigParams>;
}

export const EXPRESSION_PRESETS: ExpressionPreset[] = [
  {
    id: 'normal',
    overrides: {
      eyeLOpen: 1.0,
      eyeROpen: 1.0,
      browY: 0.0,
      mouthOpenY: 0.0,
      cheekBlush: 0.18,
      angleZ: 0,
    },
  },
  {
    id: 'tsun',
    overrides: {
      eyeLOpen: 0.85,
      eyeROpen: 0.85,
      browY: -0.75,
      mouthOpenY: 0.0,
      cheekBlush: 0.55,
      angleX: -9,
      angleY: -4,
      angleZ: -5,
      eyeBallX: 0.45,
      eyeBallY: 0.1,
    },
  },
  {
    id: 'blush',
    overrides: {
      eyeLOpen: 0.78,
      eyeROpen: 0.78,
      browY: 0.35,
      mouthOpenY: 0.0,
      cheekBlush: 0.92,
      angleY: -8,
      angleZ: 6,
      eyeBallX: -0.3,
      eyeBallY: -0.25,
    },
  },
  {
    id: 'wink',
    overrides: {
      eyeLOpen: 0.0,
      eyeROpen: 1.0,
      browY: 0.28,
      mouthOpenY: 0.48,
      cheekBlush: 0.42,
      angleZ: 8,
      angleX: 6,
    },
  },
  {
    id: 'surprised',
    overrides: {
      eyeLOpen: 1.0,
      eyeROpen: 1.0,
      browY: 0.95,
      mouthOpenY: 0.85,
      cheekBlush: 0.25,
      angleY: 7,
      angleZ: 0,
    },
  },
  {
    id: 'sleepy',
    overrides: {
      eyeLOpen: 0.0,
      eyeROpen: 0.0,
      browY: 0.22,
      mouthOpenY: 0.0,
      cheekBlush: 0.32,
      angleY: -9,
      angleZ: -7,
      eyeBallY: -0.2,
    },
  },
];

export interface MotionPreset {
  id: MotionId;
  durationMs: number;
}

export const MOTION_PRESETS: MotionPreset[] = [
  { id: 'nod', durationMs: 1350 },
  { id: 'tilt', durationMs: 1800 },
  { id: 'talk', durationMs: 2600 },
  { id: 'breeze', durationMs: 2800 },
  { id: 'bounce', durationMs: 1100 },
];

/** Swatch color shown next to each part in the layer rail. */
export const PART_ROLE_COLORS: Record<PartRole, string> = {
  back_hair: '#8b5cf6',
  skirt_back: '#6366f1',
  twin_tail_l: '#a855f7',
  twin_tail_r: '#a855f7',
  body: '#ec4899',
  arm_l: '#db2777',
  arm_r: '#db2777',
  skirt_front: '#254edb',
  head_base: '#f59e0b',
  eye_l: '#38bdf8',
  eye_r: '#38bdf8',
  eye_l_pupil: '#0ea5e9',
  eye_r_pupil: '#0ea5e9',
  eye_closed: '#60a5fa',
  eyebrows: '#fb923c',
  mouth: '#f43f5e',
  mouth_open: '#fb7185',
  front_hair: '#c084fc',
  sidelock_l: '#c084fc',
  sidelock_r: '#c084fc',
  accessory: '#f472b6',
  custom: '#94a3b8',
};

export const CHARACTER_PROMPT_PRESETS = [
  {
    title: 'Gothic Twin-Tail Girl',
    prompt:
      'Gothic Lolita anime girl VTuber half-body portrait, glossy charcoal-black twin-tails tied with black ribbon bows, smooth straight bangs, sparkling crimson eyes, a cute beauty mark under the right eye, wearing a dusty-pink ruffled lace blouse with a black heart bow tie and choker, front-facing and looking straight at the camera, symmetrical composition, neutral closed-mouth expression, arms relaxed at both sides without covering the outfit, high-resolution Japanese cel-shaded illustration, clean crisp lineart',
  },
  {
    title: 'Cyber Silver-Haired Girl',
    prompt:
      'Cyberpunk anime VTuber half-body portrait, long silver-white hair fading to cyan with glowing holographic hairpins, large cyan-blue mechanical-style eyes, wearing a black-and-pink techwear off-shoulder jacket with an LED neon choker, front-facing and looking straight at the camera, standard symmetrical composition, natural smile, arms relaxed at the sides, refined painterly Japanese character-art style',
  },
  {
    title: 'Sakura Fox-Ear Shrine Maiden',
    prompt:
      'Japanese-style anime fox-ear girl VTuber half-body portrait, long straight light-pink hair with fluffy white-to-pink gradient fox ears and a golden bell red-ribbon hair ornament, gentle amber-gold eyes, wearing a modernized red-and-white shrine maiden outfit with a golden tassel bow, front-facing and looking straight at the camera, symmetrical composition, gentle neutral expression, high-resolution Japanese Live2D character-art quality',
  },
  {
    title: 'Starlight Academy Mage Boy',
    prompt:
      'Japanese anime fantasy-academy handsome boy VTuber half-body portrait, short slightly wavy midnight-blue starry hair with golden starburst earrings, clear emerald-green eyes, wearing a navy academy cape with gold trim over a white stand-collar shirt with a sapphire collar pin, front-facing and looking straight at the camera, standard symmetrical Live2D half-body composition, fresh neutral expression, high-resolution cel-shaded style',
  },
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const RANDOM_ARCHETYPES = ['anime girl', 'anime girl', 'anime girl', 'anime boy'] as const;

const RANDOM_THEMES = [
  { desc: 'Gothic Lolita', tag: 'Gothic' },
  { desc: 'Cyberpunk techwear', tag: 'Cyber' },
  { desc: 'Sakura Japanese shrine', tag: 'Sakura' },
  { desc: 'Starlight magic academy', tag: 'Starlight' },
  { desc: 'Steampunk clockwork', tag: 'Steampunk' },
  { desc: 'Forest elf fantasy', tag: 'Forest' },
  { desc: 'Pastel patisserie maid', tag: 'Patisserie' },
  { desc: 'Eastern celestial xianxia', tag: 'Celestial' },
  { desc: 'Frost crystal fantasy', tag: 'Frost' },
  { desc: 'Neon arcade idol', tag: 'Idol' },
] as const;

const RANDOM_HAIRS = [
  { desc: 'silver-white to ice-blue long straight hair', tag: 'Silver-Haired' },
  { desc: 'glossy jet-black twin-tails', tag: 'Twin-Tail' },
  { desc: 'pastel sakura-pink twin-tails', tag: 'Sakura-Haired' },
  { desc: 'misty-blue wavy long hair', tag: 'Blue-Haired' },
  { desc: 'golden-brown high ponytail', tag: 'Golden-Haired' },
  { desc: 'lavender-purple hime-cut long hair', tag: 'Lavender' },
  { desc: 'mint-green fluffy shoulder-length hair', tag: 'Mint-Haired' },
  { desc: 'burgundy-red flowing wavy hair', tag: 'Crimson' },
  { desc: 'midnight-blue starry wavy short hair', tag: 'Starry-Blue' },
] as const;

const RANDOM_HEADPIECES = [
  'fluffy fox ears with golden bell ribbons',
  'cute cat ears with ribbon hairpins',
  'glowing holographic ribbon hairpins',
  'delicate star-and-moon tiara with tassel earrings',
  'vintage velvet beret with gold emblem pin',
  'black silk double hair bows',
  'sakura hairpin with delicate pearl clips',
  'small glossy demon horns with star ear studs',
] as const;

const RANDOM_EYES = [
  'sparkling crimson-red eyes',
  'warm amber-gold eyes',
  'cyan-blue luminous anime eyes',
  'clear emerald-green eyes',
  'heterochromia gold-and-sapphire starry eyes',
  'crystal-violet bright eyes',
] as const;

const RANDOM_OUTFITS = [
  'dusty-pink ruffled lace blouse with a black heart bow and neck ribbon',
  'black-and-pink techwear off-shoulder jacket with neon collar straps',
  'modernized red-and-white Japanese shrine outfit with golden tassel bow',
  'navy-and-gold academy cape over a crisp white stand-collar shirt with sapphire brooch',
  'cream-white puff-sleeve lace dress with mint-green silk ribbon bow',
  'celadon-and-white embroidered hanfu robe with cloud jade pendant tassels',
  'Victorian caramel waistcoat with brass gears over white shirt and pocket-watch chain',
] as const;

export function generateRandomCharacterPrompt(): { name: string; prompt: string } {
  const theme = pickRandom(RANDOM_THEMES);
  const hair = pickRandom(RANDOM_HAIRS);
  return {
    name: `${theme.tag} ${hair.tag}`,
    prompt: `${theme.desc} ${pickRandom(RANDOM_ARCHETYPES)} VTuber half-body portrait, ${hair.desc} with ${pickRandom(RANDOM_HEADPIECES)}, ${pickRandom(RANDOM_EYES)}, wearing ${pickRandom(RANDOM_OUTFITS)}, front-facing symmetrical Live2D pose looking straight ahead, neutral gentle closed-mouth expression, arms relaxed naturally at both sides without covering the outfit, crisp anime cel-shaded illustration, clean lineart`,
  };
}
