/**
 * ARmonize – Color-Blind Accessibility Palettes & Shape Cues (7 Modes)
 *
 * Provides scientifically validated high-contrast palettes for:
 * 1. Standard AR (Default Crimson)
 * 2. Universal Color-Blind Safe (Okabe-Ito)
 * 3. Protanopia (Red-Blind Safe)
 * 4. Deuteranopia (Green-Blind Safe)
 * 5. Tritanopia (Blue-Yellow Safe)
 * 6. Achromatopsia (Balanced Luminance Grayscale + Patterns)
 * 7. High-Contrast Low Vision (21:1 Monochrome AAA)
 */

export const COLOR_BLIND_MODES = {
  standard: {
    id: 'standard',
    label: 'Standard AR (Purple & Black)',
    shortLabel: 'Default',
    description: 'Signature Royal Purple & Obsidian Black theme with Cyan & Emerald tracking cues.',
    accentRgb: '147 51 234',      // #9333EA
    accentDarkRgb: '88 28 135',   // #581C87
    primaryHex: '#A855F7',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#00E5FF',
    openHex: '#00FF7F',
    muteHex: '#FF4444',
    perfectHex: '#F59E0B',
    successHex: '#10B981',
    zoneActiveHex: '#00FF7F',
    guitarBodyStops: [
      'rgba(24, 10, 42, 0.92)',
      'rgba(88, 28, 135, 0.85)',
      'rgba(46, 16, 78, 0.92)',
      'rgba(8, 4, 15, 0.96)',
    ],
    guitarRimHex: '#A855F7',
    guitarGlowRgba: 'rgba(168, 85, 247, 0.65)',
    pickguardFill: 'rgba(126, 34, 206, 0.72)',
    headstockFill: 'rgba(12, 6, 22, 0.98)',
    stringColors: ['#C084FC', '#A855F7', '#F4A261', '#E9C46A', '#D4A373', '#CBA328'],
    fingerColors: {
      index: '#00E5FF',
      middle: '#00FF7F',
      ring: '#FFD700',
      pinky: '#C084FC',
      thumb: '#A0A0A0',
    },
    useShapeCues: false,
    swatches: ['#9333EA', '#00E5FF', '#00FF7F', '#C084FC'],
  },

  'okabe-ito': {
    id: 'okabe-ito',
    label: 'Universal Color-Blind (Okabe-Ito)',
    shortLabel: 'CB Safe',
    description: 'Protan, Deutan & Tritan safe: Blue / Orange / Sky / Yellow palette with shape badges.',
    accentRgb: '0 114 178',      // #0072B2
    accentDarkRgb: '0 64 112',
    primaryHex: '#0072B2',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#56B4E9',     // Sky Blue
    openHex: '#F0E442',          // High-contrast Okabe-Ito Yellow
    muteHex: '#E69F00',          // High-contrast Orange
    perfectHex: '#F0E442',
    successHex: '#56B4E9',
    zoneActiveHex: '#F0E442',
    guitarBodyStops: [
      'rgba(6, 18, 38, 0.92)',
      'rgba(12, 52, 98, 0.88)',
      'rgba(8, 28, 58, 0.94)',
      'rgba(4, 10, 20, 0.97)',
    ],
    guitarRimHex: '#56B4E9',
    guitarGlowRgba: 'rgba(86, 180, 233, 0.70)',
    pickguardFill: 'rgba(230, 159, 0, 0.72)',
    headstockFill: 'rgba(6, 16, 34, 0.98)',
    stringColors: ['#56B4E9', '#0072B2', '#FFFFFF', '#F0E442', '#E69F00', '#D55E00'],
    fingerColors: {
      index: '#56B4E9',
      middle: '#F0E442',
      ring: '#E69F00',
      pinky: '#FFFFFF',
      thumb: '#CBD5E1',
    },
    useShapeCues: true,
    swatches: ['#0072B2', '#56B4E9', '#F0E442', '#E69F00'],
  },

  protanopia: {
    id: 'protanopia',
    label: 'Protanopia (Red-Blind Safe)',
    shortLabel: 'Protan',
    description: 'Eliminates dark/muddy reds with Vivid Indigo, Bright Gold & Ice Cyan + shape cues.',
    accentRgb: '79 70 229',      // #4F46E5
    accentDarkRgb: '49 46 129',
    primaryHex: '#4F46E5',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#FDE047',     // Bright Lemon Gold
    openHex: '#67E8F9',          // Ice Cyan
    muteHex: '#F59E0B',          // Warm Amber
    perfectHex: '#FDE047',
    successHex: '#67E8F9',
    zoneActiveHex: '#FDE047',
    guitarBodyStops: [
      'rgba(14, 12, 42, 0.92)',
      'rgba(49, 46, 129, 0.86)',
      'rgba(24, 22, 74, 0.94)',
      'rgba(8, 7, 24, 0.97)',
    ],
    guitarRimHex: '#818CF8',
    guitarGlowRgba: 'rgba(129, 140, 248, 0.70)',
    pickguardFill: 'rgba(253, 224, 71, 0.62)',
    headstockFill: 'rgba(14, 12, 38, 0.98)',
    stringColors: ['#818CF8', '#67E8F9', '#E0E7FF', '#FEF08A', '#FDE047', '#F59E0B'],
    fingerColors: {
      index: '#67E8F9',
      middle: '#FDE047',
      ring: '#F59E0B',
      pinky: '#FFFFFF',
      thumb: '#CBD5E1',
    },
    useShapeCues: true,
    swatches: ['#4F46E5', '#67E8F9', '#FDE047', '#F59E0B'],
  },

  deuteranopia: {
    id: 'deuteranopia',
    label: 'Deuteranopia (Green-Blind Safe)',
    shortLabel: 'Deutan',
    description: 'Replaces Green/Red pairs with Royal Blue, Bright Sky & Gold Yellow + shape cues.',
    accentRgb: '37 99 235',      // #2563EB
    accentDarkRgb: '30 58 138',
    primaryHex: '#2563EB',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#FACC15',     // Bright Gold Yellow
    openHex: '#38BDF8',          // Vivid Sky Blue
    muteHex: '#FB923C',          // Distinct Orange
    perfectHex: '#FACC15',
    successHex: '#38BDF8',
    zoneActiveHex: '#FACC15',
    guitarBodyStops: [
      'rgba(10, 18, 42, 0.92)',
      'rgba(30, 64, 150, 0.85)',
      'rgba(15, 30, 80, 0.92)',
      'rgba(5, 10, 24, 0.96)',
    ],
    guitarRimHex: '#38BDF8',
    guitarGlowRgba: 'rgba(56, 189, 248, 0.70)',
    pickguardFill: 'rgba(250, 204, 21, 0.65)',
    headstockFill: 'rgba(10, 18, 40, 0.98)',
    stringColors: ['#3B82F6', '#38BDF8', '#E0F2FE', '#FEF08A', '#FACC15', '#FB923C'],
    fingerColors: {
      index: '#38BDF8',
      middle: '#FACC15',
      ring: '#FB923C',
      pinky: '#FFFFFF',
      thumb: '#94A3B8',
    },
    useShapeCues: true,
    swatches: ['#2563EB', '#38BDF8', '#FACC15', '#FB923C'],
  },

  tritanopia: {
    id: 'tritanopia',
    label: 'Blue-Yellow Safe (Tritanopia)',
    shortLabel: 'Tritan',
    description: 'Replaces Blue/Yellow pairs with Vivid Rose, Bright Teal & White + shape cues.',
    accentRgb: '225 29 72',      // #E11D48
    accentDarkRgb: '159 18 57',
    primaryHex: '#E11D48',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#2DD4BF',     // Bright Teal
    openHex: '#2DD4BF',
    muteHex: '#FDA4AF',
    perfectHex: '#FFFFFF',
    successHex: '#2DD4BF',
    zoneActiveHex: '#2DD4BF',
    guitarBodyStops: [
      'rgba(38, 8, 22, 0.92)',
      'rgba(136, 19, 55, 0.86)',
      'rgba(76, 5, 25, 0.94)',
      'rgba(18, 2, 10, 0.97)',
    ],
    guitarRimHex: '#FB7185',
    guitarGlowRgba: 'rgba(251, 113, 133, 0.70)',
    pickguardFill: 'rgba(45, 212, 191, 0.65)',
    headstockFill: 'rgba(32, 6, 18, 0.98)',
    stringColors: ['#F43F5E', '#FB7185', '#FFE4E6', '#99F6E4', '#2DD4BF', '#14B8A6'],
    fingerColors: {
      index: '#2DD4BF',
      middle: '#FFFFFF',
      ring: '#FB7185',
      pinky: '#99F6E4',
      thumb: '#CBD5E1',
    },
    useShapeCues: true,
    swatches: ['#E11D48', '#FB7185', '#2DD4BF', '#FFFFFF'],
  },

  achromatopsia: {
    id: 'achromatopsia',
    label: 'Achromatopsia (Grayscale + Patterns)',
    shortLabel: 'Achroma',
    description: 'Balanced multi-tone grayscale with distinct geometric shapes & dashed string cues.',
    accentRgb: '100 116 139',    // #64748B
    accentDarkRgb: '51 65 85',
    primaryHex: '#64748B',
    onPrimaryTextHex: '#FFFFFF',
    secondaryHex: '#E2E8F0',
    openHex: '#F8FAFC',
    muteHex: '#94A3B8',
    perfectHex: '#F1F5F9',
    successHex: '#E2E8F0',
    zoneActiveHex: '#F8FAFC',
    guitarBodyStops: [
      'rgba(30, 34, 42, 0.94)',
      'rgba(71, 85, 105, 0.88)',
      'rgba(39, 46, 58, 0.94)',
      'rgba(15, 18, 24, 0.97)',
    ],
    guitarRimHex: '#CBD5E1',
    guitarGlowRgba: 'rgba(203, 213, 225, 0.60)',
    pickguardFill: 'rgba(148, 163, 184, 0.55)',
    headstockFill: 'rgba(22, 26, 32, 0.98)',
    stringColors: ['#F8FAFC', '#CBD5E1', '#94A3B8', '#E2E8F0', '#CBD5E1', '#94A3B8'],
    fingerColors: {
      index: '#F8FAFC',
      middle: '#CBD5E1',
      ring: '#94A3B8',
      pinky: '#E2E8F0',
      thumb: '#64748B',
    },
    useShapeCues: true,
    swatches: ['#F8FAFC', '#CBD5E1', '#64748B', '#334155'],
  },

  'high-contrast': {
    id: 'high-contrast',
    label: 'High-Contrast Low Vision (AAA)',
    shortLabel: 'Hi-Con',
    description: 'Maximum luminance contrast (21:1) with Pure White/Black & shape indicators.',
    accentRgb: '255 255 255',    // #FFFFFF
    accentDarkRgb: '161 161 170',
    primaryHex: '#FFFFFF',
    onPrimaryTextHex: '#000000',
    secondaryHex: '#FFFFFF',
    openHex: '#FFFFFF',
    muteHex: '#D4D4D8',
    perfectHex: '#FFFFFF',
    successHex: '#FFFFFF',
    zoneActiveHex: '#FFFFFF',
    guitarBodyStops: [
      'rgba(18, 18, 20, 0.96)',
      'rgba(48, 48, 54, 0.92)',
      'rgba(24, 24, 28, 0.96)',
      'rgba(6, 6, 8, 0.98)',
    ],
    guitarRimHex: '#FFFFFF',
    guitarGlowRgba: 'rgba(255, 255, 255, 0.75)',
    pickguardFill: 'rgba(228, 228, 231, 0.35)',
    headstockFill: 'rgba(12, 12, 14, 0.98)',
    stringColors: ['#FFFFFF', '#E4E4E7', '#D4D4D8', '#FFFFFF', '#E4E4E7', '#D4D4D8'],
    fingerColors: {
      index: '#FFFFFF',
      middle: '#E4E4E7',
      ring: '#D4D4D8',
      pinky: '#A1A1AA',
      thumb: '#71717A',
    },
    useShapeCues: true,
    swatches: ['#FFFFFF', '#D4D4D8', '#71717A', '#18181B'],
  },
};

export const COLOR_BLIND_MODE_ORDER = [
  'standard',
  'okabe-ito',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
  'high-contrast',
];

export function getColorBlindPalette(modeId = 'standard', theme = 'dark') {
  const base = COLOR_BLIND_MODES[modeId] || COLOR_BLIND_MODES.standard;
  if (modeId === 'high-contrast' && theme === 'light') {
    return {
      ...base,
      accentRgb: '9 9 11',
      accentDarkRgb: '39 39 42',
      primaryHex: '#09090B',
      onPrimaryTextHex: '#FFFFFF',
    };
  }
  return base;
}

export function getNextColorBlindMode(currentModeId = 'standard') {
  const idx = COLOR_BLIND_MODE_ORDER.indexOf(currentModeId);
  if (idx === -1) return COLOR_BLIND_MODE_ORDER[1];
  return COLOR_BLIND_MODE_ORDER[(idx + 1) % COLOR_BLIND_MODE_ORDER.length];
}

