import type { MaskRegion, Mode } from '../core/types.ts';

type Rect = { left: number; top: number; width: number; height: number };
type Point = { x: number; y: number };
type Drag = { kind: 'draw' | 'move' | 'resize'; start: Point; original?: MaskRegion; corner?: string; pointer: number };

const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
const modes: [Mode, string][] = [['both', '双语'], ['zh', '仅中文'], ['en', '仅英文'], ['none', '无字幕']];
const names = { zh: '中文区域', en: '英文区域', custom: '自定义区域' };

const css = `
:host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; }
* { box-sizing: border-box; }
.frame { position: absolute; pointer-events: none; }
.masks, .editor { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.mask, .region { position: absolute; }
.mask { pointer-events: none; }
.editor.active { pointer-events: auto; cursor: crosshair; touch-action: none; background: #10243b18; }
.region { border: 2px solid #62d5ff; background: #168dc32c; cursor: move; touch-action: none; }
.region.en { border-color: #68e2a5; background: #35c8812b; }
.region.custom { border-color: #ffcd6b; background: #e8a32b2b; }
.region.selected { outline: 1px solid white; z-index: 1; }
.tag { position: absolute; top: 0; left: 0; max-width: 100%; overflow: hidden; white-space: nowrap; color: white; background: #172638d9; font: 12px/18px system-ui, sans-serif; padding: 0 4px; pointer-events: none; }
.handle { position: absolute; width: 12px; height: 12px; border: 1px solid #243649; background: white; border-radius: 2px; }
.handle.nw { top: 0; left: 0; cursor: nwse-resize; }
.handle.ne { top: 0; right: 0; cursor: nesw-resize; }
.handle.sw { bottom: 0; left: 0; cursor: nesw-resize; }
.handle.se { bottom: 0; right: 0; cursor: nwse-resize; }
.preview { position: absolute; border: 2px dashed white; background: #399ee54d; pointer-events: none; }
.bar {
  --surface: #202735; --field: #2c3545; --line: #465166; --muted: #aebacf;
  --text: #f2f5fc; --accent: #bebaF6; --ink: #202137;
  position: absolute; top: 12px; left: 12px; z-index: 2;
  width: 320px; max-width: calc(100% - 24px); max-height: calc(100% - 24px);
  overflow: auto; pointer-events: auto; color: var(--text); background: #202735f5;
  border: 1px solid #465166; border-radius: 12px; padding: 12px;
  box-shadow: 0 8px 28px #0b102448, 0 1px 4px #0b102433;
  font: 13px/1.45 Inter, system-ui, -apple-system, 'Microsoft YaHei', sans-serif;
  color-scheme: dark;
}
.row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.bar > .row:first-child { justify-content: space-between; }
.bar.collapsed { width: auto; }
.bar > .row:nth-child(2) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-top: 12px; }
.bar > .row:nth-child(2) button:last-child { grid-column: 1 / -1; margin-top: 4px; }
.title { display: inline-flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 700; }
.title::before {
  content: ''; width: 20px; height: 20px; border-radius: 5px; background: var(--accent);
  box-shadow: inset 0 0 0 5px var(--accent), inset 0 0 0 7px var(--ink);
}
button, input { font: inherit; color: inherit; }
button, select, input[type=text] {
  min-width: 0; height: 32px; background: var(--field); border: 1px solid var(--line);
  border-radius: 6px; padding: 0 10px;
}
button { cursor: pointer; white-space: nowrap; }
button:hover, select:hover, input[type=text]:hover { border-color: #8290a8; background-color: #364155; }
button[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: var(--ink); font-weight: 650; }
button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
button:disabled { opacity: .5; cursor: not-allowed; }
.details { display: grid; gap: 12px; border-top: 1px solid var(--line); padding-top: 12px; margin-top: 12px; }
.section-title { color: var(--text); font-size: 13px; font-weight: 650; }
.hint { color: var(--muted); font-size: 12px; line-height: 1.6; }
.details .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; align-items: end; }
.details .row:has(> :only-child) { grid-template-columns: 1fr; }
label { display: flex; flex-direction: column; align-items: stretch; gap: 4px; min-width: 0; color: var(--muted); font-size: 12px; }
select {
  appearance: none; width: 100%; padding-right: 28px; color: var(--text); cursor: pointer;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' fill='none' stroke='%23b9c5d9' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 8px center;
}
.dropdown { position: relative; min-width: 0; }
.dropdown-trigger { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--text); text-align: left; }
.dropdown-trigger::after { content: ''; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); margin: -4px 2px 0 0; flex: none; }
.dropdown-trigger[aria-expanded=true] { border-color: var(--accent); }
.dropdown-trigger[aria-expanded=true]::after { transform: rotate(225deg); margin-top: 4px; }
.dropdown-menu { display: grid; gap: 2px; padding: 4px; margin-top: 4px; border: 1px solid var(--line); border-radius: 8px; background: #252e3e; box-shadow: 0 5px 12px #0b102444; }
.dropdown-menu[hidden] { display: none; }
.dropdown-option { width: 100%; height: 28px; border: 0; background: transparent; color: var(--text); text-align: left; }
.dropdown-option[aria-selected=true] { background: #454566; color: #e0ddff; }
.power { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px; }
.power-track { width: 26px; height: 15px; border-radius: 12px; background: #596477; position: relative; }
.power-track::after { content: ''; position: absolute; width: 11px; height: 11px; left: 2px; top: 2px; border-radius: 50%; background: #fff; }
.power[aria-checked=true] .power-track { background: #766fea; }
.power[aria-checked=true] .power-track::after { left: 13px; }
input[type=text] { width: 100%; color: var(--text); }
input[type=checkbox] { accent-color: var(--accent); width: 18px; height: 18px; margin: 6px 0; }
input[type=color] { width: 100%; height: 32px; padding: 3px; background: var(--field); border: 1px solid var(--line); border-radius: 6px; cursor: pointer; }
.details .row > button { color: #ffb4b4; }
`;

/** A viewport-aligned, isolated UI. Mount again when the fullscreen element changes. */
export class MaskUI {
  private host = document.createElement('div');
  private root = this.host.attachShadow({ mode: 'open' });
  private frame = document.createElement('div');
  private masks = document.createElement('div');
  private editor = document.createElement('div');
  private bar = document.createElement('div');
  private regions: MaskRegion[] = [];
  private mode: Mode = 'both';
  private editing = false;
  private collapsed = false;
  private temporary = false;
  private enabled = true;
  private closeDropdown: (() => void) | null = null;
  private onEnabledChange: (enabled: boolean) => void;
  private outsidePointer = (event: PointerEvent) => {
    if (!event.composedPath().includes(this.host)) this.closeDropdown?.();
  };
  private selected: string | null = null;
  private drawType: MaskRegion['type'] = 'zh';
  private drag: Drag | null = null;
  private preview: HTMLDivElement | null = null;
  private onChange: (regions: MaskRegion[], mode: Mode) => void;
  private onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.editing) {
      event.preventDefault();
      this.toggleEditor();
    }
  };

  constructor(onChange: (regions: MaskRegion[], mode: Mode) => void, onEnabledChange: (enabled: boolean) => void = () => {}) {
    this.onChange = onChange;
    this.onEnabledChange = onEnabledChange;
    const style = document.createElement('style');
    style.textContent = css;
    this.frame.className = 'frame';
    this.masks.className = 'masks';
    this.editor.className = 'editor';
    this.bar.className = 'bar';
    this.frame.append(this.masks, this.editor, this.bar);
    this.root.append(style, this.frame);
    this.host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    document.documentElement.append(this.host);
    this.editor.addEventListener('pointerdown', this.pointerDown);
    this.editor.addEventListener('pointermove', this.pointerMove);
    this.editor.addEventListener('pointerup', this.pointerUp);
    this.editor.addEventListener('pointercancel', this.pointerCancel);
    this.bar.addEventListener('click', e => e.stopPropagation());
    this.bar.addEventListener('pointerdown', e => e.stopPropagation());
    this.bar.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
    this.root.addEventListener('pointerdown', e => {
      if (!(e.target instanceof Element) || !e.target.closest('.dropdown')) this.closeDropdown?.();
    });
    document.addEventListener('keydown', this.onKey);
    document.addEventListener('pointerdown', this.outsidePointer, true);
    this.render();
  }

  mount(parent: HTMLElement): void {
    if (this.host.parentElement !== parent) parent.append(this.host);
  }

  update(regions: MaskRegion[], mode: Mode): void {
    this.regions = regions.map(r => ({ ...r }));
    this.mode = mode;
    if (!this.regions.some(r => r.id === this.selected)) this.selected = null;
    this.render();
  }

  layout(rect: Rect | null, clip?: Rect): void {
    this.frame.style.display = rect && rect.width > 0 && rect.height > 0 ? '' : 'none';
    if (!rect) return;
    Object.assign(this.frame.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    // Keep cover-mode masks inside the video element while retaining full-image coordinates.
    const top = clip ? Math.max(0, clip.top - rect.top) : 0;
    const left = clip ? Math.max(0, clip.left - rect.left) : 0;
    const right = clip ? Math.max(0, rect.left + rect.width - clip.left - clip.width) : 0;
    const bottom = clip ? Math.max(0, rect.top + rect.height - clip.top - clip.height) : 0;
    this.frame.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
    this.bar.style.top = `${top + 10}px`;
    this.bar.style.left = `${left + 10}px`;
  }

  setTemporary(value: boolean): void {
    if (this.temporary === value) return;
    this.temporary = value;
    this.renderMasks();
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (!value) { this.editing = false; this.pointerCancel(); }
    this.render();
  }

  toggleEditor(): void {
    if (!this.enabled) return;
    this.editing = !this.editing;
    this.collapsed = false;
    this.drag = null;
    this.preview?.remove();
    this.preview = null;
    this.render();
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onKey);
    document.removeEventListener('pointerdown', this.outsidePointer, true);
    this.closeDropdown?.();
    this.host.remove();
  }

  private emit(): void {
    this.render();
    this.onChange(this.regions.map(r => ({ ...r })), this.mode);
  }

  private place(element: HTMLElement, r: Pick<MaskRegion, 'x' | 'y' | 'width' | 'height'>): void {
    Object.assign(element.style, { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` });
  }

  private shouldMask(r: MaskRegion): boolean {
    return r.enabled && (r.type === 'custom' || this.mode === 'none' ||
      (r.type === 'zh' && this.mode === 'en') || (r.type === 'en' && this.mode === 'zh'));
  }

  private renderMasks(): void {
    this.masks.replaceChildren();
    if (!this.enabled || this.temporary || this.editing) return;
    for (const r of this.regions.filter(r => this.shouldMask(r))) {
      const el = document.createElement('div');
      el.className = 'mask';
      this.place(el, r);
      if (r.style === 'blur') {
        el.style.backdropFilter = 'blur(24px)';
        el.style.setProperty('-webkit-backdrop-filter', 'blur(24px)');
        el.style.backgroundColor = '#7773';
      } else el.style.backgroundColor = /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#000000';
      this.masks.append(el);
    }
  }

  private renderRegions(): void {
    this.editor.replaceChildren();
    this.editor.classList.toggle('active', this.editing);
    if (!this.editing) return;
    for (const r of this.regions) {
      const el = document.createElement('div');
      el.className = `region ${r.type}${r.id === this.selected ? ' selected' : ''}`;
      el.dataset.region = r.id;
      this.place(el, r);
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = r.name;
      el.append(tag);
      if (r.id === this.selected) {
        for (const corner of ['nw', 'ne', 'sw', 'se']) {
          const handle = document.createElement('span');
          handle.className = `handle ${corner}`;
          handle.dataset.corner = corner;
          el.append(handle);
        }
      }
      this.editor.append(el);
    }
  }

  private button(text: string, action: () => void, pressed?: boolean): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', action);
    return b;
  }

  private select<T extends string>(options: [T, string][], value: T, change: (v: T) => void): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'dropdown';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'dropdown-trigger';
    trigger.textContent = options.find(([key]) => key === value)?.[1] ?? '请选择';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-haspopup', 'listbox');
    const menu = document.createElement('div');
    menu.className = 'dropdown-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    const items: HTMLButtonElement[] = [];
    const close = () => {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (this.closeDropdown === close) this.closeDropdown = null;
    };
    const open = () => {
      this.closeDropdown?.();
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      this.closeDropdown = close;
    };
    for (const [key, name] of options) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dropdown-option';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(key === value));
      item.textContent = name;
      item.addEventListener('click', () => {
        trigger.textContent = name;
        for (const option of items) option.setAttribute('aria-selected', String(option === item));
        close();
        trigger.focus();
        change(key);
      });
      items.push(item);
      menu.append(item);
    }
    trigger.addEventListener('click', () => { if (menu.hidden) open(); else close(); });
    wrapper.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault(); event.stopPropagation(); close(); trigger.focus(); return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation();
      if (menu.hidden) open();
      const index = items.indexOf(this.root.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % items.length : (index < 0 ? items.length - 1 : (index + items.length - 1) % items.length);
      items[next]?.focus();
    });
    wrapper.addEventListener('focusout', () => {
      queueMicrotask(() => { if (!wrapper.contains(this.root.activeElement)) close(); });
    });
    wrapper.append(trigger, menu);
    return wrapper;
  }

  private row(): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'row';
    return row;
  }

  private label(text: string, control: HTMLElement): HTMLLabelElement {
    const label = document.createElement('label');
    label.append(document.createTextNode(text), control);
    control.querySelector('[role=combobox]')?.setAttribute('aria-label', text);
    return label;
  }

  private renderBar(): void {
    this.closeDropdown?.();
    this.bar.replaceChildren();
    this.bar.classList.toggle('collapsed', this.collapsed);
    const header = this.row();
    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = '字幕遮罩';
    const power = this.button('', () => {
      this.setEnabled(!this.enabled);
      this.onEnabledChange(this.enabled);
    });
    power.className = 'power';
    power.setAttribute('role', 'switch');
    power.setAttribute('aria-checked', String(this.enabled));
    power.setAttribute('aria-label', '字幕遮罩总开关');
    const track = document.createElement('span');
    track.className = 'power-track';
    power.append(document.createTextNode(this.enabled ? '开启' : '关闭'), track);
    header.append(title, power, this.button(this.collapsed ? '展开' : '收起', () => { this.collapsed = !this.collapsed; if (this.collapsed) this.editing = false; this.render(); }));
    this.bar.append(header);
    if (this.collapsed || !this.enabled) return;
    const modeRow = this.row();
    for (const [mode, name] of modes) modeRow.append(this.button(name, () => { this.mode = mode; this.emit(); }, this.mode === mode));
    modeRow.append(this.button(this.editing ? '完成编辑' : '编辑区域', () => this.toggleEditor(), this.editing));
    this.bar.append(modeRow);
    if (!this.editing) return;
    const details = document.createElement('div');
    details.className = 'details';
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = '选择类型后在画面上拖动框选。点击区域可移动或拖动四角调整。Esc 退出。';
    const tools = this.row();
    const types: [MaskRegion['type'], string][] = [['zh', '中文'], ['en', '英文'], ['custom', '自定义']];
    tools.append(this.label('新区域', this.select(types, this.drawType, v => { this.drawType = v; })));
    const sectionTitle = document.createElement('div');
    sectionTitle.className = 'section-title';
    sectionTitle.textContent = '区域设置';
    details.append(sectionTitle, hint, tools);
    if (this.regions.length) {
      const pick = this.row();
      const options: [string, string][] = [['', '选择区域'], ...this.regions.map(r => [r.id, r.name] as [string, string])];
      pick.append(this.label('区域', this.select(options, this.selected ?? '', v => { this.selected = v || null; this.render(); })));
      details.append(pick);
    }
    const region = this.regions.find(r => r.id === this.selected);
    if (region) {
      const change = (patch: Partial<MaskRegion>) => { Object.assign(region, patch); this.emit(); };
      const row = this.row();
      const name = document.createElement('input');
      name.type = 'text';
      name.value = region.name;
      name.maxLength = 40;
      name.addEventListener('change', () => change({ name: name.value.trim() || names[region.type] }));
      const enabled = document.createElement('input');
      enabled.type = 'checkbox';
      enabled.checked = region.enabled;
      enabled.addEventListener('change', () => change({ enabled: enabled.checked }));
      row.append(this.label('名称', name), this.label('启用', enabled));
      const settings = this.row();
      settings.append(this.label('类型', this.select(types, region.type, type => change({ type }))));
      settings.append(this.label('样式', this.select<MaskRegion['style']>([['solid', '纯色'], ['blur', '模糊']], region.style, style => change({ style }))));
      if (region.style === 'solid') {
        const color = document.createElement('input');
        color.type = 'color';
        color.value = /^#[0-9a-f]{6}$/i.test(region.color) ? region.color : '#000000';
        color.addEventListener('change', () => change({ color: color.value }));
        settings.append(this.label('颜色', color));
      }
      settings.append(this.button('删除', () => { this.regions = this.regions.filter(r => r.id !== region.id); this.selected = null; this.emit(); }));
      details.append(row, settings);
    }
    this.bar.append(details);
  }

  private render(): void { this.renderMasks(); this.renderRegions(); this.renderBar(); }

  private point(event: PointerEvent): Point {
    const rect = this.frame.getBoundingClientRect();
    return { x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) };
  }

  private pointerDown = (event: PointerEvent): void => {
    if (!this.editing || event.button !== 0 || this.drag) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.target instanceof HTMLElement ? event.target : null;
    const regionId = target?.closest<HTMLElement>('[data-region]')?.dataset.region;
    const region = this.regions.find(r => r.id === regionId);
    const corner = target?.dataset.corner;
    this.selected = region?.id ?? null;
    this.drag = { kind: region ? (corner ? 'resize' : 'move') : 'draw', start: this.point(event), original: region ? { ...region } : undefined, corner, pointer: event.pointerId };
    this.editor.setPointerCapture(event.pointerId);
    this.renderRegions();
    this.renderBar();
  };

  private pointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    event.preventDefault();
    const p = this.point(event);
    if (drag.kind === 'draw') {
      if (!this.preview) {
        this.preview = document.createElement('div');
        this.preview.className = 'preview';
        this.editor.append(this.preview);
      }
      this.place(this.preview, { x: Math.min(p.x, drag.start.x), y: Math.min(p.y, drag.start.y), width: Math.abs(p.x - drag.start.x), height: Math.abs(p.y - drag.start.y) });
      return;
    }
    const original = drag.original!;
    const region = this.regions.find(r => r.id === original.id);
    if (!region) return;
    if (drag.kind === 'move') {
      region.x = clamp(original.x + p.x - drag.start.x, 0, 1 - original.width);
      region.y = clamp(original.y + p.y - drag.start.y, 0, 1 - original.height);
    } else {
      let left = original.x, top = original.y, right = original.x + original.width, bottom = original.y + original.height;
      if (drag.corner?.includes('w')) left = clamp(left + p.x - drag.start.x, 0, right - 0.005);
      if (drag.corner?.includes('e')) right = clamp(right + p.x - drag.start.x, left + 0.005, 1);
      if (drag.corner?.includes('n')) top = clamp(top + p.y - drag.start.y, 0, bottom - 0.005);
      if (drag.corner?.includes('s')) bottom = clamp(bottom + p.y - drag.start.y, top + 0.005, 1);
      Object.assign(region, { x: left, y: top, width: right - left, height: bottom - top });
    }
    this.renderRegions();
  };

  private pointerUp = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    this.drag = null;
    this.preview?.remove();
    this.preview = null;
    if (this.editor.hasPointerCapture(event.pointerId)) this.editor.releasePointerCapture(event.pointerId);
    if (drag.kind === 'draw') {
      const p = this.point(event);
      const width = Math.abs(p.x - drag.start.x), height = Math.abs(p.y - drag.start.y);
      if (width < 0.005 || height < 0.005) { this.render(); return; }
      const id = globalThis.crypto?.randomUUID?.() ?? `mask-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      this.regions.push({ id, name: names[this.drawType], type: this.drawType, x: Math.min(p.x, drag.start.x), y: Math.min(p.y, drag.start.y), width, height, enabled: true, style: 'solid', color: '#000000' });
      this.selected = id;
    }
    this.emit();
  };

  private pointerCancel = (): void => {
    if (this.drag?.original) {
      const original = this.drag.original;
      this.regions = this.regions.map(r => r.id === original.id ? original : r);
    }
    this.drag = null;
    this.preview?.remove();
    this.preview = null;
    this.render();
  };
}
