/** Choose the visible primary video, ignoring hidden preview and advertisement elements. */
export function findVideo(root: Document = document): HTMLVideoElement | null {
  const view = root.defaultView;
  if (!view) return null;
  let best: HTMLVideoElement | null = null;
  let bestScore = 0;
  for (const video of root.querySelectorAll('video')) {
    const rect = video.getBoundingClientRect();
    const style = view.getComputedStyle(video);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    const visibleWidth = Math.max(0, Math.min(rect.right, view.innerWidth) - Math.max(rect.left, 0));
    const visibleHeight = Math.max(0, Math.min(rect.bottom, view.innerHeight) - Math.max(rect.top, 0));
    const area = visibleWidth * visibleHeight;
    if (area < 100) continue;
    const score = area * (!video.paused && !video.ended ? 1.25 : 1);
    if (score > bestScore) {
      best = video;
      bestScore = score;
    }
  }
  return best;
}

/** The container can host an overlay when the player enters element fullscreen. */
export function getPlayerContainer(video: HTMLVideoElement): HTMLElement {
  return video.closest<HTMLElement>('.bpx-player-container')
    ?? video.closest<HTMLElement>('#bilibili-player')
    ?? video.closest<HTMLElement>('.html5-video-player')
    ?? video.parentElement
    ?? video.ownerDocument.documentElement;
}

/** Stable across Bilibili quality changes and different parts of a multi-part video. */
export function videoIdFromUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return input;
  }
  if (/(^|\.)bilibili\.com$/i.test(url.hostname)) {
    const bv = url.pathname.match(/\/(BV[\da-zA-Z]+)/i)?.[1];
    if (bv) {
      const part = Math.max(1, parseInt(url.searchParams.get('p') || '1', 10) || 1);
      return 'bilibili:' + bv + ':p' + part;
    }
    const episode = url.pathname.match(/\/(ep\d+)/i)?.[1];
    if (episode) return 'bilibili:' + episode.toLowerCase();
  }
  if (/(^|\.)youtube\.com$/i.test(url.hostname)) {
    const videoId = url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|live)\/([^/]+)/)?.[1];
    if (videoId) return 'youtube:' + videoId;
  }
  // Preserve meaningful query parameters for generic pages containing multiple videos.
  return url.origin + url.pathname + url.search;
}

export function getVideoId(): string {
  return videoIdFromUrl(location.href);
}
