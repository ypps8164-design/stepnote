import {
  CURRENCY_META,
  type Day,
  type MemberBalance,
  type TransferItem,
  type Trip,
  type UnifiedExpenseItem,
} from '../types/stepnote';

export function getCurrencySymbol(code: string): string {
  return CURRENCY_META[code]?.symbol || `${code} `;
}

export function formatMoney(amount: number, currencyCode: string): string {
  const rounded = Math.round(amount);
  const symbol = CURRENCY_META[currencyCode]?.symbol;
  const formattedNum = rounded.toLocaleString('en-US');
  if (symbol) {
    return `${symbol} ${formattedNum}`;
  }
  return `${currencyCode} ${formattedNum}`;
}

export function convertToBaseCurrency(
  amount: number,
  currency: string,
  trip: Pick<Trip, 'currency' | 'baseCurrency' | 'exchangeRate'>
): number {
  if (!amount) return 0;
  if (currency === trip.baseCurrency) return amount;
  return amount * (trip.exchangeRate || 1);
}

export interface DayExpenseSummary {
  estimatedLocal: number;
  estimatedBase: number;
  actualLocal: number;
  actualBase: number;
}

/**
 * 計算單日「預估花費 / 實際花費」小計
 * - 預估花費：統計當日所有「必去」行程的 estimatedAmount
 * - 實際花費：統計當日所有已填寫 actualAmount > 0 的行程花費
 */
export function calculateDayBudgetSummary(day: Day, trip: Trip): DayExpenseSummary {
  let estimatedLocal = 0;
  let estimatedBase = 0;
  let actualLocal = 0;
  let actualBase = 0;

  for (const step of day.steps) {
    if (!step.expense) continue;
    const expCurrency = step.expense.currency || trip.currency;

    if (step.status === 'must' && (step.expense.estimatedAmount ?? 0) > 0) {
      const est = step.expense.estimatedAmount!;
      if (expCurrency === trip.currency) {
        estimatedLocal += est;
      }
      estimatedBase += convertToBaseCurrency(est, expCurrency, trip);
    }

    if ((step.expense.actualAmount ?? 0) > 0) {
      const act = step.expense.actualAmount!;
      if (expCurrency === trip.currency) {
        actualLocal += act;
      }
      actualBase += convertToBaseCurrency(act, expCurrency, trip);
    }
  }

  return {
    estimatedLocal: Math.round(estimatedLocal),
    estimatedBase: Math.round(estimatedBase),
    actualLocal: Math.round(actualLocal),
    actualBase: Math.round(actualBase),
  };
}

/**
 * 彙整整趟旅程所有已實際發生（actualAmount > 0）的花費明細：
 * 包含「每日行程卡片內填寫的實際花費」＋「帳頁獨立新增的花費」
 */
export function collectUnifiedExpenses(trip: Trip): UnifiedExpenseItem[] {
  const list: UnifiedExpenseItem[] = [];

  for (const day of trip.days) {
    for (const step of day.steps) {
      const exp = step.expense;
      if (!exp || !exp.actualAmount || exp.actualAmount <= 0) continue;
      const currency = exp.currency || trip.currency;
      const validPaidBy = trip.members.includes(exp.paidBy) ? exp.paidBy : trip.members[0] || '我';
      const validSplit = (exp.splitAmong || []).filter((m) => trip.members.includes(m));
      const splitAmong = validSplit.length > 0 ? validSplit : [...trip.members];

      list.push({
        id: step.id,
        sourceType: 'step',
        dayNumber: day.dayNumber,
        title: step.title,
        category: step.category,
        actualAmount: exp.actualAmount,
        currency,
        amountInBase: convertToBaseCurrency(exp.actualAmount, currency, trip),
        paidBy: validPaidBy,
        splitAmong,
        memo: step.memo,
      });
    }
  }

  for (const item of trip.standaloneExpenses || []) {
    if (!item.actualAmount || item.actualAmount <= 0) continue;
    const currency = item.currency || trip.currency;
    const validPaidBy = trip.members.includes(item.paidBy) ? item.paidBy : trip.members[0] || '我';
    const validSplit = (item.splitAmong || []).filter((m) => trip.members.includes(m));
    const splitAmong = validSplit.length > 0 ? validSplit : [...trip.members];

    list.push({
      id: item.id,
      sourceType: 'standalone',
      dayNumber: item.dayNumber,
      title: item.title,
      actualAmount: item.actualAmount,
      currency,
      amountInBase: convertToBaseCurrency(item.actualAmount, currency, trip),
      paidBy: validPaidBy,
      splitAmong,
      memo: item.memo,
    });
  }

  return list;
}

export interface TripSettlementSummary {
  expenses: UnifiedExpenseItem[];
  totalBaseAmount: number;
  totalLocalCurrencyAmount: number;
  totalBaseDirectAmount: number;
  averagePerMemberBase: number;
  memberBalances: MemberBalance[];
  transfers: TransferItem[];
}

/**
 * Net Balance 最小轉帳分帳結算演算法：
 * 1. 每筆實際花費先依旅程匯率換算為「主幣別」
 * 2. 依指定分攤旅伴均分計算每位旅伴的應付總額
 * 3. 淨額 = 個人實付總額 - 個人應付總額
 * 4. 由最大應付款人優先向最大應收款人結算，確保轉帳筆數最少
 */
export function calculateTripSettlement(trip: Trip): TripSettlementSummary {
  const expenses = collectUnifiedExpenses(trip);
  const members = trip.members.length > 0 ? trip.members : ['我'];

  let totalBaseFloat = 0;
  let totalLocalCurrencyAmount = 0;
  let totalBaseDirectAmount = 0;

  const paidMap = new Map<string, number>();
  const owedMap = new Map<string, number>();
  for (const m of members) {
    paidMap.set(m, 0);
    owedMap.set(m, 0);
  }

  for (const exp of expenses) {
    totalBaseFloat += exp.amountInBase;
    if (exp.currency === trip.currency) {
      totalLocalCurrencyAmount += exp.actualAmount;
    } else if (exp.currency === trip.baseCurrency) {
      totalBaseDirectAmount += exp.actualAmount;
    }

    paidMap.set(exp.paidBy, (paidMap.get(exp.paidBy) || 0) + exp.amountInBase);

    const targets = exp.splitAmong.length > 0 ? exp.splitAmong : members;
    const share = exp.amountInBase / targets.length;
    for (const target of targets) {
      owedMap.set(target, (owedMap.get(target) || 0) + share);
    }
  }

  const memberBalances: MemberBalance[] = members.map((member) => {
    const paidBase = paidMap.get(member) || 0;
    const owedBase = owedMap.get(member) || 0;
    return {
      member,
      paidBase: Math.round(paidBase),
      owedBase: Math.round(owedBase),
      netBase: paidBase - owedBase,
    };
  });

  // 將淨額四捨五入至整數並校正 ±1 尾差，確保全體淨額總和嚴格為 0
  const workingNets = members.map((member) => ({
    member,
    exactNet: (paidMap.get(member) || 0) - (owedMap.get(member) || 0),
    net: Math.round((paidMap.get(member) || 0) - (owedMap.get(member) || 0)),
  }));

  let drift = workingNets.reduce((sum, item) => sum + item.net, 0);
  if (drift !== 0 && workingNets.length > 0) {
    // 優先在絕對值最大的旅伴上微調尾差
    const sortedByImpact = [...workingNets].sort(
      (a, b) => Math.abs(b.exactNet) - Math.abs(a.exactNet)
    );
    let idx = 0;
    while (drift !== 0) {
      const target = sortedByImpact[idx % sortedByImpact.length];
      if (drift > 0) {
        target.net -= 1;
        drift -= 1;
      } else {
        target.net += 1;
        drift += 1;
      }
      idx += 1;
    }
  }

  // 同步回傳顯示用的整數 netBase
  for (const mb of memberBalances) {
    const found = workingNets.find((w) => w.member === mb.member);
    mb.netBase = found ? found.net : Math.round(mb.netBase);
  }

  const debtors = workingNets
    .filter((w) => w.net < 0)
    .map((w) => ({ member: w.member, remaining: -w.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = workingNets
    .filter((w) => w.net > 0)
    .map((w) => ({ member: w.member, remaining: w.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const settledSet = new Set(trip.settledTransfers || []);
  const transfers: TransferItem[] = [];

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    // 每次配對前重新維持最大應付對最大應收，確保最少轉帳次數
    debtors.sort((a, b) => b.remaining - a.remaining);
    creditors.sort((a, b) => b.remaining - a.remaining);

    const debtor = debtors[0];
    const creditor = creditors[0];
    if (!debtor || !creditor || debtor.remaining <= 0 || creditor.remaining <= 0) {
      break;
    }

    const transferAmount = Math.min(debtor.remaining, creditor.remaining);
    if (transferAmount > 0) {
      const key = `${debtor.member}->${creditor.member}:${transferAmount}`;
      transfers.push({
        key,
        from: debtor.member,
        to: creditor.member,
        amount: transferAmount,
        settled: settledSet.has(key),
      });
    }

    debtor.remaining -= transferAmount;
    creditor.remaining -= transferAmount;

    if (debtor.remaining === 0) debtors.shift();
    if (creditor.remaining === 0) creditors.shift();
  }

  const totalBaseAmount = Math.round(totalBaseFloat);
  const averagePerMemberBase =
    members.length > 0 ? Math.round(totalBaseFloat / members.length) : 0;

  return {
    expenses,
    totalBaseAmount,
    totalLocalCurrencyAmount: Math.round(totalLocalCurrencyAmount),
    totalBaseDirectAmount: Math.round(totalBaseDirectAmount),
    averagePerMemberBase,
    memberBalances,
    transfers,
  };
}
