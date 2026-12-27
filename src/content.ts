import { getVideoContentRect } from './core/geometry.ts';
import { findVideo, getVideoId } from './core/video.ts';
import type { MaskRegion, Mode } from './core/types.ts';
import { MaskUI } from './ui/mask-ui.ts';

type Settings = { regions: MaskRegion[]; mode: Mode };
type ExtensionAPI = {
  storage: { local: {
    get: (key: string) => Promise<Record<string, unknown>>;
    set: (data: Record<string, unknown>) => Promise<void>;
  }; onChanged?: { addListener: (fn: (changes: Record<string, { newValue?: unknown }>, area: string) => void) => void } };
  runtime: { onMessage: { addListener: (fn: (
    message: { kind?: string }, sender: unknown, respond: (value: unknown) => void
  ) => void) => void } };
};
const api = (globalThis as unknown as { chrome?: ExtensionAPI }).chrome;
let video: HTMLVideoElement | null = null;
let videoKey = '';
let generation = 0;
let revision = 0;
let enabledRevision = 0;
let state: Settings = { regions: [], mode: 'both' };
let temporary = false;
let frame = 0;

const ui = new MaskUI((regions, mode) => {
  revision++;
  state = { regions, mode };
  ui.update(regions, mode);
  if (videoKey && api) void api.storage.local.set({ ['video-mask:' + videoKey]: state }).catch(console.warn);
}, enabled => {
  enabledRevision++;
  if (api) void api.storage.local.set({ 'video-mask:enabled': enabled }).catch(console.warn);
});
ui.update(state.regions, state.mode);
if (api) {
  const loadEnabledRevision = enabledRevision;
  void api.storage.local.get('video-mask:enabled').then(result => {
    if (enabledRevision === loadEnabledRevision && typeof result['video-mask:enabled'] === 'boolean') {
      ui.setEnabled(result['video-mask:enabled'] as boolean);
    }
  }).catch(console.warn);
  api.storage.onChanged?.addListener((changes, area) => {
    const value = changes['video-mask:enabled']?.newValue;
    if (area === 'local' && typeof value === 'boolean') {
      enabledRevision++;
      ui.setEnabled(value);
    }
  });
}

function scheduleLayout() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    ui.layout(video?.isConnected ? getVideoContentRect(video) : null, video?.getBoundingClientRect());
  });
}
const resize = new ResizeObserver(scheduleLayout);
function reconcile() {
  const next = findVideo();
  const key = next ? getVideoId() : '';
  if (next !== video || key !== videoKey) {
    if (video) {
      resize.unobserve(video);
      video.removeEventListener('resize', scheduleLayout);
      video.removeEventListener('loadedmetadata', scheduleLayout);
    }
    video = next;
    videoKey = key;
    const current = ++generation;
    state = { regions: [], mode: 'both' };
    ui.update(state.regions, state.mode);
    if (video) {
      resize.observe(video);
      video.addEventListener('resize', scheduleLayout);
      video.addEventListener('loadedmetadata', scheduleLayout);
      const loadRevision = revision;
      if (api) void api.storage.local.get('video-mask:' + key).then(result => {
        if (current !== generation || revision !== loadRevision) return;
        const saved = result['video-mask:' + key] as Settings | undefined;
        if (saved && Array.isArray(saved.regions) && ['both', 'zh', 'en', 'none'].includes(saved.mode)) {
          state = saved;
          ui.update(state.regions, state.mode);
        }
      }).catch(console.warn);
    }
  }
  scheduleLayout();
}
let pending = 0;
function scheduleReconcile() {
  if (pending) return;
  pending = window.setTimeout(() => { pending = 0; reconcile(); }, 120);
}
const observer = new MutationObserver(scheduleReconcile);
observer.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('resize', scheduleLayout);
window.addEventListener('scroll', scheduleLayout, true);
window.addEventListener('scroll', scheduleReconcile, true);
window.addEventListener('resize', scheduleReconcile);
window.addEventListener('popstate', scheduleReconcile);
document.addEventListener('fullscreenchange', () => {
  const full = document.fullscreenElement;
  ui.mount(full instanceof HTMLElement && !(full instanceof HTMLVideoElement) ? full : document.documentElement);
  scheduleLayout();
});
// SPA navigation can change the URL without a DOM mutation.
let lastUrl = location.href;
window.setInterval(() => {
  if (location.href !== lastUrl) { lastUrl = location.href; scheduleReconcile(); }
}, 1000);

function setMode(mode: Mode) {
  revision++;
  state = { ...state, mode };
  ui.update(state.regions, mode);
  if (videoKey && api) void api.storage.local.set({ ['video-mask:' + videoKey]: state }).catch(console.warn);
}
function temporaryMask(value: boolean) {
  if (temporary !== value) { temporary = value; ui.setTemporary(value); }
}
window.addEventListener('keydown', event => {
  const target = event.composedPath()[0];
  if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
  if (!video || !event.altKey || event.ctrlKey || event.metaKey) return;
  const modes: Record<string, Mode> = { Digit1: 'both', Digit2: 'zh', Digit3: 'en', Digit4: 'none' };
  if (modes[event.code]) { event.preventDefault(); setMode(modes[event.code]); }
  if (event.code === 'KeyM' && !event.repeat) { event.preventDefault(); ui.toggleEditor(); }
  if (event.code === 'KeyV') { event.preventDefault(); temporaryMask(true); }
}, true);
window.addEventListener('keyup', event => {
  if (event.code === 'KeyV' || event.key === 'Alt') temporaryMask(false);
}, true);
window.addEventListener('blur', () => temporaryMask(false));
api?.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message.kind === 'video-mask-edit') {
    reconcile();
    if (video) ui.toggleEditor();
    respond({ ok: !!video });
  }
});
reconcile();
