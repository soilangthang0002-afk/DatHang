export interface ViewportSnapshot {
  offsetTop: number;
  height: number;
  width: number;
  keyboardHeight: number;
  isKeyboardOpen: boolean;
  hasVisualViewport: boolean;
}

type ViewportListener = (snapshot: ViewportSnapshot) => void;

const TEXT_INPUT_TYPES = new Set([
  'text',
  'number',
  'tel',
  'email',
  'search',
  'url',
  'password',
  'decimal',
]);

function isTextEditableElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA') {
    return !(el as HTMLTextAreaElement).readOnly && !(el as HTMLTextAreaElement).disabled;
  }
  if (el.tagName === 'INPUT') {
    const input = el as HTMLInputElement;
    if (input.readOnly || input.disabled) return false;
    const type = (input.type || 'text').toLowerCase();
    return TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

class ViewportManager {
  private listeners = new Set<ViewportListener>();
  private initialized = false;
  private rafId: number | null = null;
  private focusTimerIds: number[] = [];
  private baselineHeight = 0;
  private lastWidth = 0;

  private snapshot: ViewportSnapshot = {
    offsetTop: 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    keyboardHeight: 0,
    isKeyboardOpen: false,
    hasVisualViewport: typeof window !== 'undefined' && !!window.visualViewport,
  };

  subscribe(listener: ViewportListener): () => void {
    this.listeners.add(listener);
    if (!this.initialized && typeof window !== 'undefined') {
      this.init();
    }
    listener(this.snapshot);

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.destroy();
      }
    };
  }

  getSnapshot(): ViewportSnapshot {
    return this.snapshot;
  }

  private init(): void {
    this.initialized = true;
    const vv = window.visualViewport;
    this.lastWidth = vv ? vv.width : window.innerWidth;
    this.baselineHeight = Math.max(
      window.innerHeight || 0,
      document.documentElement?.clientHeight || 0,
      vv ? vv.height : 0,
    );

    this.measureAndNotify(true);

    vv?.addEventListener('resize', this.scheduleMeasure, {passive: true});
    vv?.addEventListener('scroll', this.scheduleMeasure, {passive: true});
    window.addEventListener('resize', this.scheduleMeasure, {passive: true});
    window.addEventListener('orientationchange', this.handleOrientationChange, {passive: true});
    document.addEventListener('focusin', this.handleFocusIn, {passive: true});
    document.addEventListener('focusout', this.handleFocusOut, {passive: true});
  }

  private destroy(): void {
    if (!this.initialized || typeof window === 'undefined') return;
    this.initialized = false;

    const vv = window.visualViewport;
    vv?.removeEventListener('resize', this.scheduleMeasure);
    vv?.removeEventListener('scroll', this.scheduleMeasure);
    window.removeEventListener('resize', this.scheduleMeasure);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    document.removeEventListener('focusin', this.handleFocusIn);
    document.removeEventListener('focusout', this.handleFocusOut);

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearFocusTimers();
  }

  private clearFocusTimers(): void {
    for (const id of this.focusTimerIds) {
      window.clearTimeout(id);
    }
    this.focusTimerIds = [];
  }

  private handleOrientationChange = (): void => {
    window.setTimeout(() => {
      const vv = window.visualViewport;
      this.baselineHeight = Math.max(
        window.innerHeight || 0,
        document.documentElement?.clientHeight || 0,
        vv ? vv.height : 0,
      );
      this.lastWidth = vv ? vv.width : window.innerWidth;
      this.measureAndNotify(true);
    }, 120);
  };

  private scheduleMeasure = (): void => {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.measureAndNotify(false);
    });
  };

  private handleFocusIn = (e: FocusEvent): void => {
    const target = e.target as Element | null;
    if (!isTextEditableElement(target)) return;

    this.scheduleMeasure();
    this.clearFocusTimers();

    // Two gentle passes to catch iOS Safari keyboard animation without jumping
    this.focusTimerIds.push(
      window.setTimeout(() => {
        if (document.activeElement === target) {
          this.measureAndNotify(false);
          this.ensureElementVisible(target);
        }
      }, 120),
      window.setTimeout(() => {
        if (document.activeElement === target) {
          this.measureAndNotify(false);
          this.ensureElementVisible(target);
        }
      }, 340),
    );
  };

  private handleFocusOut = (): void => {
    this.clearFocusTimers();
    this.focusTimerIds.push(
      window.setTimeout(() => {
        this.measureAndNotify(false);
      }, 140),
    );
  };

  private measureAndNotify(force: boolean): void {
    if (typeof window === 'undefined') return;

    const vv = window.visualViewport;
    const width = Math.round(vv ? vv.width : window.innerWidth);
    const height = Math.round(vv ? vv.height : window.innerHeight);
    const offsetTop = Math.round(vv ? Math.max(0, vv.offsetTop) : 0);
    const layoutHeight = Math.max(
      window.innerHeight || 0,
      document.documentElement?.clientHeight || 0,
    );

    // Reset baseline when viewport width changes significantly (orientation or window resize)
    if (Math.abs(width - this.lastWidth) > 40) {
      this.lastWidth = width;
      this.baselineHeight = Math.max(layoutHeight, height);
    } else if (!isTextEditableElement(document.activeElement)) {
      // Only expand baseline when no text input is focused, or update if layout resized cleanly
      if (height >= this.baselineHeight - 20) {
        this.baselineHeight = Math.max(layoutHeight, height);
      } else if (!vv) {
        this.baselineHeight = height;
      }
    }

    const activeEditable = isTextEditableElement(document.activeElement);
    const rawDiff = Math.max(0, Math.max(this.baselineHeight, layoutHeight) - height);

    // Avoid mistaking Safari URL bar collapse (~40-80px) for virtual keyboard
    const threshold = activeEditable ? 110 : 150;
    const isKeyboardOpen = rawDiff >= threshold;
    const keyboardHeight = isKeyboardOpen ? rawDiff : 0;

    const prev = this.snapshot;
    const changed =
      force ||
      Math.abs(prev.offsetTop - offsetTop) >= 2 ||
      Math.abs(prev.height - height) >= 2 ||
      Math.abs(prev.width - width) >= 2 ||
      Math.abs(prev.keyboardHeight - keyboardHeight) >= 2 ||
      prev.isKeyboardOpen !== isKeyboardOpen;

    if (!changed) return;

    this.snapshot = {
      offsetTop,
      height,
      width,
      keyboardHeight,
      isKeyboardOpen,
      hasVisualViewport: !!vv,
    };

    const root = document.documentElement;
    if (root) {
      root.style.setProperty('--app-vp-top', `${offsetTop}px`);
      root.style.setProperty('--app-vp-height', `${height}px`);
      root.style.setProperty('--app-keyboard-height', `${keyboardHeight}px`);
    }

    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  ensureElementVisible(el: HTMLElement): void {
    if (typeof window === 'undefined') return;

    const modalScroll = el.closest('[data-modal-scroll]') as HTMLElement | null;
    if (modalScroll) {
      const containerRect = modalScroll.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const topBuffer = 12;
      const bottomBuffer = 16;

      if (elRect.top < containerRect.top + topBuffer) {
        const delta = elRect.top - (containerRect.top + topBuffer);
        modalScroll.scrollBy({top: delta, behavior: 'smooth'});
      } else if (elRect.bottom > containerRect.bottom - bottomBuffer) {
        const delta = elRect.bottom - (containerRect.bottom - bottomBuffer);
        modalScroll.scrollBy({top: delta, behavior: 'smooth'});
      }
      return;
    }

    // Page-level input (e.g. OrderingView quantity rows or SuppliersView forms)
    const vv = window.visualViewport;
    const visibleTop = vv ? Math.max(0, vv.offsetTop) : 0;
    const visibleBottom = visibleTop + (vv ? vv.height : window.innerHeight);

    const headerEl = document.querySelector('[data-app-header]') as HTMLElement | null;
    const headerRect = headerEl ? headerEl.getBoundingClientRect() : null;
    const headerBottom = headerRect ? Math.max(visibleTop, headerRect.bottom) : visibleTop + 56;

    // Reserve space above bottom nav only when keyboard is closed
    const bottomNavEl = !this.snapshot.isKeyboardOpen
      ? (document.querySelector('[data-app-bottom-nav]') as HTMLElement | null)
      : null;
    const bottomNavHeight = bottomNavEl ? bottomNavEl.getBoundingClientRect().height : 0;

    const safeTop = headerBottom + 14;
    const safeBottom = visibleBottom - bottomNavHeight - 24;

    if (safeBottom <= safeTop + 20) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < safeTop) {
      const delta = rect.top - safeTop;
      window.scrollBy({top: delta, behavior: 'smooth'});
    } else if (rect.bottom > safeBottom) {
      const delta = rect.bottom - safeBottom;
      window.scrollBy({top: delta, behavior: 'smooth'});
    }
  }
}

export const viewportManager = new ViewportManager();
