export type SkinPaletteId =
  | 'default'
  | 'porcelain'
  | 'warm_ivory'
  | 'golden_tan'
  | 'amber_bronze'
  | 'chestnut'
  | 'deep_umber'
  | 'ebony'
  | 'moss_green'
  | 'charhide_ash'
  | 'moon_silver'
  | 'cavern_slate';

export type BaseSkinFamily = 'humanoid' | 'green_skin';

export interface SkinPaletteDef {
  id: SkinPaletteId;
  label: string;
  swatch: string;
  /** 3-stop painterly ramp [shadowRGB, midtoneRGB, highlightRGB]. Empty for 'default'. */
  ramp?: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number],
  ];
}

export const SKIN_PALETTES: readonly SkinPaletteDef[] = [
  { id: 'default', label: 'Original', swatch: '#E2B694' },
  {
    id: 'porcelain',
    label: 'Porcelain',
    swatch: '#F4DDD0',
    ramp: [
      [196, 152, 134],
      [238, 206, 190],
      [252, 236, 226],
    ],
  },
  {
    id: 'warm_ivory',
    label: 'Warm Ivory',
    swatch: '#EBC2A0',
    ramp: [
      [182, 130, 96],
      [229, 184, 148],
      [249, 222, 196],
    ],
  },
  {
    id: 'golden_tan',
    label: 'Golden Tan',
    swatch: '#D49E6E',
    ramp: [
      [148, 96, 56],
      [204, 150, 102],
      [234, 192, 148],
    ],
  },
  {
    id: 'amber_bronze',
    label: 'Warm Bronze',
    swatch: '#B47447',
    ramp: [
      [112, 66, 36],
      [172, 110, 68],
      [210, 154, 112],
    ],
  },
  {
    id: 'chestnut',
    label: 'Chestnut',
    swatch: '#8A5132',
    ramp: [
      [78, 42, 24],
      [132, 78, 48],
      [172, 116, 82],
    ],
  },
  {
    id: 'deep_umber',
    label: 'Deep Umber',
    swatch: '#5E3622',
    ramp: [
      [48, 25, 16],
      [92, 52, 34],
      [130, 82, 58],
    ],
  },
  {
    id: 'ebony',
    label: 'Deep Ebony',
    swatch: '#3D2419',
    ramp: [
      [28, 16, 13],
      [60, 36, 28],
      [94, 62, 48],
    ],
  },
  {
    id: 'moss_green',
    label: 'Moss Green',
    swatch: '#7B944D',
    ramp: [
      [64, 80, 38],
      [118, 144, 72],
      [166, 190, 114],
    ],
  },
  {
    id: 'charhide_ash',
    label: 'Charhide Ash',
    swatch: '#6E665E',
    ramp: [
      [54, 48, 45],
      [104, 96, 88],
      [154, 144, 134],
    ],
  },
  {
    id: 'moon_silver',
    label: 'Moon Ash',
    swatch: '#CDD4DF',
    ramp: [
      [138, 146, 162],
      [194, 202, 214],
      [230, 235, 242],
    ],
  },
  {
    id: 'cavern_slate',
    label: 'Cavern Slate',
    swatch: '#5E5673',
    ramp: [
      [46, 40, 58],
      [90, 82, 112],
      [136, 126, 158],
    ],
  },
] as const;

const PALETTE_BY_ID = new Map<SkinPaletteId, SkinPaletteDef>(
  SKIN_PALETTES.map((p) => [p.id, p])
);

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

/**
 * Returns a soft confidence weight [0..1] indicating how strongly an RGB pixel belongs
 * to painted warm-peach/fair skin in inked tabletop RPG character art, while excluding
 * dark ink lines, steel armor, bright gold/yellow trim, crimson cloaks, and dark brown leather.
 */
export function computeSkinToneWeight(r: number, g: number, b: number): number {
  if (r <= g || g < b || r - b < 14 || r < 115) return 0;

  const [h, s, l] = rgbToHsl(r, g, b);
  // Exclude dark ink/brown leather (L < 0.42), pure white glare, and overly saturated red/orange magic.
  if (l < 0.40 || l > 0.93 || s < 0.12 || s > 0.72) return 0;
  if (h < 2 || h > 42) return 0;

  // Classic YCbCr chrominance skin envelope
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (cb < 76 || cb > 130 || cr < 131 || cr > 176) return 0;

  // Smooth feathered ramps prevent harsh banding on cheek/jaw transitions
  const lWeight = smoothstep(0.41, 0.52, l) * (1 - smoothstep(0.86, 0.93, l));
  const sWeight = smoothstep(0.12, 0.21, s) * (1 - smoothstep(0.56, 0.70, s));
  const hWeight = smoothstep(2, 9, h) * (1 - smoothstep(32, 41, h));
  const crWeight = smoothstep(131, 138, cr) * (1 - smoothstep(166, 176, cr));
  const cbWeight = smoothstep(78, 88, cb) * (1 - smoothstep(122, 130, cb));

  return clamp(lWeight * sWeight * hWeight * crWeight * cbWeight, 0, 1);
}

/**
 * Soft confidence weight [0..1] for olive/yellow-green ancestry skin (Goblin, Orc)
 * while sparing dark ink lines, steel armor, crimson eyes/cloaks, and blue/violet robes.
 */
export function computeGreenSkinWeight(r: number, g: number, b: number): number {
  if (g <= b || g < 72 || g - b < 14) return 0;
  const [h, s, l] = rgbToHsl(r, g, b);
  if (h < 54 || h > 118 || s < 0.14 || s > 0.72 || l < 0.30 || l > 0.84) return 0;

  const hWeight = smoothstep(54, 66, h) * (1 - smoothstep(100, 118, h));
  const sWeight = smoothstep(0.14, 0.24, s) * (1 - smoothstep(0.58, 0.72, s));
  const lWeight = smoothstep(0.30, 0.40, l) * (1 - smoothstep(0.74, 0.84, l));
  return clamp(hWeight * sWeight * lWeight, 0, 1);
}

function sampleRamp(
  ramp: NonNullable<SkinPaletteDef['ramp']>,
  t: number
): [number, number, number] {
  const clamped = clamp(t, 0, 1);
  if (clamped <= 0.5) {
    const u = clamped * 2;
    return [
      ramp[0][0] + (ramp[1][0] - ramp[0][0]) * u,
      ramp[0][1] + (ramp[1][1] - ramp[0][1]) * u,
      ramp[0][2] + (ramp[1][2] - ramp[0][2]) * u,
    ];
  }
  const u = (clamped - 0.5) * 2;
  return [
    ramp[1][0] + (ramp[2][0] - ramp[1][0]) * u,
    ramp[1][1] + (ramp[2][1] - ramp[1][1]) * u,
    ramp[1][2] + (ramp[2][2] - ramp[1][2]) * u,
  ];
}

/**
 * In-place painterly skin-tone palette swap over RGBA pixel buffer.
 * Preserves alpha transparency, dark ink outlines, armor, robes, and original shading contrast.
 */
export function applySkinPaletteToPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  paletteId: SkinPaletteId,
  options?: { allowBarefootLowerZone?: boolean; baseSkinFamily?: BaseSkinFamily }
): void {
  if (paletteId === 'default') return;
  const palette = PALETTE_BY_ID.get(paletteId);
  if (!palette?.ramp) return;

  const ramp = palette.ramp;
  const allowLower = options?.allowBarefootLowerZone ?? false;
  const baseSkinFamily = options?.baseSkinFamily ?? 'humanoid';
  const lowerStartY = Math.floor(height * 0.74);

  for (let y = 0; y < height; y++) {
    // Softly attenuate boot/ground region unless character is barefoot (e.g. unarmored monk)
    const verticalScale =
      allowLower || y < lowerStartY
        ? 1
        : 1 - 0.72 * smoothstep(lowerStartY, height, y);

    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4;
      if (data[off + 3] < 24) continue;

      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];

      const rawWeight =
        baseSkinFamily === 'green_skin'
          ? computeGreenSkinWeight(r, g, b)
          : computeSkinToneWeight(r, g, b);
      const w = rawWeight * verticalScale;
      if (w <= 0.01) continue;

      // Normalize original painted skin luminance into [0..1] to preserve highlights & brow shadows
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const minLum = baseSkinFamily === 'green_skin' ? 0.34 : 0.44;
      const maxLum = baseSkinFamily === 'green_skin' ? 0.76 : 0.86;
      const t = clamp((lum - minLum) / (maxLum - minLum), 0, 1);
      const [tr, tg, tb] = sampleRamp(ramp, t);

      data[off] = Math.round(r * (1 - w) + tr * w);
      data[off + 1] = Math.round(g * (1 - w) + tg * w);
      data[off + 2] = Math.round(b * (1 - w) + tb * w);
    }
  }
}
