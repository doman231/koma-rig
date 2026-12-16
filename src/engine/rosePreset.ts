import type { AvatarModel, PartRole, RigPart } from '../types/rig';

const ASSET_ROOT = '/presets/rose';

function makePart(
  role: PartRole,
  name: string,
  zIndex: number,
  depth: number,
  pivot: { x: number; y: number },
  followHead: number,
  physicsWeight: number,
  meshCols: number,
  meshRows: number
): RigPart {
  return {
    id: `rose_${role}`,
    name,
    role,
    imageUrl: `${ASSET_ROOT}/${role}.png`,
    zIndex,
    visible: true,
    opacity: 1,
    depth,
    pivot,
    bounds: { x: 0, y: 0, w: 1, h: 1 },
    meshCols,
    meshRows,
    physicsWeight,
    followHead,
    source: 'nano-banana-3',
  };
}

/** Rose gothic character imported from the original 12-layer KomaRig bundle. */
export const ROSE_PRESET_MODEL: AvatarModel = {
  id: 'preset-rose-gothic-atelier',
  name: 'Rose Gothic Girl (12-Layer Rig)',
  sourceImageUrl: `${ASSET_ROOT}/full.png`,
  width: 1024,
  height: 1024,
  createdWith: 'nano-banana-3',
  createdAt: Date.parse('2026-12-15T09:29:38.010Z'),
  modelNote: 'Decomposed by Nano Banana 3 (native multi-layer · head close-up alignment)',
  landmarks: {
    headPivot: { x: 0.50048828125, y: 0.39734375 },
    headCenter: { x: 0.50048828125, y: 0.271044921875 },
    faceRadius: { rx: 0.079521484375, ry: 0.088876953125 },
    leftEye: { x: 0.449033203125, y: 0.29443359375, w: 0.0561328125, h: 0.032744140625 },
    rightEye: { x: 0.551943359375, y: 0.28975585937500004, w: 0.0561328125, h: 0.032744140625 },
    mouth: { x: 0.50048828125, y: 0.355244140625, w: 0.037421875, h: 0.014033203125 },
    leftBrow: { x: 0.449033203125, y: 0.261689453125, w: 0.051455078125 },
    rightBrow: { x: 0.551943359375, y: 0.25701171874999995, w: 0.051455078125 },
    leftCheek: { x: 0.430322265625, y: 0.327177734375 },
    rightCheek: { x: 0.570654296875, y: 0.3225 },
    bustCenter: { x: 0.5, y: 0.56, w: 0.3, h: 0.22 },
    hairRootL: { x: 0.35, y: 0.19 },
    hairRootR: { x: 0.65, y: 0.19 },
    bangsRoot: { x: 0.50048828125, y: 0.17281249999999998 },
  },
  parts: [
    makePart('back_hair', 'Back Hair', 10, -0.68, { x: 0.50048828125, y: 0.17281249999999998 }, 0.85, 0.65, 14, 18),
    makePart('twin_tail_l', 'Left Twin-Tail / Side Hair', 15, -0.46, { x: 0.35, y: 0.19 }, 0.92, 1, 12, 20),
    makePart('twin_tail_r', 'Right Twin-Tail / Side Hair', 16, -0.46, { x: 0.65, y: 0.19 }, 0.92, 1, 12, 20),
    makePart('body', 'Body / Outfit', 25, -0.15, { x: 0.50048828125, y: 0.39734375 }, 0.08, 0.35, 16, 16),
    makePart('head_base', 'Head Base', 40, 0.04, { x: 0.50048828125, y: 0.39734375 }, 1, 0, 16, 16),
    makePart('eye_l', 'Left Eye', 50, 0.34, { x: 0.449033203125, y: 0.29443359375 }, 1, 0, 10, 10),
    makePart('eye_r', 'Right Eye', 51, 0.34, { x: 0.551943359375, y: 0.28975585937500004 }, 1, 0, 10, 10),
    makePart('eye_closed', 'Closed Eyes', 54, 0.36, { x: 0.50048828125, y: 0.2920947265625 }, 1, 0, 10, 8),
    makePart('mouth', 'Mouth (Closed)', 56, 0.36, { x: 0.50048828125, y: 0.355244140625 }, 1, 0, 8, 8),
    makePart('mouth_open', 'Mouth (Open)', 57, 0.36, { x: 0.50048828125, y: 0.355244140625 }, 1, 0, 8, 8),
    makePart('eyebrows', 'Eyebrows', 58, 0.38, { x: 0.50048828125, y: 0.2593505859375 }, 1, 0, 12, 6),
    makePart('front_hair', 'Front Bangs / Side Locks', 70, 0.56, { x: 0.50048828125, y: 0.17281249999999998 }, 1, 0.45, 16, 16),
  ],
};
