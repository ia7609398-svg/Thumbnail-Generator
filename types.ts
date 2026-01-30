
export type AspectRatio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9';
export type ImageSize = '1K' | '2K' | '4K';

export interface OverlayText {
  id: string;
  text: string;
  fontSize: number;
  color: string;
  fontFamily: string;
  x: number;
  y: number;
  fontWeight: string;
  shadow: boolean;
}

export enum StylePreset {
  GAMING = 'Gaming / High Energy',
  TECH = 'Clean Tech / Minimal',
  VLOG = 'Lifestyle / Aesthetic',
  BUSINESS = 'Professional / Business',
  CINEMATIC = 'Dramatic / Movie Style',
  CUSTOM = 'Custom / Abstract'
}

export type AppTab = 'studio' | 'vision' | 'motion' | 'live' | 'chat';

export interface GroundingSource {
  title: string;
  uri: string;
}
