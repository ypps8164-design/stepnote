import { Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import type { StandaloneExpense, Trip, UnifiedExpenseItem } from '../types/stepnote';
import { generateId } from '../utils/time';

interface ExpenseFormModalProps {
  open: boolean;
  trip: Trip;
  editingItem?: UnifiedExpenseItem | null;
  defaultDayNumber?: number;
  onClose: () => void;
  onSaveStandalone: (expense: StandaloneExpense) => void;
  onDeleteStandalone: (expenseId: string) => void;
  onUpdateStepExpense: (
    stepId: string,
    dayNumber: number,
    updates: {
      actualAmount?: number;
      currency: string;
      paidBy: string;
      splitAmong: string[];
    } | null
  ) => void;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = (props) => {
  if (!props.open) return null;
  return <ExpenseFormInner {...props} />;
};

const ExpenseFormInner: React.FC<ExpenseFormModalProps> = ({
  trip,
  editingItem,
  defaultDayNumber,
  onClose,
  onSaveStandalone,
  onDeleteStandalone,
  onUpdateStepExpense,
}) => {
  const isStepSource = editingItem?.sourceType === 'step';

  const [title, setTitle] = useState(editingItem?.title ?? '');
  const [dayNumberValue, setDayNumberValue] = useState<string>(() => {
    if (editingItem) {
      return editingItem.dayNumber ? String(editingItem.dayNumber) : 'common';
    }
    return defaultDayNumber ? String(defaultDayNumber) : 'common';
  });
  const [actualAmount, setActualAmount] = useState(
    editingItem ? String(editingItem.actualAmount) : ''
  );
  const [currency, setCurrency] = useState(editingItem?.currency || trip.currency);
  const [paidBy, setPaidBy] = useState(
    editingItem && trip.members.includes(editingItem.paidBy)
      ? editingItem.paidBy
      : trip.members[0] || '我'
  );
  const [splitAmong, setSplitAmong] = useState<string[]>(() => {
    if (editingItem && editingItem.splitAmong.length > 0) {
      const filtered = editingItem.splitAmong.filter((m) => trip.members.includes(m));
      if (filtered.length > 0) return filtered;
    }
    return [...trip.members];
  });
  const [memo, setMemo] = useState(editingItem?.memo || '');
  const [errorMsg, setErrorMsg] = useState('');

  const currencyChoices =
    trip.currency === trip.baseCurrency ? [trip.currency] : [trip.currency, trip.baseCurrency];

  const toggleSplitMember = (member: string) => {
    if (splitAmong.includes(member)) {
      if (splitAmong.length <= 1) return;
      setSplitAmong(splitAmong.filter((m) => m !== member));
    } else {
      setSplitAmong([...splitAmong, member]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number.parseFloat(actualAmount);
    if (!amountNum || Number.isNaN(amountNum) || amountNum <= 0) {
      setErrorMsg('請輸入大於 0 的實際花費金額。');
      return;
    }
    if (splitAmong.length === 0) {
      setErrorMsg('請至少勾選 1 位分攤旅伴。');
      return;
    }

    if (isStepSource && editingItem && editingItem.dayNumber) {
      onUpdateStepExpense(editingItem.id, editingItem.dayNumber, {
        actualAmount: amountNum,
        currency,
        paidBy,
        splitAmong,
      });
      onClose();
      return;
    }

    if (!title.trim()) {
      setErrorMsg('請輸入消費項目名稱（例如：機票、eSIM 網卡、計程車）。');
      return;
    }

    const existingStandalone = editingItem
      ? trip.standaloneExpenses.find((x) => x.id === editingItem.id)
      : undefined;

    const expenseObj: StandaloneExpense = {
      id: existingStandalone?.id || generateId('exp'),
      title: title.trim(),
      dayNumber: dayNumberValue === 'common' ? undefined : Number.parseInt(dayNumberValue, 10),
      actualAmount: amountNum,
      currency,
      paidBy,
      splitAmong,
      memo: memo.trim() || undefined,
      createdAt: existingStandalone?.createdAt || new Date().toISOString(),
    };

    onSaveStandalone(expenseObj);
    onClose();
  };

  const handleRemove = () => {
    if (!editingItem) return;
    if (isStepSource && editingItem.dayNumber) {
      onUpdateStepExpense(editingItem.id, editingItem.dayNumber, null);
    } else {
      onDeleteStandalone(editingItem.id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/45 sm:px-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-form-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[92dvh] overflow-y-auto bg-white border-t sm:border border-[#1A1A1A] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:pb-5 animate-slide-up"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E2DF]">
          <div>
            {isStepSource && editingItem && (
              <p className="text-[11px] text-[#666666] num-tabular">
                來自行程卡片 · Day {editingItem.dayNumber}
              </p>
            )}
            <h2 id="expense-form-title" className="font-serif-jp text-[18px] font-semibold text-[#1A1A1A]">
              {editingItem ? '編輯消費與分帳' : '記一筆旅費'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="關閉記帳視窗"
            onClick={onClose}
            className="p-1.5 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-4 mt-4">
          {/* 項目名稱與歸屬天數 */}
          <div>
            <label htmlFor="input-expense-title" className="block text-[12px] font-medium text-[#666666] mb-1">
              消費項目名稱
            </label>
            <input
              id="input-expense-title"
              type="text"
              disabled={isStepSource}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：來回機票、eSIM 網卡、夜間共乘計程車"
              autoFocus={!editingItem}
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[14px] disabled:opacity-70"
            />
          </div>

          {!isStepSource && (
            <div>
              <label htmlFor="select-expense-day" className="block text-[12px] font-medium text-[#666666] mb-1">
                歸屬天數
              </label>
              <select
                id="select-expense-day"
                value={dayNumberValue}
                onChange={(e) => setDayNumberValue(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[13px] num-tabular"
              >
                <option value="common">行前／整趟共通花費</option>
                {trip.days.map((d) => (
                  <option key={d.dayNumber} value={String(d.dayNumber)}>
                    Day {d.dayNumber} {d.subtitle ? `· ${d.subtitle}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 金額與幣別 */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="input-expense-amount" className="text-[12px] font-medium text-[#666666]">
                實際金額 *
              </label>
              {currencyChoices.length > 1 && (
                <div className="flex border border-[#E2E2DF]">
                  {currencyChoices.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCurrency(c)}
                      className={`px-2.5 py-0.5 text-[11px] num-tabular cursor-pointer ${
                        currency === c
                          ? 'bg-[#1A1A1A] text-white'
                          : 'bg-white text-[#666666]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center bg-[#FAF9F6] border border-[#E2E2DF] focus-within:border-[#1A1A1A] focus-within:bg-white px-3 py-2">
              <span className="text-[13px] font-medium text-[#666666] mr-2 num-tabular">
                {currency}
              </span>
              <input
                id="input-expense-amount"
                type="number"
                min={0}
                step="any"
                value={actualAmount}
                onChange={(e) => setActualAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent outline-none text-[16px] font-semibold text-[#1A1A1A] num-tabular"
              />
            </div>
          </div>

          {/* 代墊付款人 */}
          <div>
            <span className="block text-[12px] font-medium text-[#666666] mb-1.5">
              誰先代墊付款？
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {trip.members.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaidBy(m)}
                  className={`py-2 px-2.5 text-[13px] border text-center cursor-pointer truncate ${
                    paidBy === m
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] font-medium'
                      : 'bg-[#FAF9F6] text-[#666666] border-[#E2E2DF] hover:border-[#1A1A1A]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* 分攤對象 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[12px] font-medium text-[#666666]">
                由誰分攤？（已選 {splitAmong.length} 人均分）
              </span>
              {splitAmong.length < trip.members.length && (
                <button
                  type="button"
                  onClick={() => setSplitAmong([...trip.members])}
                  className="text-[11px] text-[#1A1A1A] underline cursor-pointer"
                >
                  全體均分
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {trip.members.map((m) => {
                const checked = splitAmong.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleSplitMember(m)}
                    className={`py-2 px-2.5 text-[13px] border text-center cursor-pointer truncate ${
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

          {!isStepSource && (
            <div>
              <label htmlFor="input-expense-memo" className="block text-[12px] font-medium text-[#666666] mb-1">
                備註（選填）
              </label>
              <input
                id="input-expense-memo"
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="例如：刷海外回饋卡、含行李加購..."
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] focus:bg-white outline-none text-[13px]"
              />
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-3 px-3 py-2 bg-[#1A1A1A] text-white text-[12px]">
            ! {errorMsg}
          </div>
        )}

        <div className="mt-5 pt-3.5 border-t border-[#E2E2DF] flex items-center gap-2">
          {editingItem && (
            <button
              type="button"
              onClick={handleRemove}
              className="py-2.5 px-3 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[#666666] hover:text-[#1A1A1A] text-[13px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              {isStepSource ? '清除金額' : '刪除'}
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
            id="btn-save-expense"
            className="flex-1 py-2.5 px-4 bg-[#1A1A1A] text-white text-[14px] font-medium hover:bg-[#333333] cursor-pointer"
          >
            儲存帳目
          </button>
        </div>
      </form>
    </div>
  );
};
