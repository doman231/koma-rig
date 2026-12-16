import { writePsd, type Layer, type Psd } from 'ag-psd';
import type { AvatarModel, PartRole, RigPart } from '../types/rig';

type Live2DGroupKey =
  | 'Hair_Back'
  | 'Body'
  | 'Head'
  | 'Face'
  | 'Hair_Front'
  | 'Accessories';

const GROUP_ORDER: Live2DGroupKey[] = [
  'Hair_Back',
  'Body',
  'Head',
  'Face',
  'Hair_Front',
  'Accessories',
];

const ROLE_TO_GROUP: Record<PartRole, Live2DGroupKey> = {
  back_hair: 'Hair_Back',
  twin_tail_l: 'Hair_Back',
  twin_tail_r: 'Hair_Back',
  skirt_back: 'Hair_Back',
  body: 'Body',
  skirt_front: 'Body',
  arm_l: 'Body',
  arm_r: 'Body',
  head_base: 'Head',
  eye_l: 'Face',
  eye_l_pupil: 'Face',
  eye_r: 'Face',
  eye_r_pupil: 'Face',
  eye_closed: 'Face',
  eyebrows: 'Face',
  mouth: 'Face',
  mouth_open: 'Face',
  front_hair: 'Hair_Front',
  sidelock_l: 'Hair_Front',
  sidelock_r: 'Hair_Front',
  accessory: 'Accessories',
  custom: 'Accessories',
};

const ROLE_TO_CUBISM_NAME: Record<PartRole, string> = {
  back_hair: 'Hair_Back',
  skirt_back: 'Skirt_Back',
  twin_tail_l: 'TwinTail_L',
  twin_tail_r: 'TwinTail_R',
  body: 'Body',
  arm_l: 'Arm_L',
  arm_r: 'Arm_R',
  skirt_front: 'Skirt_Front',
  head_base: 'Head_Base',
  eye_l: 'Eye_L',
  eye_r: 'Eye_R',
  eye_l_pupil: 'Eye_L_Pupil',
  eye_r_pupil: 'Eye_R_Pupil',
  eye_closed: 'Eye_Closed',
  eyebrows: 'Eyebrows',
  mouth: 'Mouth_Closed',
  mouth_open: 'Mouth_Open',
  front_hair: 'Hair_Front',
  sidelock_l: 'Hair_Side_L',
  sidelock_r: 'Hair_Side_R',
  accessory: 'Accessory',
  custom: 'Custom_Part',
};

function sanitizeFileSegment(name: string, fallback: string): string {
  const cleaned = (name || '')
    .trim()
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load layer image: ${url.slice(0, 64)}`));
    img.src = url;
  });
}

/**
 * Draw an image onto the full artboard dimensions and trim transparent margins
 * so Photoshop & Live2D Cubism receive compact, tightly positioned layers.
 */
function rasterizeTrimmedLayer(
  img: HTMLImageElement,
  artW: number,
  artH: number
): { canvas: HTMLCanvasElement; left: number; top: number } {
  const full = document.createElement('canvas');
  full.width = artW;
  full.height = artH;
  const fctx = full.getContext('2d', { willReadFrequently: true });
  if (!fctx) {
    return { canvas: full, left: 0, top: 0 };
  }
  fctx.clearRect(0, 0, artW, artH);
  fctx.drawImage(img, 0, 0, artW, artH);

  const data = fctx.getImageData(0, 0, artW, artH).data;
  let minX = artW;
  let minY = artH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < artH; y++) {
    const rowOff = y * artW * 4;
    for (let x = 0; x < artW; x++) {
      if (data[rowOff + x * 4 + 3] > 2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    // Empty transparent layer: return a 1x1 transparent pixel at (0, 0)
    const empty = document.createElement('canvas');
    empty.width = 1;
    empty.height = 1;
    return { canvas: empty, left: 0, top: 0 };
  }

  const pad = 2;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(artW, maxX + 1 + pad);
  const bottom = Math.min(artH, maxY + 1 + pad);
  const cropW = Math.max(1, right - left);
  const cropH = Math.max(1, bottom - top);

  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tctx = trimmed.getContext('2d');
  if (tctx) {
    tctx.drawImage(full, left, top, cropW, cropH, 0, 0, cropW, cropH);
  }
  return { canvas: trimmed, left, top };
}

function makeUniqueLayerName(role: PartRole, part: RigPart, used: Set<string>): string {
  const base =
    role === 'custom' && part.name?.trim()
      ? sanitizeFileSegment(part.name, 'Custom_Part')
      : ROLE_TO_CUBISM_NAME[role] || 'Layer';
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let idx = 2;
  while (used.has(`${base}_${idx}`)) idx++;
  const unique = `${base}_${idx}`;
  used.add(unique);
  return unique;
}

/**
 * Build a Live2D Cubism / Photoshop compatible multi-layer PSD binary buffer.
 */
export async function buildRigPsdBuffer(model: AvatarModel): Promise<ArrayBuffer> {
  const artW = Math.max(1, Math.round(model.width || 864));
  const artH = Math.max(1, Math.round(model.height || 1152));

  // Composite preview canvas so OS Finder / Explorer / Photoshop show a crisp thumbnail
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = artW;
  compositeCanvas.height = artH;
  const compCtx = compositeCanvas.getContext('2d');

  const sortedParts = [...model.parts].sort((a, b) => a.zIndex - b.zIndex);
  const groupedLayers: Record<Live2DGroupKey, Layer[]> = {
    Hair_Back: [],
    Body: [],
    Head: [],
    Face: [],
    Hair_Front: [],
    Accessories: [],
  };
  const usedNames = new Set<string>();

  for (const part of sortedParts) {
    try {
      const img = await loadImage(part.imageUrl);
      const { canvas, left, top } = rasterizeTrimmedLayer(img, artW, artH);
      const layerName = makeUniqueLayerName(part.role, part, usedNames);
      const opacity = Math.max(0, Math.min(1, part.opacity ?? 1));

      if (compCtx && part.visible && part.role !== 'eye_closed' && part.role !== 'mouth_open') {
        compCtx.save();
        compCtx.globalAlpha = opacity;
        compCtx.drawImage(canvas, left, top);
        compCtx.restore();
      }

      const groupKey = ROLE_TO_GROUP[part.role] || 'Accessories';
      groupedLayers[groupKey].push({
        name: layerName,
        left,
        top,
        canvas,
        opacity,
        hidden: !part.visible,
        blendMode: 'normal',
      });
    } catch {
      // Skip any unreadable layer without aborting the entire PSD export
    }
  }

  const rootChildren: Layer[] = [];

  // Optional hidden Reference folder at bottom of layer stack
  if (model.sourceImageUrl) {
    try {
      const srcImg = await loadImage(model.sourceImageUrl);
      const { canvas, left, top } = rasterizeTrimmedLayer(srcImg, artW, artH);
      rootChildren.push({
        name: 'Reference',
        opened: false,
        hidden: true,
        children: [
          {
            name: 'Source_Illustration',
            left,
            top,
            canvas,
            opacity: 1,
            hidden: true,
            blendMode: 'normal',
          },
        ],
      });
    } catch {
      // source reference is optional
    }
  }

  for (const groupKey of GROUP_ORDER) {
    const layers = groupedLayers[groupKey];
    if (layers.length === 0) continue;
    rootChildren.push({
      name: groupKey,
      opened: true,
      children: layers,
    });
  }

  const psd: Psd = {
    width: artW,
    height: artH,
    channels: 4,
    bitsPerChannel: 8,
    colorMode: 3, // RGB
    canvas: compositeCanvas,
    children: rootChildren,
  };

  return writePsd(psd, {
    generateThumbnail: false,
    noBackground: true,
  });
}

/**
 * Export the current rigged AvatarModel as a Live2D-ready multi-layer `.psd` file.
 */
export async function exportRigPsd(model: AvatarModel): Promise<void> {
  const buffer = await buildRigPsdBuffer(model);
  const blob = new Blob([buffer], { type: 'image/vnd.adobe.photoshop' });
  const safeName = sanitizeFileSegment(model.name, 'komarig_avatar');
  triggerBlobDownload(blob, `${safeName}_live2d.psd`);
}
