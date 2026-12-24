import { describe, expect, it } from 'vitest';
import type { Step, Trip } from '../types/stepnote';
import { calculateTripSettlement } from './settlement';
import {
  getBufferConflict,
  getDefaultNextStartTime,
  moveMustStepWithCascade,
  swapBackupWithMust,
} from './time';

const makeStep = (overrides: Partial<Step>): Step => ({
  id: 's1',
  status: 'must',
  category: 'spot',
  title: '淺草寺',
  startTime: '09:30',
  durationMin: 90,
  mapUrl: '',
  memo: '',
  travelAfterMin: 20,
  bufferAfterMin: 10,
  ...overrides,
});

describe('StepNote 時間軸與備案交換邏輯', () => {
  it('能精準偵測步間留白時間過緊與差額分鐘數', () => {
    const prev = makeStep({ startTime: '09:30', durationMin: 90, travelAfterMin: 20, bufferAfterMin: 10 });
    // prev 結束 11:00 + 30 分 = 最早 11:30
    const tightNext = makeStep({ id: 's2', startTime: '11:15' });
    const okNext = makeStep({ id: 's3', startTime: '11:30' });

    const conflict = getBufferConflict(prev, tightNext);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.shortfallMin).toBe(15);

    const safe = getBufferConflict(prev, okNext);
    expect(safe.hasConflict).toBe(false);
    expect(safe.shortfallMin).toBe(0);
  });

  it('新增一站預設帶入最後一站結束時間 + 30 分鐘', () => {
    const steps = [makeStep({ startTime: '10:00', durationMin: 90 })]; // 11:30 結束
    expect(getDefaultNextStartTime(steps)).toBe('12:00');
  });

  it('上下移動時自動順延重算兩站開始時間', () => {
    const s1 = makeStep({ id: 's1', title: 'A', startTime: '09:00', durationMin: 60, travelAfterMin: 15, bufferAfterMin: 5 });
    const s2 = makeStep({ id: 's2', title: 'B', startTime: '10:30', durationMin: 90, travelAfterMin: 10, bufferAfterMin: 10 });
    const moved = moveMustStepWithCascade([s1, s2], 's2', 'up');
    expect(moved[0].id).toBe('s2');
    expect(moved[0].startTime).toBe('09:00');
    // B 09:00 + 90 + 10 + 10 = 10:50
    expect(moved[1].id).toBe('s1');
    expect(moved[1].startTime).toBe('10:50');
  });

  it('備案替換必去行程時一鍵互換狀態與位置並繼承開始時間', () => {
    const must = makeStep({ id: 'm1', status: 'must', startTime: '14:00' });
    const backup = makeStep({ id: 'b1', status: 'backup', startTime: '10:00' });
    const swapped = swapBackupWithMust([must, backup], 'b1', 'm1');
    expect(swapped[0].id).toBe('b1');
    expect(swapped[0].status).toBe('must');
    expect(swapped[0].startTime).toBe('14:00');
    expect(swapped[1].id).toBe('m1');
    expect(swapped[1].status).toBe('backup');
  });
});

describe('StepNote Net Balance 最小轉帳分帳演算法', () => {
  it('支援外幣與主幣別混算、部分旅伴分攤與最少轉帳次數配對', () => {
    const trip: Trip = {
      id: 't1',
      title: '測試東京行',
      startDate: '2026-05-01',
      daysCount: 1,
      members: ['我', '小陳', '阿華'],
      currency: 'JPY',
      baseCurrency: 'TWD',
      exchangeRate: 0.2,
      settledTransfers: ['阿華->我:400'],
      standaloneExpenses: [
        {
          id: 'e1',
          title: '網卡',
          actualAmount: 900, // TWD, 每人 300
          currency: 'TWD',
          paidBy: '我',
          splitAmong: ['我', '小陳', '阿華'],
          createdAt: '2026-05-01',
        },
      ],
      days: [
        {
          dayNumber: 1,
          subtitle: '',
          note: { hotelName: '', checkInOut: '', hotelMapUrl: '', reminders: [] },
          steps: [
            makeStep({
              id: 's1',
              expense: {
                estimatedAmount: 5000, // 僅預估，不影響實付結算
                actualAmount: 3000, // JPY * 0.2 = 600 TWD，僅我與阿華 2 人分攤（每人 300）
                currency: 'JPY',
                paidBy: '小陳',
                splitAmong: ['我', '阿華'],
              },
            }),
          ],
        },
      ],
    };

    // 總花費 TWD = 900 + 600 = 1500; 當地幣別 JPY = 3000
    // 我: 實付 900, 應付 300 + 300 = 600 -> 淨額 +300
    // 小陳: 實付 600, 應付 300 + 0 = 300 -> 淨額 +300
    // 阿華: 實付 0, 應付 300 + 300 = 600 -> 淨額 -600
    // 結算: 阿華 -> 我 300, 阿華 -> 小陳 300 (且原本 settledTransfers '阿華->我:400' 金額變動自動不勾選)
    const summary = calculateTripSettlement(trip);
    expect(summary.totalBaseAmount).toBe(1500);
    expect(summary.totalLocalCurrencyAmount).toBe(3000);
    expect(summary.transfers).toHaveLength(2);
    expect(summary.transfers.every((t) => t.from === '阿華' && t.amount === 300)).toBe(true);
    expect(summary.transfers.every((t) => t.settled === false)).toBe(true);
  });
});

import { buildDailyGoogleMapsDirUrl, parseGoogleMapsUrlInput } from './maps';

describe('StepNote Google Maps 連結解析與多點路線', () => {
  it('能解析標準 /place/ 網址與 ?q= 網址並還原編碼店名', () => {
    const placeUrl =
      'https://www.google.com/maps/place/%E6%B7%BA%E8%8D%89%E5%AF%BA+Senso-ji/@35.7147651,139.7966553,17z';
    const parsedPlace = parseGoogleMapsUrlInput(placeUrl);
    expect(parsedPlace.kind).toBe('parsed');
    if (parsedPlace.kind === 'parsed') {
      expect(parsedPlace.title).toBe('淺草寺 Senso-ji');
      expect(parsedPlace.mapUrl).toBe(placeUrl);
    }

    const queryUrl = 'https://www.google.com/maps/search/?api=1&query=%E8%97%8D%E7%93%B6%E5%92%96%E5%95%A1';
    const parsedQuery = parseGoogleMapsUrlInput(queryUrl);
    expect(parsedQuery.kind).toBe('parsed');
    if (parsedQuery.kind === 'parsed') {
      expect(parsedQuery.title).toBe('藍瓶咖啡');
    }
  });

  it('能辨識 maps.app.goo.gl 與 goo.gl/maps 短網址並回傳 short 狀態', () => {
    const shortUrl = 'https://maps.app.goo.gl/AbCdEf12345';
    const parsed = parseGoogleMapsUrlInput(shortUrl);
    expect(parsed).toEqual({
      kind: 'short',
      mapUrl: shortUrl,
    });
  });

  it('當日必去少於 2 站時攔截，達 2 站以上依時間排序輸出 /maps/dir/ 多點路線（忽略備案）', () => {
    const single = [makeStep({ id: '1', status: 'must', title: '淺草寺' })];
    expect(buildDailyGoogleMapsDirUrl(single).ok).toBe(false);

    const multi = [
      makeStep({ id: '2', status: 'must', startTime: '13:00', title: '晴空塔' }),
      makeStep({ id: 'b', status: 'backup', startTime: '10:00', title: '合羽橋備案' }),
      makeStep({ id: '1', status: 'must', startTime: '09:30', title: '淺草寺' }),
    ];
    const res = buildDailyGoogleMapsDirUrl(multi);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.count).toBe(2);
      expect(res.url).toBe(
        `https://www.google.com/maps/dir/${encodeURIComponent('淺草寺')}/${encodeURIComponent('晴空塔')}`
      );
    }
  });
});
