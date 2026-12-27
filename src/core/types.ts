export type RegionType = 'zh' | 'en' | 'custom';
export type MaskMode = 'both' | 'zh' | 'en' | 'none';
export type Mode = MaskMode;
export type MaskStyle = 'solid' | 'blur';

/** Coordinates are fractions of the full video image. */
export interface MaskRegion {
  id: string;
  name: string;
  type: RegionType;
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
  style: MaskStyle;
  color: string;
}

export interface VideoRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
