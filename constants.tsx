
import { AspectRatio } from './types';

export const ASPECT_RATIOS: { label: string; value: AspectRatio }[] = [
  { label: 'Square (1:1)', value: '1:1' },
  { label: 'Poster (2:3)', value: '2:3' },
  { label: 'Landscape (3:2)', value: '3:2' },
  { label: 'Classic (3:4)', value: '3:4' },
  { label: 'Standard (4:3)', value: '4:3' },
  { label: 'Reels (9:16)', value: '9:16' },
  { label: 'YouTube (16:9)', value: '16:9' },
  { label: 'Ultrawide (21:9)', value: '21:9' },
];

export const IMAGE_SIZES: string[] = ['1K', '2K', '4K'];

export const FONT_FAMILIES = [
  'Inter',
  'Plus Jakarta Sans',
  'Impact',
  'Arial Black',
  'Verdana',
  'Georgia',
];

export const LOADING_MESSAGES = [
  "Visualizing your creative vision...",
  "Rendering high-quality details...",
  "Applying professional color grading...",
  "Generating lighting and shadows...",
  "Polishing the final masterpiece...",
  "Analyzing visual data...",
  "Fetching real-time world knowledge...",
];
