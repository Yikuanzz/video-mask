import type { MaskRegion, VideoRect } from './types.ts';

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function positionValue(value: string, freeSpace: number): number {
  if (value === 'left' || value === 'top') return 0;
  if (value === 'right' || value === 'bottom') return freeSpace;
  if (value === 'center') return freeSpace / 2;
  if (value.endsWith('%')) return freeSpace * (parseFloat(value) || 0) / 100;
  const pixels = parseFloat(value);
  return Number.isFinite(pixels) ? pixels : freeSpace / 2;
}

/** Resolve common CSS object-position values against the remaining space. */
function positionOffsets(position: string, freeX: number, freeY: number): [number, number] {
  const parts = position.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!parts.length) return [freeX / 2, freeY / 2];
  if (parts.length >= 3) {
    let x = freeX / 2;
    let y = freeY / 2;
    for (let i = 0; i < parts.length; i++) {
      const edge = parts[i];
      if (!['left', 'right', 'top', 'bottom'].includes(edge)) continue;
      const next = parts[i + 1];
      const hasOffset = next !== undefined && /^[-+.\d]/.test(next);
      const space = edge === 'left' || edge === 'right' ? freeX : freeY;
      const offset = hasOffset ? positionValue(next, space) : 0;
      if (hasOffset) i++;
      if (edge === 'left') x = offset;
      if (edge === 'right') x = freeX - offset;
      if (edge === 'top') y = offset;
      if (edge === 'bottom') y = freeY - offset;
    }
    return [x, y];
  }
  if (parts.length === 1) {
    return ['top', 'bottom'].includes(parts[0])
      ? [freeX / 2, positionValue(parts[0], freeY)]
      : [positionValue(parts[0], freeX), freeY / 2];
  }
  if (['top', 'bottom'].includes(parts[0]) || ['left', 'right'].includes(parts[1])) {
    return [positionValue(parts[1], freeX), positionValue(parts[0], freeY)];
  }
  return [positionValue(parts[0], freeX), positionValue(parts[1], freeY)];
}

/** Full image rectangle, which may extend outside the box for object-fit: cover. */
export function calculateContentRect(
  box: VideoRect,
  intrinsicWidth: number,
  intrinsicHeight: number,
  fit = 'contain',
  position = '50% 50%',
): VideoRect | null {
  if (box.width <= 0 || box.height <= 0 || intrinsicWidth <= 0 || intrinsicHeight <= 0) return null;
  let width = box.width;
  let height = box.height;
  if (fit !== 'fill') {
    let scale = 1;
    if (fit === 'cover') scale = Math.max(box.width / intrinsicWidth, box.height / intrinsicHeight);
    else if (fit === 'scale-down') scale = Math.min(1, box.width / intrinsicWidth, box.height / intrinsicHeight);
    else if (fit !== 'none') scale = Math.min(box.width / intrinsicWidth, box.height / intrinsicHeight);
    width = intrinsicWidth * scale;
    height = intrinsicHeight * scale;
  }
  const [x, y] = positionOffsets(position, box.width - width, box.height - height);
  return { left: box.left + x, top: box.top + y, width, height };
}

/** Video content box in viewport coordinates, accounting for borders and padding. */
export function getVideoContentRect(video: HTMLVideoElement): VideoRect | null {
  const bounds = video.getBoundingClientRect();
  const style = video.ownerDocument.defaultView?.getComputedStyle(video);
  if (!style || !video.offsetWidth || !video.offsetHeight) return null;
  const sx = bounds.width / video.offsetWidth;
  const sy = bounds.height / video.offsetHeight;
  const px = (value: string) => parseFloat(value) || 0;
  const pl = px(style.paddingLeft), pr = px(style.paddingRight);
  const pt = px(style.paddingTop), pb = px(style.paddingBottom);
  // Compute object-fit in layout pixels before applying any axis-aligned scaling.
  const local = calculateContentRect(
    { left: 0, top: 0, width: video.clientWidth - pl - pr, height: video.clientHeight - pt - pb },
    video.videoWidth, video.videoHeight, style.objectFit || 'fill', style.objectPosition || '50% 50%',
  );
  if (!local) return null;
  return {
    left: bounds.left + (video.clientLeft + pl + local.left) * sx,
    top: bounds.top + (video.clientTop + pt + local.top) * sy,
    width: local.width * sx,
    height: local.height * sy,
  };
}

export function resolveMaskRect(region: Pick<MaskRegion, 'x' | 'y' | 'width' | 'height'>, rect: VideoRect): VideoRect {
  return {
    left: rect.left + region.x * rect.width,
    top: rect.top + region.y * rect.height,
    width: region.width * rect.width,
    height: region.height * rect.height,
  };
}

export function pointToUnit(x: number, y: number, rect: VideoRect): { x: number; y: number } {
  return {
    x: rect.width > 0 ? clamp((x - rect.left) / rect.width) : 0,
    y: rect.height > 0 ? clamp((y - rect.top) / rect.height) : 0,
  };
}
