import { ChevronDown, X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import {
  isTextEntryElement,
  scrollFieldIntoModalContainer,
  useLockBodyScroll,
  useMobileViewport,
} from '../utils/mobileViewport';

interface MobileModalSheetProps {
  titleId: string;
  title: string;
  eyebrow?: string;
  onClose: () => void;
  onSubmitForm?: (e: React.FormEvent) => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/**
 * 手機鍵盤友善彈窗容器（日系黑白極簡風）：
 * 1. 即時貼合 window.visualViewport 高度與偏移，虛擬鍵盤彈出時絕不遮蓋輸入框與儲存鈕
 * 2. 標題列與底部按鈕固定，僅中間表單區獨立平順捲動（overscroll-contain 鎖定背景不亂跳）
 * 3. 欄位聚焦與鍵盤高度變化時自動將輸入框捲至可視區中上方，打字過程零跳動
 * 4. 鍵盤開啟時頂部提供「收鍵盤」快捷鍵，解決手機數字鍵盤不易收合問題
 */
export const MobileModalSheet: React.FC<MobileModalSheetProps> = ({
  titleId,
  title,
  eyebrow,
  onClose,
  onSubmitForm,
  footer,
  children,
}) => {
  useLockBodyScroll(true);
  const { height, offsetTop, keyboardOpen } = useMobileViewport();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const focusTimerRef = useRef<number>(0);

  // 當虛擬鍵盤彈出導致可視高度改變時，一次性確保當前輸入框仍在舒適可視範圍內
  useEffect(() => {
    const container = scrollContainerRef.current;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (!container || !isTextEntryElement(active) || !container.contains(active)) {
      return;
    }
    const timer = window.setTimeout(() => {
      scrollFieldIntoModalContainer(active, container);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [height, keyboardOpen]);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) {
        window.clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    const container = scrollContainerRef.current;
    if (!container || !isTextEntryElement(target)) return;

    if (focusTimerRef.current) {
      window.clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = window.setTimeout(() => {
      if (scrollContainerRef.current) {
        scrollFieldIntoModalContainer(target, scrollContainerRef.current);
      }
    }, 100);
  };

  const handleDismissKeyboard = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const overlayStyle: React.CSSProperties =
    height !== null
      ? {
          top: `${offsetTop}px`,
          height: `${height}px`,
        }
      : {
          top: 0,
          bottom: 0,
        };

  const panelClassName = `w-full max-w-[460px] bg-white border-t sm:border border-[#1A1A1A] flex flex-col overflow-hidden animate-slide-up ${
    keyboardOpen ? 'max-h-full h-full sm:h-auto sm:max-h-[92%]' : 'max-h-[92%]'
  }`;

  const innerContent = (
    <>
      {/* 固定頂部標題列 */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-5 py-3 border-b border-[#E2E2DF] bg-white">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] text-[#666666] num-tabular truncate">
              {eyebrow}
            </p>
          )}
          <h2
            id={titleId}
            className="font-serif-jp text-[17px] sm:text-[18px] font-semibold text-[#1A1A1A] truncate"
          >
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {keyboardOpen && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleDismissKeyboard}
              className="inline-flex items-center gap-0.5 px-2.5 py-1 border border-[#E2E2DF] bg-[#FAF9F6] text-[12px] text-[#1A1A1A] cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.7} />
              收鍵盤
            </button>
          )}
          <button
            type="button"
            aria-label="關閉視窗"
            onClick={onClose}
            className="p-1.5 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* 獨立平順捲動表單主體 */}
      <div
        ref={scrollContainerRef}
        onFocusCapture={handleFocusCapture}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4"
      >
        {children}
      </div>

      {/* 固定底部動作列（鍵盤開啟時自動緊湊化，不再加上多餘 safe-area 高度） */}
      <div
        className={`shrink-0 px-5 border-t border-[#E2E2DF] bg-[#FAF9F6] ${
          keyboardOpen
            ? 'py-2.5'
            : 'pt-3 pb-[calc(14px+env(safe-area-inset-bottom))] sm:pb-3.5'
        }`}
      >
        {footer}
      </div>
    </>
  );

  return (
    <div
      data-modal-sheet="true"
      style={overlayStyle}
      className={`fixed left-0 right-0 z-50 flex justify-center bg-[#1A1A1A]/45 sm:px-4 animate-fade-in ${
        keyboardOpen ? 'items-stretch sm:items-center' : 'items-end sm:items-center'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      {onSubmitForm ? (
        <form
          onSubmit={onSubmitForm}
          onClick={(e) => e.stopPropagation()}
          className={panelClassName}
        >
          {innerContent}
        </form>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className={panelClassName}
        >
          {innerContent}
        </div>
      )}
    </div>
  );
};
