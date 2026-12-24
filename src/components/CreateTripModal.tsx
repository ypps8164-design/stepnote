import { Minus, Plus, X } from 'lucide-react';
import React, { useState } from 'react';
import { CURRENCY_META, type Trip } from '../types/stepnote';
import { createDefaultPackingList } from '../utils/storage';
import { createEmptyDay, generateId } from '../utils/time';

interface CreateTripModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (newTrip: Trip) => void;
}

const CURRENCY_CODES = ['JPY', 'KRW', 'USD', 'EUR', 'THB', 'HKD', 'TWD'];

export const CreateTripModal: React.FC<CreateTripModalProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [stepIndex, setStepIndex] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [daysCount, setDaysCount] = useState(5);

  const [members, setMembers] = useState<string[]>(['我']);
  const [newMemberName, setNewMemberName] = useState('');

  const [currency, setCurrency] = useState('JPY');
  const [baseCurrency, setBaseCurrency] = useState('TWD');
  const [exchangeRate, setExchangeRate] = useState('0.21');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const resetAndClose = () => {
    setStepIndex(1);
    setTitle('');
    setStartDate(todayStr);
    setDaysCount(5);
    setMembers(['我']);
    setNewMemberName('');
    setCurrency('JPY');
    setBaseCurrency('TWD');
    setExchangeRate('0.21');
    setErrorMsg('');
    onClose();
  };

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrency(nextCurrency);
    if (nextCurrency === baseCurrency) {
      setExchangeRate('1');
    } else if (baseCurrency === 'TWD' && CURRENCY_META[nextCurrency]) {
      setExchangeRate(String(CURRENCY_META[nextCurrency].defaultRateToTwd));
    }
  };

  const handleBaseCurrencyChange = (nextBase: string) => {
    setBaseCurrency(nextBase);
    if (currency === nextBase) {
      setExchangeRate('1');
    } else if (nextBase === 'TWD' && CURRENCY_META[currency]) {
      setExchangeRate(String(CURRENCY_META[currency].defaultRateToTwd));
    }
  };

  const handleAddMember = () => {
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    if (members.length >= 4) {
      setErrorMsg('自由行手帳最多支援 4 位同行旅伴。');
      return;
    }
    if (members.includes(trimmed)) {
      setErrorMsg('旅伴名稱不可重複，請加上暱稱區分。');
      return;
    }
    setMembers([...members, trimmed]);
    setNewMemberName('');
    setErrorMsg('');
  };

  const handleUpdateMemberName = (idx: number, val: string) => {
    const next = [...members];
    next[idx] = val;
    setMembers(next);
  };

  const handleRemoveMember = (idx: number) => {
    if (members.length <= 1) return;
    setMembers(members.filter((_, i) => i !== idx));
  };

  const goNextStep = () => {
    setErrorMsg('');
    if (stepIndex === 1) {
      if (!title.trim()) {
        setErrorMsg('請填寫旅程名稱（例如：2026 京都賞楓四日）。');
        return;
      }
      if (!startDate) {
        setErrorMsg('請選擇出發日期。');
        return;
      }
      const clampedDays = Math.max(1, Math.min(30, Number(daysCount) || 1));
      setDaysCount(clampedDays);
      setStepIndex(2);
    } else if (stepIndex === 2) {
      const cleaned = members.map((m) => m.trim()).filter(Boolean);
      if (cleaned.length === 0) {
        setErrorMsg('請至少保留 1 位旅伴名稱。');
        return;
      }
      if (new Set(cleaned).size !== cleaned.length) {
        setErrorMsg('旅伴名稱不可重複。');
        return;
      }
      setMembers(cleaned);
      setStepIndex(3);
    }
  };

  const handleSubmit = () => {
    setErrorMsg('');
    const rateNum = currency === baseCurrency ? 1 : Number.parseFloat(exchangeRate);
    if (!rateNum || Number.isNaN(rateNum) || rateNum <= 0) {
      setErrorMsg('請輸入大於 0 的有效換算匯率。');
      return;
    }

    const days = [];
    for (let i = 1; i <= daysCount; i += 1) {
      days.push(createEmptyDay(i));
    }

    const now = new Date().toISOString();
    const trip: Trip = {
      id: generateId('trip'),
      title: title.trim(),
      startDate,
      daysCount,
      members: members.map((m) => m.trim()).filter(Boolean),
      currency,
      baseCurrency,
      exchangeRate: rateNum,
      days,
      standaloneExpenses: [],
      packingList: createDefaultPackingList(),
      settledTransfers: [],
      createdAt: now,
      updatedAt: now,
    };

    onCreated(trip);
    resetAndClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/45 sm:px-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-trip-title"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-[460px] bg-white border-t sm:border border-[#1A1A1A] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:pb-5 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部標題與關閉鈕 */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E2DF]">
          <div>
            <p className="text-[11px] text-[#666666] num-tabular">
              STEP 0{stepIndex} / 03
            </p>
            <h2 id="create-trip-title" className="font-serif-jp text-[18px] font-semibold text-[#1A1A1A]">
              新建旅遊手帳
            </h2>
          </div>
          <button
            type="button"
            aria-label="關閉新建視窗"
            onClick={resetAndClose}
            className="p-1.5 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* 步驟進度指示條 */}
        <div className="grid grid-cols-3 gap-1.5 my-4 text-[12px]">
          {[
            { num: 1, label: '1. 基本資訊' },
            { num: 2, label: '2. 旅伴設定' },
            { num: 3, label: '3. 幣別匯率' },
          ].map((item) => (
            <div
              key={item.num}
              className={`py-1.5 text-center border num-tabular ${
                stepIndex === item.num
                  ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white font-medium'
                  : stepIndex > item.num
                    ? 'border-[#1A1A1A] bg-white text-[#1A1A1A]'
                    : 'border-[#E2E2DF] bg-[#FAF9F6] text-[#A3A3A3]'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* Step 1: 基本資訊 */}
        {stepIndex === 1 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="input-trip-title" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                旅程名稱
              </label>
              <input
                id="input-trip-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：2026 東京五日散步"
                autoFocus
                className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] text-[#1A1A1A] placeholder:text-[#A3A3A3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="input-trip-date" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                  出發日期
                </label>
                <input
                  id="input-trip-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] text-[#1A1A1A] num-tabular"
                />
              </div>

              <div>
                <label htmlFor="input-trip-days" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                  總天數（1～30 天）
                </label>
                <div className="flex items-center border border-[#E2E2DF] bg-[#FAF9F6]">
                  <button
                    type="button"
                    aria-label="減少天數"
                    onClick={() => setDaysCount((d) => Math.max(1, d - 1))}
                    className="px-3 py-2.5 text-[#1A1A1A] hover:bg-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    id="input-trip-days"
                    type="number"
                    min={1}
                    max={30}
                    value={daysCount}
                    onChange={(e) =>
                      setDaysCount(Math.max(1, Math.min(30, Number.parseInt(e.target.value, 10) || 1)))
                    }
                    className="w-full text-center bg-transparent outline-none text-[14px] font-medium text-[#1A1A1A] num-tabular"
                  />
                  <button
                    type="button"
                    aria-label="增加天數"
                    onClick={() => setDaysCount((d) => Math.min(30, d + 1))}
                    className="px-3 py-2.5 text-[#1A1A1A] hover:bg-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[12px] text-[#666666]">
              系統將自動為你生成 Day 1 ～ Day {daysCount} 的空白步履頁面。
            </p>
          </div>
        )}

        {/* Step 2: 旅伴設定 */}
        {stepIndex === 2 && (
          <div className="space-y-3.5">
            <p className="text-[13px] text-[#666666]">
              設定 1～4 位同行旅伴名稱（用於後續旅費代墊與指定分攤）：
            </p>

            <div className="space-y-2">
              {members.map((member, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-6 text-[12px] text-[#A3A3A3] num-tabular">
                    0{idx + 1}
                  </span>
                  <input
                    type="text"
                    aria-label={`旅伴 ${idx + 1} 名稱`}
                    value={member}
                    onChange={(e) => handleUpdateMemberName(idx, e.target.value)}
                    placeholder="輸入旅伴稱呼"
                    className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] text-[#1A1A1A]"
                  />
                  {members.length > 1 && (
                    <button
                      type="button"
                      aria-label={`移除旅伴 ${member}`}
                      onClick={() => handleRemoveMember(idx)}
                      className="px-2.5 py-2 border border-[#E2E2DF] text-[#666666] hover:text-[#1A1A1A] hover:border-[#1A1A1A] text-[12px] cursor-pointer"
                    >
                      移除
                    </button>
                  )}
                </div>
              ))}
            </div>

            {members.length < 4 && (
              <div className="flex items-center gap-2 pt-1">
                <span className="w-6" />
                <input
                  id="input-new-member"
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMember();
                    }
                  }}
                  placeholder="新增旅伴（如：小陳、阿華）"
                  className="flex-1 px-3 py-2 bg-white border border-dashed border-[#A3A3A3] focus:border-solid focus:border-[#1A1A1A] outline-none text-[13px]"
                />
                <button
                  type="button"
                  id="btn-add-member"
                  onClick={handleAddMember}
                  className="px-3 py-2 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium hover:bg-[#FAF9F6] cursor-pointer shrink-0"
                >
                  ＋ 新增
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step 3: 幣別與匯率 */}
        {stepIndex === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="select-local-currency" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                  當地消費幣別
                </label>
                <select
                  id="select-local-currency"
                  value={currency}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] text-[#1A1A1A]"
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_META[code].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="select-base-currency" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                  結算主幣別
                </label>
                <select
                  id="select-base-currency"
                  value={baseCurrency}
                  onChange={(e) => handleBaseCurrencyChange(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] text-[#1A1A1A]"
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_META[code].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="input-exchange-rate" className="block text-[13px] font-medium text-[#1A1A1A] mb-1.5">
                簡易換算匯率
              </label>
              <div className="flex items-center gap-2 bg-[#FAF9F6] border border-[#E2E2DF] px-3 py-2">
                <span className="text-[13px] text-[#666666] num-tabular shrink-0">
                  1 {currency} =
                </span>
                <input
                  id="input-exchange-rate"
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  disabled={currency === baseCurrency}
                  value={currency === baseCurrency ? '1' : exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] px-2.5 py-1.5 outline-none text-[14px] font-medium text-[#1A1A1A] num-tabular disabled:opacity-60"
                />
                <span className="text-[13px] text-[#1A1A1A] font-medium num-tabular shrink-0">
                  {baseCurrency}
                </span>
              </div>
              <p className="text-[12px] text-[#666666] mt-1.5">
                旅途中隨時可在右上角「··· → 旅程設定」中調整匯率。
              </p>
            </div>
          </div>
        )}

        {/* 錯誤提示 */}
        {errorMsg && (
          <div className="mt-3 px-3 py-2 bg-[#1A1A1A] text-white text-[12px]">
            ! {errorMsg}
          </div>
        )}

        {/* 底部操作列 */}
        <div className="mt-6 pt-3.5 border-t border-[#E2E2DF] flex items-center gap-2.5">
          {stepIndex > 1 ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setStepIndex((s) => (s === 3 ? 2 : 1));
              }}
              className="flex-1 py-2.5 px-4 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[14px] font-medium hover:bg-[#FAF9F6] cursor-pointer"
            >
              上一步
            </button>
          ) : (
            <button
              type="button"
              onClick={resetAndClose}
              className="flex-1 py-2.5 px-4 bg-white border border-[#E2E2DF] text-[#666666] text-[14px] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
            >
              取消
            </button>
          )}

          {stepIndex < 3 ? (
            <button
              type="button"
              id="btn-wizard-next"
              onClick={goNextStep}
              className="flex-1 py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] cursor-pointer"
            >
              下一步
            </button>
          ) : (
            <button
              type="button"
              id="btn-wizard-submit"
              onClick={handleSubmit}
              className="flex-1 py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] cursor-pointer"
            >
              建立手帳
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
