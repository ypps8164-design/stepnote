import { ChevronDown, ChevronUp, ClipboardPaste, Link2, Minus, Plus, Trash2, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import {
  STEP_CATEGORY_META,
  type Step,
  type StepCategory,
  type StepStatus,
  type Trip,
} from '../types/stepnote';
import { parseGoogleMapsUrlInput } from '../utils/maps';
import { isCoarseTouchDevice } from '../utils/mobileViewport';
import { generateId } from '../utils/time';
import { MobileModalSheet } from './MobileModalSheet';
import { CategoryIcon } from './StepCard';

interface StepFormModalProps {
  open: boolean;
  trip: Trip;
  initialStep?: Step | null;
  defaultStartTime: string;
  defaultStatus?: StepStatus;
  onClose: () => void;
  onSave: (step: Step) => void;
  onDelete?: (stepId: string) => void;
}

const CATEGORIES: StepCategory[] = ['spot', 'food', 'transit', 'shop'];
const DURATION_PRESETS = [30, 60, 90, 120, 180];

export const StepFormModal: React.FC<StepFormModalProps> = (props) => {
  if (!props.open) return null;
  return <StepFormInner {...props} />;
};

const StepFormInner: React.FC<StepFormModalProps> = ({
  trip,
  initialStep,
  defaultStartTime,
  defaultStatus = 'must',
  onClose,
  onSave,
  onDelete,
}) => {
  const exp = initialStep?.expense;
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [shouldDesktopAutofocus] = useState(() => !initialStep && !isCoarseTouchDevice());

  const [status, setStatus] = useState<StepStatus>(initialStep?.status ?? defaultStatus);
  const [category, setCategory] = useState<StepCategory>(initialStep?.category ?? 'spot');
  const [quickMapsInput, setQuickMapsInput] = useState('');
  const [quickMapsHint, setQuickMapsHint] = useState<string>('');
  const [title, setTitle] = useState(initialStep?.title ?? '');
  const [startTime, setStartTime] = useState(initialStep?.startTime || defaultStartTime || '09:00');
  const [durationMin, setDurationMin] = useState(String(initialStep?.durationMin ?? 60));
  const [mapUrl, setMapUrl] = useState(initialStep?.mapUrl ?? '');
  const [memo, setMemo] = useState(initialStep?.memo ?? '');

  // 花費欄位
  const [estimatedAmount, setEstimatedAmount] = useState(
    exp?.estimatedAmount !== undefined && exp.estimatedAmount > 0 ? String(exp.estimatedAmount) : ''
  );
  const [actualAmount, setActualAmount] = useState(
    exp?.actualAmount !== undefined && exp.actualAmount > 0 ? String(exp.actualAmount) : ''
  );
  const [expCurrency, setExpCurrency] = useState(exp?.currency || trip.currency);
  const [paidBy, setPaidBy] = useState(
    exp?.paidBy && trip.members.includes(exp.paidBy) ? exp.paidBy : trip.members[0] || '我'
  );
  const [splitAmong, setSplitAmong] = useState<string[]>(() => {
    const filtered = exp?.splitAmong?.filter((m) => trip.members.includes(m));
    return filtered && filtered.length > 0 ? filtered : [...trip.members];
  });

  // 選填區摺疊狀態：預設收合減少手機打字欄位干擾，若原本已有資料則自動展開
  const [showExtraFields, setShowExtraFields] = useState<boolean>(() =>
    Boolean(initialStep?.memo || initialStep?.mapUrl)
  );
  const [showExpenseFields, setShowExpenseFields] = useState<boolean>(() =>
    Boolean((exp?.estimatedAmount ?? 0) > 0 || (exp?.actualAmount ?? 0) > 0)
  );

  const [errorMsg, setErrorMsg] = useState('');

  const handleQuickMapsChange = (val: string) => {
    setQuickMapsInput(val);
    const parsed = parseGoogleMapsUrlInput(val);
    if (parsed.kind === 'empty') {
      setQuickMapsHint('');
      return;
    }
    if (parsed.kind === 'short') {
      setMapUrl(parsed.mapUrl);
      setQuickMapsHint('已儲存導航連結，短網址無法自動抓店名，請手動補填地點名稱');
      return;
    }
    if (parsed.kind === 'parsed') {
      setTitle(parsed.title);
      setMapUrl(parsed.mapUrl);
      setQuickMapsHint(`✓ 已自動帶入地點名稱「${parsed.title}」與導航連結`);
      return;
    }
    if (parsed.kind === 'url_only') {
      setMapUrl(parsed.mapUrl);
      setQuickMapsHint('已儲存導航連結，此網址未包含店名資訊，請手動補填地點名稱');
      return;
    }
    setQuickMapsHint('請貼上有效的 Google Maps 網址（以 http:// 或 https:// 開頭）');
  };

  const handlePasteFromClipboard = async () => {
    if (!navigator.clipboard?.readText) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        handleQuickMapsChange(text.trim());
      }
    } catch {
      // 若瀏覽器權限未允許剪貼簿讀取，使用者仍可直接貼入輸入框
    }
  };

  const adjustDuration = (delta: number) => {
    const current = Math.max(0, Number.parseInt(durationMin, 10) || 0);
    setDurationMin(String(Math.max(15, Math.min(1440, current + delta))));
  };

  const toggleSplitMember = (member: string) => {
    if (splitAmong.includes(member)) {
      if (splitAmong.length <= 1) return; // 至少保留 1 人分攤
      setSplitAmong(splitAmong.filter((m) => m !== member));
    } else {
      setSplitAmong([...splitAmong, member]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('請輸入地點或行程名稱。');
      titleInputRef.current?.focus();
      return;
    }

    const estNum = estimatedAmount.trim() ? Number.parseFloat(estimatedAmount) : undefined;
    const actNum = actualAmount.trim() ? Number.parseFloat(actualAmount) : undefined;

    if (actNum !== undefined && actNum > 0 && splitAmong.length === 0) {
      setErrorMsg('填寫實際花費時，請至少勾選 1 位分攤旅伴。');
      return;
    }

    const hasAnyExpense = (estNum !== undefined && estNum > 0) || (actNum !== undefined && actNum > 0);

    const stepObj: Step = {
      id: initialStep?.id || generateId('step'),
      status,
      category,
      title: title.trim(),
      startTime: startTime || '09:00',
      durationMin: Math.max(0, Number.parseInt(durationMin, 10) || 0),
      mapUrl: mapUrl.trim(),
      memo: memo.trim(),
      travelMode: initialStep?.travelMode,
      travelAfterMin: initialStep?.travelAfterMin ?? 0,
      bufferAfterMin: initialStep?.bufferAfterMin ?? 0,
      expense: hasAnyExpense
        ? {
            estimatedAmount: estNum && estNum > 0 ? estNum : undefined,
            actualAmount: actNum && actNum > 0 ? actNum : undefined,
            currency: expCurrency,
            paidBy,
            splitAmong: splitAmong.length > 0 ? splitAmong : [...trip.members],
          }
        : undefined,
    };

    onSave(stepObj);
    onClose();
  };

  const currencyChoices =
    trip.currency === trip.baseCurrency ? [trip.currency] : [trip.currency, trip.baseCurrency];

  const hasSavedExpensePreview =
    (Number(actualAmount) || 0) > 0 || (Number(estimatedAmount) || 0) > 0;
  const hasSavedExtraPreview = Boolean(memo.trim() || mapUrl.trim());

  const footerContent = (
    <div className="flex items-center gap-2">
      {initialStep && onDelete && (
        <button
          type="button"
          onClick={() => {
            onDelete(initialStep.id);
            onClose();
          }}
          className="py-2.5 px-3 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[#666666] hover:text-[#1A1A1A] text-[13px] inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
          刪除
        </button>
      )}

      <button
        type="button"
        onClick={onClose}
        className="flex-1 py-2.5 px-4 bg-white border border-[#E2E2DF] text-[#666666] text-[14px] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
      >
        取消
      </button>

      <button
        type="submit"
        id="btn-save-step"
        className="flex-1 py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] cursor-pointer"
      >
        儲存站點
      </button>
    </div>
  );

  return (
    <MobileModalSheet
      titleId="step-form-title"
      title={initialStep ? '編輯行程站點' : '新增一站'}
      onClose={onClose}
      onSubmitForm={handleSubmit}
      footer={footerContent}
    >
      <div className="space-y-4">
        {/* 狀態切換：必去 vs 備案 */}
        <div>
          <label className="block text-[12px] font-medium text-[#666666] mb-1.5">
            行程性質
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStatus('must')}
              className={`py-2.5 px-3 text-[13px] font-medium border transition-colors cursor-pointer ${
                status === 'must'
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                  : 'bg-white text-[#666666] border-[#E2E2DF] hover:border-[#1A1A1A]'
              }`}
            >
              ● 必去主行程
            </button>
            <button
              type="button"
              onClick={() => setStatus('backup')}
              className={`py-2.5 px-3 text-[13px] font-medium border transition-colors cursor-pointer ${
                status === 'backup'
                  ? 'bg-white text-[#1A1A1A] border-[#1A1A1A]'
                  : 'bg-[#FAF9F6] text-[#666666] border-dashed border-[#A3A3A3] hover:border-[#1A1A1A]'
              }`}
            >
              ○ 雨天／體力備案
            </button>
          </div>
        </div>

        {/* 類型選擇 */}
        <div>
          <label className="block text-[12px] font-medium text-[#666666] mb-1.5">
            分類
          </label>
          <div className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`py-2.5 px-2 flex items-center justify-center gap-1 text-[12px] border transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-white border-[#1A1A1A] text-[#1A1A1A] font-semibold'
                    : 'bg-[#FAF9F6] border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A]'
                }`}
              >
                <CategoryIcon category={cat} className="w-3.5 h-3.5" />
                {STEP_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        {/* 指令 1：貼上 Google 地圖連結快速帶入（位於地點名稱欄位正上方） */}
        <div className="p-3 bg-[#FAF9F6] border border-dashed border-[#A3A3A3]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="input-step-quick-map"
              className="flex items-center gap-1.5 text-[12px] font-medium text-[#1A1A1A]"
            >
              <Link2 className="w-3.5 h-3.5 text-[#666666]" strokeWidth={1.6} />
              貼上 Google 地圖連結快速帶入
            </label>

            {typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText) && (
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#1A1A1A] text-[11px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                <ClipboardPaste className="w-3 h-3" strokeWidth={1.6} />
                一鍵貼上
              </button>
            )}
          </div>

          <div className="relative flex items-center">
            <input
              id="input-step-quick-map"
              type="url"
              inputMode="url"
              enterKeyHint="done"
              value={quickMapsInput}
              onChange={(e) => handleQuickMapsChange(e.target.value)}
              placeholder="貼上 Google Maps 網址免打字..."
              className="w-full px-3 py-2.5 pr-8 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A] placeholder:text-[#A3A3A3]"
            />
            {quickMapsInput && (
              <button
                type="button"
                aria-label="清除網址輸入"
                onClick={() => handleQuickMapsChange('')}
                className="absolute right-2 p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {quickMapsHint && (
            <p
              id="quick-map-feedback"
              className="text-[12px] text-[#666666] mt-1.5 leading-relaxed"
            >
              {quickMapsHint}
            </p>
          )}
        </div>

        {/* 地點名稱 */}
        <div>
          <label htmlFor="input-step-title" className="block text-[12px] font-medium text-[#1A1A1A] mb-1">
            地點名稱 *
          </label>
          <div className="relative flex items-center">
            <input
              ref={titleInputRef}
              id="input-step-title"
              type="text"
              enterKeyHint="done"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="例如：淺草寺、築地場外市場"
              autoFocus={shouldDesktopAutofocus}
              className="w-full px-3 py-2.5 pr-8 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] font-medium text-[#1A1A1A] placeholder:font-normal placeholder:text-[#A3A3A3]"
            />
            {title && (
              <button
                type="button"
                aria-label="清空地點名稱"
                onClick={() => setTitle('')}
                className="absolute right-2 p-1 text-[#A3A3A3] hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 開始時間與停留時長（點選為主，減少鍵盤打字） */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="input-step-time" className="block text-[12px] font-medium text-[#666666] mb-1">
              開始時間
            </label>
            <input
              id="input-step-time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A] num-tabular"
            />
          </div>

          <div>
            <label htmlFor="input-step-duration" className="block text-[12px] font-medium text-[#666666] mb-1">
              停留時間（分）
            </label>
            <div className="flex items-center min-h-[44px] border border-[#E2E2DF] focus-within:border-[#1A1A1A] bg-white">
              <button
                type="button"
                aria-label="減少 15 分鐘"
                onClick={() => adjustDuration(-15)}
                className="px-2.5 py-2.5 text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="input-step-duration"
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={0}
                max={1440}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full text-center bg-transparent outline-none text-[16px] sm:text-[14px] font-medium text-[#1A1A1A] num-tabular"
              />
              <button
                type="button"
                aria-label="增加 15 分鐘"
                onClick={() => adjustDuration(15)}
                className="px-2.5 py-2.5 text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 停留時間一鍵快選（免開鍵盤） */}
        <div className="flex flex-wrap items-center gap-1.5 -mt-1.5">
          <span className="text-[11px] text-[#666666]">停留快選：</span>
          {DURATION_PRESETS.map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => setDurationMin(String(min))}
              className={`px-2.5 py-1 text-[12px] border num-tabular cursor-pointer ${
                Number(durationMin) === min
                  ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white font-medium'
                  : 'border-[#E2E2DF] bg-[#FAF9F6] text-[#666666] hover:border-[#1A1A1A]'
              }`}
            >
              {min} 分
            </button>
          ))}
        </div>

        {/* 選填摺疊 1：備註摘要與手動導航連結 */}
        <div className="border border-[#E2E2DF] bg-[#FAF9F6]">
          <button
            type="button"
            id="btn-toggle-step-extra"
            onClick={() => setShowExtraFields((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer"
          >
            <div className="min-w-0">
              <span className="text-[13px] font-medium text-[#1A1A1A]">
                備註與導航連結（選填）
              </span>
              {!showExtraFields && hasSavedExtraPreview && (
                <span className="ml-2 text-[11px] text-[#666666]">
                  · 已填寫
                </span>
              )}
            </div>
            {showExtraFields ? (
              <ChevronUp className="w-4 h-4 text-[#666666] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#666666] shrink-0" />
            )}
          </button>

          {showExtraFields && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E2E2DF] space-y-3 bg-white">
              <div>
                <label htmlFor="input-step-memo" className="block text-[12px] font-medium text-[#666666] mb-1">
                  備註摘要
                </label>
                <textarea
                  id="input-step-memo"
                  rows={2}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="必點菜色、預約編號或出口提醒..."
                  className="w-full px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A] resize-none"
                />
              </div>

              <div>
                <label htmlFor="input-step-map" className="block text-[12px] font-medium text-[#666666] mb-1">
                  導航連結（上方貼網址會自動存入；留空則以地點名稱搜尋）
                </label>
                <input
                  id="input-step-map"
                  type="url"
                  inputMode="url"
                  enterKeyHint="done"
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 選填摺疊 2：此站花費與分帳區塊 */}
        <div className="border border-[#E2E2DF] bg-[#FAF9F6]">
          <button
            type="button"
            id="btn-toggle-step-expense"
            onClick={() => setShowExpenseFields((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer"
          >
            <div className="min-w-0">
              <span className="text-[13px] font-medium text-[#1A1A1A]">
                此站花費紀錄（選填）
              </span>
              {!showExpenseFields && hasSavedExpensePreview && (
                <span className="ml-2 text-[11px] text-[#1A1A1A] num-tabular">
                  · 已填金額
                </span>
              )}
            </div>
            {showExpenseFields ? (
              <ChevronUp className="w-4 h-4 text-[#666666] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#666666] shrink-0" />
            )}
          </button>

          {showExpenseFields && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#E2E2DF] space-y-3 bg-white">
              {currencyChoices.length > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[#666666]">計價幣別</span>
                  <div className="flex border border-[#1A1A1A]">
                    {currencyChoices.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setExpCurrency(c)}
                        className={`px-2.5 py-1 text-[12px] num-tabular cursor-pointer ${
                          expCurrency === c
                            ? 'bg-[#1A1A1A] text-white font-medium'
                            : 'bg-white text-[#666666]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="input-step-est" className="block text-[11px] text-[#666666] mb-1">
                    預估（{expCurrency}，不入分帳）
                  </label>
                  <input
                    id="input-step-est"
                    type="number"
                    inputMode="decimal"
                    enterKeyHint="done"
                    min={0}
                    step="any"
                    value={estimatedAmount}
                    onChange={(e) => setEstimatedAmount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A] num-tabular"
                  />
                </div>

                <div>
                  <label htmlFor="input-step-act" className="block text-[11px] text-[#1A1A1A] font-medium mb-1">
                    實付（{expCurrency}，入帳頁）
                  </label>
                  <input
                    id="input-step-act"
                    type="number"
                    inputMode="decimal"
                    enterKeyHint="done"
                    min={0}
                    step="any"
                    value={actualAmount}
                    onChange={(e) => setActualAmount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A] num-tabular"
                  />
                </div>
              </div>

              {hasSavedExpensePreview && (
                <div className="p-3 bg-[#FAF9F6] border border-[#E2E2DF] space-y-2.5">
                  <div>
                    <span className="block text-[11px] text-[#666666] mb-1">
                      代墊付款人
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {trip.members.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaidBy(m)}
                          className={`px-3 py-1.5 text-[12px] border cursor-pointer ${
                            paidBy === m
                              ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                              : 'bg-white text-[#666666] border-[#E2E2DF] hover:border-[#1A1A1A]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-[#666666]">
                        分攤對象（已選 {splitAmong.length} 人均分）
                      </span>
                      {splitAmong.length < trip.members.length && (
                        <button
                          type="button"
                          onClick={() => setSplitAmong([...trip.members])}
                          className="text-[11px] text-[#1A1A1A] underline cursor-pointer"
                        >
                          全選全體
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {trip.members.map((m) => {
                        const checked = splitAmong.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => toggleSplitMember(m)}
                            className={`px-3 py-1.5 text-[12px] border cursor-pointer ${
                              checked
                                ? 'bg-white text-[#1A1A1A] border-[#1A1A1A] font-medium'
                                : 'bg-[#FAF9F6] text-[#A3A3A3] border-[#E2E2DF]'
                            }`}
                          >
                            {checked ? '✓ ' : ''}
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="px-3 py-2 bg-[#1A1A1A] text-white text-[12px]">
            ! {errorMsg}
          </div>
        )}
      </div>
    </MobileModalSheet>
  );
};
