import { Check, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { StandaloneExpense, Trip, UnifiedExpenseItem } from '../types/stepnote';
import { calculateTripSettlement, formatMoney } from '../utils/settlement';
import { ExpenseFormModal } from './ExpenseFormModal';

interface LedgerViewProps {
  trip: Trip;
  defaultDayNumber?: number;
  onToggleTransferSettled: (transferKey: string) => void;
  onSaveStandaloneExpense: (expense: StandaloneExpense) => void;
  onDeleteStandaloneExpense: (expenseId: string) => void;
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

export const LedgerView: React.FC<LedgerViewProps> = ({
  trip,
  defaultDayNumber,
  onToggleTransferSettled,
  onSaveStandaloneExpense,
  onDeleteStandaloneExpense,
  onUpdateStepExpense,
}) => {
  const [groupMode, setGroupMode] = useState<'byDay' | 'byPayer'>('byDay');
  const [showMemberDetail, setShowMemberDetail] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<UnifiedExpenseItem | null>(null);

  const summary = useMemo(() => calculateTripSettlement(trip), [trip]);

  // 分組明細
  const groupedExpenses = useMemo(() => {
    if (groupMode === 'byDay') {
      const map = new Map<string, { label: string; items: UnifiedExpenseItem[]; subtotalBase: number }>();

      for (const exp of summary.expenses) {
        const key = exp.dayNumber ? `day_${exp.dayNumber}` : 'common';
        const dayObj = exp.dayNumber
          ? trip.days.find((d) => d.dayNumber === exp.dayNumber)
          : undefined;
        const label = exp.dayNumber
          ? `Day ${exp.dayNumber}${dayObj?.subtitle ? ` · ${dayObj.subtitle}` : ''}`
          : '行前／整趟共通';

        const group = map.get(key) || { label, items: [], subtotalBase: 0 };
        group.items.push(exp);
        group.subtotalBase += exp.amountInBase;
        map.set(key, group);
      }

      // 讓「行前／共通」排最前，其餘依 Day 1, Day 2 排序
      return Array.from(map.entries())
        .sort(([k1], [k2]) => {
          if (k1 === 'common') return -1;
          if (k2 === 'common') return 1;
          const n1 = Number(k1.replace('day_', ''));
          const n2 = Number(k2.replace('day_', ''));
          return n1 - n2;
        })
        .map(([, val]) => val);
    }

    // 依代墊人檢視
    const map = new Map<string, { label: string; items: UnifiedExpenseItem[]; subtotalBase: number }>();
    for (const member of trip.members) {
      map.set(member, { label: `${member} 代墊`, items: [], subtotalBase: 0 });
    }
    for (const exp of summary.expenses) {
      const group = map.get(exp.paidBy) || {
        label: `${exp.paidBy} 代墊`,
        items: [],
        subtotalBase: 0,
      };
      group.items.push(exp);
      group.subtotalBase += exp.amountInBase;
      map.set(exp.paidBy, group);
    }

    return Array.from(map.values()).filter((g) => g.items.length > 0);
  }, [groupMode, summary.expenses, trip.days, trip.members]);

  return (
    <div className="flex-1 flex flex-col px-4 pt-4 pb-28 space-y-5">
      {/* 1. 總覽摘要卡 */}
      <section className="bg-white border border-[#E2E2DF] p-4">
        <div className="flex items-baseline justify-between border-b border-[#E2E2DF] pb-3">
          <div>
            <p className="text-[11px] tracking-wider text-[#666666] mb-1">
              整趟旅程總花費（折合 {trip.baseCurrency}）
            </p>
            <div
              id="ledger-total-base"
              className="text-[24px] font-bold text-[#1A1A1A] num-tabular leading-tight"
            >
              {formatMoney(summary.totalBaseAmount, trip.baseCurrency)}
            </div>

            {trip.currency !== trip.baseCurrency && (
              <p className="text-[12px] text-[#666666] mt-1 num-tabular">
                當地幣別消費小計：{formatMoney(summary.totalLocalCurrencyAmount, trip.currency)}
                {summary.totalBaseDirectAmount > 0
                  ? `（另含 ${trip.baseCurrency} 直付 ${formatMoney(summary.totalBaseDirectAmount, trip.baseCurrency)}）`
                  : ''}
              </p>
            )}
          </div>

          <div className="text-right shrink-0 num-tabular">
            <p className="text-[11px] text-[#666666] mb-0.5">匯率基準</p>
            <span className="inline-block px-2 py-0.5 bg-[#FAF9F6] border border-[#E2E2DF] text-[11px] text-[#1A1A1A]">
              1 {trip.currency} = {trip.exchangeRate} {trip.baseCurrency}
            </span>
          </div>
        </div>

        <div className="pt-3 flex items-center justify-between text-[13px]">
          <span className="text-[#666666]">
            每人平均花費（{trip.members.length} 人）
          </span>
          <span className="font-semibold text-[#1A1A1A] num-tabular">
            {formatMoney(summary.averagePerMemberBase, trip.baseCurrency)} / 人
          </span>
        </div>

        {/* 可展開查看每人實付 vs 應付淨額表 */}
        <div className="mt-2.5 pt-2 border-t border-dashed border-[#E2E2DF]">
          <button
            type="button"
            onClick={() => setShowMemberDetail((s) => !s)}
            className="w-full flex items-center justify-between text-[12px] text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
          >
            <span>查看各旅伴實付與應分攤明細</span>
            {showMemberDetail ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showMemberDetail && (
            <div className="mt-2.5 space-y-1.5 text-[12px] num-tabular animate-fade-in">
              {summary.memberBalances.map((mb) => (
                <div
                  key={mb.member}
                  className="flex items-center justify-between py-1 px-2.5 bg-[#FAF9F6] border border-[#E2E2DF]"
                >
                  <span className="font-medium text-[#1A1A1A]">{mb.member}</span>
                  <div className="text-right text-[#666666]">
                    <span>實付 {formatMoney(mb.paidBase, trip.baseCurrency)}</span>
                    <span className="mx-1.5">·</span>
                    <span>應付 {formatMoney(mb.owedBase, trip.baseCurrency)}</span>
                    <span className="ml-2 font-semibold text-[#1A1A1A]">
                      ({mb.netBase >= 0 ? `+${mb.netBase.toLocaleString()}` : mb.netBase.toLocaleString()})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. 「誰該給誰多少錢」最小轉帳結算清單 */}
      <section className="bg-white border border-[#E2E2DF] p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif-jp text-[16px] font-semibold text-[#1A1A1A]">
            分帳結算清單
          </h3>
          <span className="text-[11px] text-[#666666]">
            最少轉帳次數試算
          </span>
        </div>

        {summary.transfers.length === 0 ? (
          <div className="py-5 px-3 bg-[#FAF9F6] border border-dashed border-[#A3A3A3] text-center text-[13px] text-[#666666]">
            {summary.expenses.length === 0
              ? '尚無實際花費紀錄，記帳後將自動計算最簡結算方式。'
              : '目前每位旅伴帳目完全平衡，無須互相轉帳。'}
          </div>
        ) : (
          <ul id="settlement-transfer-list" className="space-y-2">
            {summary.transfers.map((tr) => (
              <li
                key={tr.key}
                className={`flex items-center justify-between gap-2 p-3 border transition-colors ${
                  tr.settled
                    ? 'bg-[#FAF9F6] border-[#E2E2DF] text-[#A3A3A3]'
                    : 'bg-white border-[#1A1A1A] text-[#1A1A1A]'
                }`}
              >
                <div className="min-w-0 flex items-center flex-wrap gap-1.5 text-[14px] num-tabular">
                  <span className={`font-semibold ${tr.settled ? 'line-through' : ''}`}>
                    {tr.from}
                  </span>
                  <span className="text-[#A3A3A3] text-[12px] tracking-tighter">
                    ──→
                  </span>
                  <span className={`font-semibold ${tr.settled ? 'line-through' : ''}`}>
                    {tr.to}
                  </span>
                  <span className="text-[#666666]">：</span>
                  <span className={`font-bold ${tr.settled ? 'line-through' : ''}`}>
                    {formatMoney(tr.amount, trip.baseCurrency)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleTransferSettled(tr.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 border text-[12px] cursor-pointer transition-colors ${
                    tr.settled
                      ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                      : 'bg-white border-[#1A1A1A] text-[#1A1A1A] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 border flex items-center justify-center ${
                      tr.settled
                        ? 'border-white bg-[#1A1A1A] text-white'
                        : 'border-[#1A1A1A] bg-white'
                    }`}
                  >
                    {tr.settled && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                  </span>
                  {tr.settled ? '已結清' : '標記結清'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. 消費明細列表 */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif-jp text-[16px] font-semibold text-[#1A1A1A]">
            消費明細（{summary.expenses.length} 筆）
          </h3>

          <div className="flex border border-[#1A1A1A] bg-white">
            <button
              type="button"
              id="btn-group-by-day"
              onClick={() => setGroupMode('byDay')}
              className={`px-2.5 py-1 text-[12px] cursor-pointer ${
                groupMode === 'byDay'
                  ? 'bg-[#1A1A1A] text-white font-medium'
                  : 'bg-white text-[#1A1A1A]'
              }`}
            >
              依天數
            </button>
            <button
              type="button"
              id="btn-group-by-payer"
              onClick={() => setGroupMode('byPayer')}
              className={`px-2.5 py-1 text-[12px] cursor-pointer ${
                groupMode === 'byPayer'
                  ? 'bg-[#1A1A1A] text-white font-medium'
                  : 'bg-white text-[#1A1A1A]'
              }`}
            >
              依代墊人
            </button>
          </div>
        </div>

        {groupedExpenses.length === 0 ? (
          <div className="border border-dashed border-[#A3A3A3] bg-white/60 py-10 px-5 text-center">
            <p className="font-serif-jp text-[15px] text-[#1A1A1A] mb-1">
              帳頁尚無消費明細
            </p>
            <p className="text-[12px] text-[#666666]">
              點擊右下角「＋ 記一筆」新增機票、網卡或旅途消費；在「每日步履」行程卡內填寫的實際花費也會自動彙整於此。
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedExpenses.map((group) => (
              <div key={group.label}>
                <div className="flex items-center justify-between text-[12px] text-[#666666] mb-1.5 px-0.5">
                  <span className="font-medium text-[#1A1A1A]">{group.label}</span>
                  <span className="num-tabular">
                    小計 {formatMoney(group.subtotalBase, trip.baseCurrency)}
                  </span>
                </div>

                <div className="bg-white border border-[#E2E2DF] divide-y divide-[#E2E2DF]">
                  {group.items.map((item) => {
                    const isAllMembers = item.splitAmong.length === trip.members.length;
                    return (
                      <button
                        key={`${item.sourceType}_${item.id}`}
                        type="button"
                        onClick={() => {
                          setEditingExpense(item);
                          setModalOpen(true);
                        }}
                        className="w-full p-3.5 flex items-start justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <span className="text-[14px] font-medium text-[#1A1A1A] break-words">
                              {item.title}
                            </span>
                            <span className="px-1.5 py-0.2 border border-[#E2E2DF] bg-[#FAF9F6] text-[10px] text-[#666666] num-tabular">
                              {item.sourceType === 'step'
                                ? `Day ${item.dayNumber} 行程`
                                : item.dayNumber
                                  ? `Day ${item.dayNumber} 獨立`
                                  : '行前／共通'}
                            </span>
                          </div>

                          <p className="text-[12px] text-[#666666]">
                            <span className="text-[#1A1A1A] font-medium">{item.paidBy}</span> 先付
                            {' · '}
                            {isAllMembers
                              ? `全體 ${trip.members.length} 人均分`
                              : `指定：${item.splitAmong.join('、')}`}
                          </p>
                        </div>

                        <div className="text-right shrink-0 num-tabular">
                          <div className="text-[14px] font-semibold text-[#1A1A1A]">
                            {formatMoney(item.actualAmount, item.currency)}
                          </div>
                          {item.currency !== trip.baseCurrency && (
                            <div className="text-[11px] text-[#666666]">
                              ≈ {formatMoney(item.amountInBase, trip.baseCurrency)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 底部懸浮「＋ 記一筆」按鈕 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] pointer-events-none px-4 pb-[calc(14px+env(safe-area-inset-bottom))] flex justify-end z-20">
        <button
          type="button"
          id="btn-add-expense"
          onClick={() => {
            setEditingExpense(null);
            setModalOpen(true);
          }}
          className="pointer-events-auto h-11 px-5 rounded-full bg-[#1A1A1A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#333333] active:opacity-90 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          記一筆
        </button>
      </div>

      {/* 新增／編輯單筆消費彈窗 */}
      <ExpenseFormModal
        open={modalOpen}
        trip={trip}
        editingItem={editingExpense}
        defaultDayNumber={defaultDayNumber}
        onClose={() => setModalOpen(false)}
        onSaveStandalone={onSaveStandaloneExpense}
        onDeleteStandalone={onDeleteStandaloneExpense}
        onUpdateStepExpense={onUpdateStepExpense}
      />
    </div>
  );
};
