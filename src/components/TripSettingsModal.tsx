import { Minus, Plus } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { CURRENCY_META, type Day, type Trip } from '../types/stepnote';
import { createEmptyDay } from '../utils/time';
import { MobileModalSheet } from './MobileModalSheet';

interface TripSettingsModalProps {
  open: boolean;
  trip: Trip;
  onClose: () => void;
  onSave: (updatedTrip: Trip) => void;
}

const CURRENCY_CODES = ['JPY', 'KRW', 'THB', 'VND', 'USD', 'CNY', 'EUR', 'HKD', 'TWD'];

export const TripSettingsModal: React.FC<TripSettingsModalProps> = (props) => {
  if (!props.open) return null;
  return <TripSettingsForm {...props} />;
};

const TripSettingsForm: React.FC<TripSettingsModalProps> = ({
  trip,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(trip.title);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [daysInput, setDaysInput] = useState(String(trip.daysCount));
  const [memberEntries, setMemberEntries] = useState<Array<{ original?: string; current: string }>>(
    () => trip.members.map((m) => ({ original: m, current: m }))
  );
  const [newMember, setNewMember] = useState('');
  const [currency, setCurrency] = useState(trip.currency);
  const [baseCurrency, setBaseCurrency] = useState(trip.baseCurrency);
  const [exchangeRate, setExchangeRate] = useState(String(trip.exchangeRate));
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmTruncate, setConfirmTruncate] = useState(false);

  const parsedDaysCount = Math.max(1, Math.min(30, Number.parseInt(daysInput, 10) || 1));

  // 檢查哪些原始旅伴已被消費紀錄綁定
  const boundMembers = useMemo(() => {
    const set = new Set<string>();
    for (const d of trip.days) {
      for (const s of d.steps) {
        if (s.expense && ((s.expense.actualAmount ?? 0) > 0 || (s.expense.estimatedAmount ?? 0) > 0)) {
          set.add(s.expense.paidBy);
          s.expense.splitAmong.forEach((m) => set.add(m));
        }
      }
    }
    for (const e of trip.standaloneExpenses) {
      set.add(e.paidBy);
      e.splitAmong.forEach((m) => set.add(m));
    }
    return set;
  }, [trip]);

  const handleAddMember = () => {
    const trimmed = newMember.trim();
    if (!trimmed) return;
    if (memberEntries.length >= 4) {
      setErrorMsg('最多支援 4 位同行旅伴。');
      return;
    }
    if (memberEntries.some((m) => m.current.trim() === trimmed)) {
      setErrorMsg('旅伴名稱不可重複。');
      return;
    }
    setMemberEntries([...memberEntries, { current: trimmed }]);
    setNewMember('');
    setErrorMsg('');
  };

  const handleRemoveMember = (idx: number) => {
    const target = memberEntries[idx];
    if (memberEntries.length <= 1) return;
    if (target.original && boundMembers.has(target.original)) {
      setErrorMsg(`「${target.original}」已有關聯的花費紀錄，請直接改名或先修改相關花費。`);
      return;
    }
    setMemberEntries(memberEntries.filter((_, i) => i !== idx));
    setErrorMsg('');
  };

  const handleSave = () => {
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('旅程名稱不可空白。');
      return;
    }

    const pendingNew = newMember.trim();
    const effectiveEntries =
      pendingNew &&
      memberEntries.length < 4 &&
      !memberEntries.some((m) => m.current.trim() === pendingNew)
        ? [...memberEntries, { current: pendingNew }]
        : memberEntries;

    const cleanedNames = effectiveEntries.map((m) => m.current.trim());
    if (cleanedNames.some((n) => !n)) {
      setErrorMsg('旅伴名稱不可空白。');
      return;
    }
    if (new Set(cleanedNames).size !== cleanedNames.length) {
      setErrorMsg('旅伴名稱不可重複。');
      return;
    }

    const rateNum = currency === baseCurrency ? 1 : Number.parseFloat(exchangeRate);
    if (!rateNum || Number.isNaN(rateNum) || rateNum <= 0) {
      setErrorMsg('請輸入大於 0 的有效換算匯率。');
      return;
    }

    const clampedDays = parsedDaysCount;

    // 檢查縮減天數是否會裁切到已有內容的天數
    if (clampedDays < trip.daysCount && !confirmTruncate) {
      const hasDataInRemovedDays = trip.days
        .slice(clampedDays)
        .some(
          (d) =>
            d.steps.length > 0 ||
            Boolean(d.subtitle.trim()) ||
            Boolean(d.note.hotelName.trim()) ||
            d.note.reminders.length > 0
        );
      if (hasDataInRemovedDays) {
        setConfirmTruncate(true);
        return;
      }
    }

    // 建立旅伴改名對照表，同步更新整本手帳消費與結清鍵值
    const renameMap = new Map<string, string>();
    for (const entry of effectiveEntries) {
      if (entry.original && entry.original !== entry.current.trim()) {
        renameMap.set(entry.original, entry.current.trim());
      }
    }
    const mapMember = (name: string) => renameMap.get(name) || name;

    const nextDays: Day[] = [];
    for (let i = 1; i <= clampedDays; i += 1) {
      const existing = trip.days[i - 1];
      if (!existing) {
        nextDays.push(createEmptyDay(i));
      } else {
        nextDays.push({
          ...existing,
          dayNumber: i,
          steps: existing.steps.map((s) =>
            s.expense
              ? {
                  ...s,
                  expense: {
                    ...s.expense,
                    paidBy: mapMember(s.expense.paidBy),
                    splitAmong: s.expense.splitAmong.map(mapMember),
                  },
                }
              : s
          ),
        });
      }
    }

    const nextStandalone = trip.standaloneExpenses.map((e) => ({
      ...e,
      dayNumber: e.dayNumber && e.dayNumber > clampedDays ? undefined : e.dayNumber,
      paidBy: mapMember(e.paidBy),
      splitAmong: e.splitAmong.map(mapMember),
    }));

    const nextSettled =
      rateNum !== trip.exchangeRate
        ? []
        : (trip.settledTransfers || []).map((key) => {
            const [pair, amt] = key.split(':');
            if (!pair || !amt) return key;
            const [from, to] = pair.split('->');
            return `${mapMember(from)}->${mapMember(to)}:${amt}`;
          });

    onSave({
      ...trip,
      title: title.trim(),
      startDate,
      daysCount: clampedDays,
      members: cleanedNames,
      currency,
      baseCurrency,
      exchangeRate: rateNum,
      days: nextDays,
      standaloneExpenses: nextStandalone,
      settledTransfers: nextSettled,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const footerContent = (
    <div className="flex gap-2.5">
      <button
        type="button"
        onClick={onClose}
        className="flex-1 py-2.5 px-4 bg-white border border-[#E2E2DF] text-[#666666] text-[14px] hover:border-[#1A1A1A] hover:text-[#1A1A1A] cursor-pointer"
      >
        取消
      </button>
      <button
        type="button"
        id="btn-save-trip-settings"
        onClick={handleSave}
        className="flex-1 py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] cursor-pointer"
      >
        {confirmTruncate ? '確認裁切並儲存' : '儲存設定'}
      </button>
    </div>
  );

  return (
    <MobileModalSheet
      titleId="trip-settings-title"
      title="旅程設定"
      onClose={onClose}
      footer={footerContent}
    >
      <div className="space-y-4">
        <div>
          <label className="block text-[12px] font-medium text-[#1A1A1A] mb-1">
            旅程名稱
          </label>
          <input
            type="text"
            enterKeyHint="done"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#666666] mb-1">
              出發日期
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A] num-tabular"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#666666] mb-1">
              總天數（1～30 天）
            </label>
            <div className="flex items-center min-h-[44px] border border-[#E2E2DF] focus-within:border-[#1A1A1A] bg-white">
              <button
                type="button"
                aria-label="減少天數"
                onClick={() => {
                  setConfirmTruncate(false);
                  setDaysInput(String(Math.max(1, parsedDaysCount - 1)));
                }}
                className="px-2.5 py-2.5 text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                max={30}
                value={daysInput}
                onChange={(e) => {
                  setConfirmTruncate(false);
                  setDaysInput(e.target.value);
                }}
                onBlur={() => setDaysInput(String(parsedDaysCount))}
                className="w-full text-center bg-transparent outline-none text-[16px] sm:text-[14px] font-medium text-[#1A1A1A] num-tabular"
              />
              <button
                type="button"
                aria-label="增加天數"
                onClick={() => {
                  setConfirmTruncate(false);
                  setDaysInput(String(Math.min(30, parsedDaysCount + 1)));
                }}
                className="px-2.5 py-2.5 text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 旅伴名單 */}
        <div className="pt-3 border-t border-[#E2E2DF]">
          <label className="block text-[12px] font-medium text-[#666666] mb-2">
            同行旅伴（1～4 人，直接改名將自動同步現有帳目）
          </label>
          <div className="space-y-2">
            {memberEntries.map((entry, idx) => {
              const isBound = Boolean(entry.original && boundMembers.has(entry.original));
              return (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    enterKeyHint="done"
                    value={entry.current}
                    onChange={(e) => {
                      const next = [...memberEntries];
                      next[idx] = { ...next[idx], current: e.target.value };
                      setMemberEntries(next);
                    }}
                    className="flex-1 px-3 py-2.5 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] text-[#1A1A1A]"
                  />
                  {memberEntries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(idx)}
                      className={`px-3 py-2.5 border bg-white text-[12px] cursor-pointer shrink-0 ${
                        isBound
                          ? 'border-[#E2E2DF] text-[#A3A3A3]'
                          : 'border-[#E2E2DF] text-[#666666] hover:border-[#1A1A1A] hover:text-[#1A1A1A]'
                      }`}
                      title={isBound ? '已有綁定花費，不可直接刪除' : '移除旅伴'}
                    >
                      移除
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {memberEntries.length < 4 && (
            <div className="flex items-center gap-2 mt-2">
              <input
                type="text"
                enterKeyHint="done"
                value={newMember}
                onChange={(e) => setNewMember(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMember();
                  }
                }}
                placeholder="新增旅伴名稱"
                className="flex-1 px-3 py-2.5 bg-white border border-dashed border-[#A3A3A3] focus:border-solid focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="px-3.5 py-2.5 bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[12px] font-medium cursor-pointer shrink-0"
              >
                ＋ 新增
              </button>
            </div>
          )}
        </div>

        {/* 幣別與匯率 */}
        <div className="pt-3 border-t border-[#E2E2DF] space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#666666] mb-1">
                當地消費幣別
              </label>
              <select
                value={currency}
                onChange={(e) => {
                  const next = e.target.value;
                  setCurrency(next);
                  if (next === baseCurrency) setExchangeRate('1');
                }}
                className="w-full min-h-[44px] px-2.5 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
              >
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#666666] mb-1">
                結算主幣別
              </label>
              <select
                value={baseCurrency}
                onChange={(e) => {
                  const next = e.target.value;
                  setBaseCurrency(next);
                  if (currency === next) setExchangeRate('1');
                }}
                className="w-full min-h-[44px] px-2.5 py-2 bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
              >
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#666666] mb-1">
              換算匯率
            </label>
            <div className="flex items-center gap-2 bg-[#FAF9F6] border border-[#E2E2DF] px-3 py-2">
              <span className="text-[13px] text-[#666666] num-tabular shrink-0">
                1 {currency} =
              </span>
              <input
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                step="0.0001"
                min="0.0001"
                disabled={currency === baseCurrency}
                value={currency === baseCurrency ? '1' : exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full bg-white border border-[#E2E2DF] focus:border-[#1A1A1A] px-3 py-2 outline-none text-[16px] sm:text-[14px] font-medium text-[#1A1A1A] num-tabular"
              />
              <span className="text-[13px] text-[#1A1A1A] num-tabular shrink-0">
                {baseCurrency}
              </span>
            </div>
          </div>
        </div>

        {confirmTruncate && (
          <div className="p-3 bg-[#1A1A1A] text-white text-[12px] leading-relaxed">
            ! 縮減天數後，Day {parsedDaysCount + 1} ～ Day {trip.daysCount} 內的行程與便條將會被移除。若確定要裁切，請再點擊一次「確認裁切並儲存」。
          </div>
        )}

        {errorMsg && (
          <div className="px-3 py-2 bg-[#1A1A1A] text-white text-[12px]">
            ! {errorMsg}
          </div>
        )}
      </div>
    </MobileModalSheet>
  );
};
