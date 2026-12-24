import { useEffect, useRef, useState } from 'react';

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'file',
  'button',
  'submit',
  'reset',
  'range',
  'color',
]);

export function isTextEntryElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
  if (el instanceof HTMLSelectElement) return !el.disabled;
  if (el instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has(el.type) && !el.disabled && !el.readOnly;
  }
  return el.isContentEditable;
}

export function isCoarseTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 640;
}

export interface MobileViewportState {
  /** 目前可視區域高度（扣除手機虛擬鍵盤後） */
  height: number | null;
  /** iOS Safari VisualViewport 頂部偏移量 */
  offsetTop: number;
  /** 虛擬鍵盤是否已彈出（高度明顯縮減） */
  keyboardOpen: boolean;
  /** 手機／小螢幕上是否正聚焦於文字輸入框（用來隱藏底部固定列避免遮擋） */
  mobileTyping: boolean;
}

/**
 * 追蹤手機 VisualViewport 與輸入聚焦狀態：
 * - 解決 iOS Safari 彈出鍵盤時 fixed 彈窗被鍵盤遮住下半部的問題
 * - 提供 mobileTyping 狀態讓主畫面底部懸浮列在打字時自動退讓
 */
export function useMobileViewport(): MobileViewportState {
  const baselineHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 800
  );

  const [state, setState] = useState<MobileViewportState>(() => ({
    height: typeof window !== 'undefined' ? (window.visualViewport?.height ?? window.innerHeight) : null,
    offsetTop: typeof window !== 'undefined' ? (window.visualViewport?.offsetTop ?? 0) : 0,
    keyboardOpen: false,
    mobileTyping: false,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;
    let blurTimer = 0;

    const computeAndSync = () => {
      const vv = window.visualViewport;
      const active = document.activeElement;
      const focused = isTextEntryElement(active);

      if (!focused && window.innerHeight > baselineHeightRef.current) {
        baselineHeightRef.current = window.innerHeight;
      } else if (!focused && Math.abs(window.innerHeight - baselineHeightRef.current) < 80) {
        baselineHeightRef.current = window.innerHeight;
      }

      const currentHeight = vv ? vv.height : window.innerHeight;
      const currentOffsetTop = vv ? Math.max(0, vv.offsetTop) : 0;
      const dropFromInner = window.innerHeight - currentHeight;
      const dropFromBaseline = baselineHeightRef.current - currentHeight;
      const keyboardOpen = Math.max(dropFromInner, dropFromBaseline) > 110;
      const isCompactOrTouch =
        window.innerWidth <= 640 || window.matchMedia('(pointer: coarse)').matches;
      const mobileTyping = focused && (keyboardOpen || isCompactOrTouch);

      setState((prev) => {
        const roundedHeight = Math.round(currentHeight);
        const roundedTop = Math.round(currentOffsetTop);
        if (
          prev.height === roundedHeight &&
          prev.offsetTop === roundedTop &&
          prev.keyboardOpen === keyboardOpen &&
          prev.mobileTyping === mobileTyping
        ) {
          return prev;
        }
        return {
          height: roundedHeight,
          offsetTop: roundedTop,
          keyboardOpen,
          mobileTyping,
        };
      });
    };

    const scheduleSync = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(computeAndSync);
    };

    const handleFocusIn = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      scheduleSync();
    };

    const handleFocusOut = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      // 延遲一小段時間，避免從欄位 A 點到欄位 B 時底部列閃爍跳動
      blurTimer = window.setTimeout(scheduleSync, 120);
    };

    const handleOrientationChange = () => {
      window.setTimeout(() => {
        baselineHeightRef.current = window.innerHeight;
        scheduleSync();
      }, 200);
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', handleOrientationChange);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    scheduleSync();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (blurTimer) window.clearTimeout(blurTimer);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', handleOrientationChange);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  return state;
}

/**
 * 彈窗開啟期間鎖定背景頁面捲動，避免手指在彈窗滑動時帶動底層時間軸上下亂跑
 */
export function useLockBodyScroll(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
    };
  }, [locked]);
}

/**
 * 僅在彈窗「內部捲動容器」將聚焦欄位捲至舒適可視位置（不觸發 window 捲動，避免 iOS fixed 位移）
 */
export function scrollFieldIntoModalContainer(
  field: HTMLElement,
  container: HTMLElement
): void {
  const containerRect = container.getBoundingClientRect();
  const fieldRect = field.getBoundingClientRect();

  // 連同欄位上方的 label 一起保留在可視範圍內
  const topSafeMargin = 32;
  const bottomSafeMargin = 28;

  const isAbove = fieldRect.top < containerRect.top + topSafeMargin;
  const isBelow = fieldRect.bottom > containerRect.bottom - bottomSafeMargin;

  if (!isAbove && !isBelow) return;

  const desiredTopInContainer = Math.min(56, Math.max(24, containerRect.height * 0.22));
  const delta = fieldRect.top - (containerRect.top + desiredTopInContainer);
  const targetScrollTop = Math.max(0, container.scrollTop + delta);

  container.scrollTo({
    top: targetScrollTop,
    behavior: 'smooth',
  });
}

/**
 * 主頁面（非彈窗）的原地輸入框聚焦穩定器：
 * 只在聚焦或鍵盤剛彈出時一次性將被遮住的輸入框移至可視區中上方，打字過程絕不重複捲動。
 */
export function useInlineInputStabilizer(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let timerId = 0;
    let lastAlignedElement: Element | null = null;
    let lastViewportHeight = window.visualViewport?.height ?? window.innerHeight;

    const alignActiveInlineField = (force: boolean) => {
      const active = document.activeElement;
      if (!isTextEntryElement(active)) {
        lastAlignedElement = null;
        return;
      }
      // 若欄位位於彈窗內，交由 MobileModalSheet 內部容器獨立處理
      if (active.closest('[data-modal-sheet="true"]')) {
        return;
      }

      const vv = window.visualViewport;
      const vvHeight = vv ? vv.height : window.innerHeight;
      const vvTop = vv ? vv.offsetTop : 0;
      const vvBottom = vvTop + vvHeight;

      const heightChangedSignificantly = Math.abs(vvHeight - lastViewportHeight) > 40;
      lastViewportHeight = vvHeight;

      if (!force && active === lastAlignedElement && !heightChangedSignificantly) {
        return;
      }

      const rect = active.getBoundingClientRect();
      const stickyHeaderGuard = vvTop + 62;
      const keyboardGuard = vvBottom - 28;

      if (rect.bottom > keyboardGuard || rect.top < stickyHeaderGuard) {
        const targetY = vvTop + Math.max(76, vvHeight * 0.28);
        const delta = rect.top - targetY;
        if (Math.abs(delta) > 8) {
          window.scrollBy({ top: delta, behavior: 'smooth' });
        }
      }

      lastAlignedElement = active;
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!isTextEntryElement(target) || target.closest('[data-modal-sheet="true"]')) {
        return;
      }
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => alignActiveInlineField(true), 180);
    };

    const handleViewportResize = () => {
      if (!isTextEntryElement(document.activeElement)) return;
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => alignActiveInlineField(false), 120);
    };

    const vv = window.visualViewport;
    document.addEventListener('focusin', handleFocusIn);
    vv?.addEventListener('resize', handleViewportResize);

    return () => {
      if (timerId) window.clearTimeout(timerId);
      document.removeEventListener('focusin', handleFocusIn);
      vv?.removeEventListener('resize', handleViewportResize);
    };
  }, []);
}
