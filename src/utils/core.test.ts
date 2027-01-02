import { describe, expect, it } from 'vitest';
import type { Step, Trip } from '../types/stepnote';
import { matchDestinationFromText, parseJmaWeeklyForecast } from './japanWeather';
import { calculateTripSettlement } from './settlement';
import {
  applyHotelToDays,
  getBufferConflict,
  getDefaultNextStartTime,
  moveMustStepWithCascade,
  moveStepToAnotherDay,
  sortStepsChronologically,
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

describe('StepNote 時間軸排序、互換順序與備案交換邏輯', () => {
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

  it('新增一站預設帶入最晚結束一站的結束時間 + 30 分鐘', () => {
    const steps = [
      makeStep({ id: 'late', startTime: '14:00', durationMin: 90 }), // 15:30 結束
      makeStep({ id: 'early', startTime: '09:00', durationMin: 60 }),
    ];
    expect(getDefaultNextStartTime(steps)).toBe('16:00');
  });

  it('新增或編輯必去行程時自動依開始時間先後排序，備案維持在後段', () => {
    const afternoon = makeStep({ id: 's_pm', title: '晴空塔', startTime: '14:00' });
    const backup = makeStep({ id: 'b1', status: 'backup', title: '雨天備案', startTime: '08:00' });
    const morning = makeStep({ id: 's_am', title: '淺草寺', startTime: '09:30' });
    const noon = makeStep({ id: 's_noon', title: '今半壽喜燒', startTime: '11:45' });

    const sorted = sortStepsChronologically([afternoon, backup, morning, noon]);
    expect(sorted.map((s) => s.id)).toEqual(['s_am', 's_noon', 's_pm', 'b1']);
  });

  it('上下調整行程順序時穩定互換原排定時段（時間不亂跳且反向移動可完全還原）', () => {
    const s1 = makeStep({
      id: 's1',
      title: '淺草寺',
      startTime: '09:00',
      durationMin: 60,
      travelMode: '地鐵',
      travelAfterMin: 20,
      bufferAfterMin: 10,
    });
    const s2 = makeStep({
      id: 's2',
      title: '晴空塔',
      startTime: '13:30',
      durationMin: 120,
      travelAfterMin: 0,
      bufferAfterMin: 0,
    });

    const movedUp = moveMustStepWithCascade([s1, s2], 's2', 'up');
    expect(movedUp[0].id).toBe('s2');
    expect(movedUp[0].startTime).toBe('09:00');
    expect(movedUp[0].travelAfterMin).toBe(20);
    expect(movedUp[1].id).toBe('s1');
    expect(movedUp[1].startTime).toBe('13:30');
    expect(movedUp[1].travelAfterMin).toBe(0);

    // 再次下移應 100% 還原原本時間與步間緩衝，不產生任何時間漂移
    const movedBack = moveMustStepWithCascade(movedUp, 's2', 'down');
    expect(movedBack).toEqual([s1, s2]);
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

  it('將已排定行程轉移至其他天時保留完整資料、重設舊步間緩衝並依時間自動排入目標天數', () => {
    const s1 = makeStep({
      id: 's1',
      title: '淺草寺',
      startTime: '11:30',
      memo: '雷門拍照',
      travelMode: '地鐵',
      travelAfterMin: 20,
      bufferAfterMin: 10,
      expense: { actualAmount: 1500, currency: 'JPY', paidBy: '我', splitAmong: ['我', '小陳'] },
    });
    const day2Morning = makeStep({ id: 'd2_am', title: '築地市場', startTime: '08:30' });
    const day2Afternoon = makeStep({ id: 'd2_pm', title: '銀座散步', startTime: '14:00' });
    const day2Backup = makeStep({ id: 'd2_bk', status: 'backup', title: '美術館備案', startTime: '09:00' });

    const days = [
      {
        dayNumber: 1,
        subtitle: 'Day 1',
        note: { hotelName: '', checkInOut: '', hotelMapUrl: '', reminders: [] },
        steps: [s1],
      },
      {
        dayNumber: 2,
        subtitle: 'Day 2',
        note: { hotelName: '', checkInOut: '', hotelMapUrl: '', reminders: [] },
        steps: [day2Morning, day2Afternoon, day2Backup],
      },
    ];

    const updated = moveStepToAnotherDay(days, 1, 2, s1);
    expect(updated[0].steps).toHaveLength(0);
    expect(updated[1].steps.map((s) => s.id)).toEqual(['d2_am', 's1', 'd2_pm', 'd2_bk']);
    const moved = updated[1].steps.find((s) => s.id === 's1')!;
    expect(moved.memo).toBe('雷門拍照');
    expect(moved.expense?.actualAmount).toBe(1500);
    expect(moved.travelAfterMin).toBe(0);
    expect(moved.bufferAfterMin).toBe(0);
    expect(moved.travelMode).toBeUndefined();
  });

  it('將住宿地點批次套用至其他天時完整保留各天原有的提醒清單與行程，未勾選天數不受影響', () => {
    const days = [
      {
        dayNumber: 1,
        subtitle: 'Day 1',
        note: {
          hotelName: '淺草東武飯店',
          checkInOut: '15:00 入住 / 11:00 退房',
          hotelMapUrl: 'https://maps.google.com/?q=Asakusa+Tobu',
          reminders: [{ id: 'r1', text: 'Visit Japan Web', done: false }],
        },
        steps: [makeStep({ id: 's1' })],
      },
      {
        dayNumber: 2,
        subtitle: 'Day 2',
        note: {
          hotelName: '',
          checkInOut: '',
          hotelMapUrl: '',
          reminders: [{ id: 'r2', text: '預約壽喜燒', done: true }],
        },
        steps: [],
      },
      {
        dayNumber: 3,
        subtitle: 'Day 3',
        note: {
          hotelName: '舊銀座飯店',
          checkInOut: '14:00 入住',
          hotelMapUrl: '',
          reminders: [],
        },
        steps: [],
      },
      {
        dayNumber: 4,
        subtitle: 'Day 4 回程',
        note: {
          hotelName: '',
          checkInOut: '',
          hotelMapUrl: '',
          reminders: [{ id: 'r4', text: '提早到機場退稅', done: false }],
        },
        steps: [],
      },
    ];

    const updated = applyHotelToDays(days, [2, 3], {
      hotelName: '  淺草東武飯店  ',
      checkInOut: '15:00 入住 / 11:00 退房',
      hotelMapUrl: 'https://maps.google.com/?q=Asakusa+Tobu',
    });

    // Day 2 與 Day 3 已套用住宿，且 Day 2 原有提醒保留
    expect(updated[1].note.hotelName).toBe('淺草東武飯店');
    expect(updated[1].note.checkInOut).toBe('15:00 入住 / 11:00 退房');
    expect(updated[1].note.hotelMapUrl).toBe('https://maps.google.com/?q=Asakusa+Tobu');
    expect(updated[1].note.reminders).toEqual([{ id: 'r2', text: '預約壽喜燒', done: true }]);

    expect(updated[2].note.hotelName).toBe('淺草東武飯店');

    // Day 4 未勾選（回程日），維持空白不受影響
    expect(updated[3].note.hotelName).toBe('');
    expect(updated[3].note.reminders).toHaveLength(1);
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

import {
  buildDailyGoogleMapsDirUrl,
  canRemoteResolveGoogleMapsUrl,
  parseGoogleMapsUrlInput,
} from './maps';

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

    const coordLabelUrl = 'https://maps.google.com/?q=35.6585805,139.7454329+(%E6%9D%B1%E4%BA%AC%E9%90%B5%E5%A1%94)';
    const parsedCoordLabel = parseGoogleMapsUrlInput(coordLabelUrl);
    expect(parsedCoordLabel).toEqual({
      kind: 'parsed',
      title: '東京鐵塔',
      mapUrl: coordLabelUrl,
    });
  });

  it('能辨識 maps.app.goo.gl 短網址、App 多行分享文字與允許遠端展開的白名單網域', () => {
    const shortUrl = 'https://maps.app.goo.gl/AbCdEf12345';
    const parsed = parseGoogleMapsUrlInput(shortUrl);
    expect(parsed).toEqual({
      kind: 'short',
      mapUrl: shortUrl,
    });

    const appShareText = '淺草寺 · 〒111-0032 東京都台東区浅草2-3-1\n★★★★☆ · 佛寺\nhttps://maps.app.goo.gl/AbCdEf12345';
    expect(parseGoogleMapsUrlInput(appShareText)).toEqual({
      kind: 'parsed',
      title: '淺草寺',
      mapUrl: shortUrl,
    });

    expect(canRemoteResolveGoogleMapsUrl(shortUrl)).toBe(true);
    expect(canRemoteResolveGoogleMapsUrl('https://www.google.com/maps?cid=12345')).toBe(true);
    expect(canRemoteResolveGoogleMapsUrl('https://evil.example.com/maps')).toBe(false);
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

describe('日本自訂目的地搜尋與 JMA 一週 7 日天氣預報解析', () => {
  it('能以熱門景點關鍵字（富士山、由布院、迪士尼、合掌村）自動對應正確預報區', () => {
    expect(matchDestinationFromText('2026 河口湖看富士山')?.jmaCode).toBe('190000');
    expect(matchDestinationFromText('九州由布院溫泉散步')?.jmaCode).toBe('440000');
    expect(matchDestinationFromText('舞濱迪士尼海洋')?.jmaCode).toBe('120000');
    expect(matchDestinationFromText('白川鄉合掌村點燈')?.jmaCode).toBe('210000');
  });

  it('能將 JMA 短期 (d[0]) 與週間 (d[1]) 合併為完整連續 7 日預報', () => {
    const sampleJma = [
      {
        timeSeries: [
          {
            timeDefines: [
              '2026-12-26T11:00:00+09:00',
              '2026-12-27T00:00:00+09:00',
              '2026-12-28T00:00:00+09:00',
            ],
            areas: [
              {
                weathers: ['くもり', '晴れ', '晴れ'],
                weatherCodes: ['200', '100', '100'],
              },
            ],
          },
          {
            timeDefines: [
              '2026-12-26T12:00:00+09:00',
              '2026-12-27T06:00:00+09:00',
              '2026-12-27T12:00:00+09:00',
            ],
            areas: [{ pops: ['20', '10', '0'] }],
          },
          {
            timeDefines: [
              '2026-12-26T09:00:00+09:00',
              '2026-12-27T00:00:00+09:00',
              '2026-12-27T09:00:00+09:00',
            ],
            areas: [{ temps: ['8', '1', '9'] }],
          },
        ],
      },
      {
        timeSeries: [
          {
            timeDefines: [
              '2026-12-27T00:00:00+09:00',
              '2026-12-28T00:00:00+09:00',
              '2026-12-29T00:00:00+09:00',
              '2026-12-30T00:00:00+09:00',
              '2026-12-31T00:00:00+09:00',
              '2027-01-01T00:00:00+09:00',
              '2027-01-02T00:00:00+09:00',
            ],
            areas: [
              {
                weatherCodes: ['100', '100', '101', '202', '400', '101', '100'],
                pops: ['', '10', '20', '60', '80', '20', '10'],
              },
            ],
          },
          {
            timeDefines: [
              '2026-12-27T00:00:00+09:00',
              '2026-12-28T00:00:00+09:00',
              '2026-12-29T00:00:00+09:00',
              '2026-12-30T00:00:00+09:00',
              '2026-12-31T00:00:00+09:00',
              '2027-01-01T00:00:00+09:00',
              '2027-01-02T00:00:00+09:00',
            ],
            areas: [
              {
                tempsMin: ['', '0', '2', '4', '-1', '1', '2'],
                tempsMax: ['', '10', '12', '9', '3', '8', '11'],
              },
            ],
          },
        ],
      },
    ];

    const days = parseJmaWeeklyForecast(sampleJma);
    expect(days).toHaveLength(7);
    expect(days[0].shortDate).toBe('12/26');
    expect(days[0].condition).toBe('多雲');
    expect(days[0].pop).toBe(20);
    expect(days[1].shortDate).toBe('12/27');
    expect(days[1].tempMin).toBe(1);
    expect(days[1].tempMax).toBe(9);
    expect(days[5].condition).toBe('降雪');
  });
});

import {
  COUNTRY_IDS,
  formatCountryRateDisplay,
  getCountryReminderTexts,
  getTripCountry,
  inferCountryFromCurrency,
} from '../data/countries';
import { parseOpenMeteoDaily, wmoCodeToWeatherInfo } from './globalWeather';

describe('多國目的地設定、匯率格式與 Open-Meteo 一週天氣解析', () => {
  it('能由幣別正確推斷國家，且手動指定 trip.country 優先於幣別推斷', () => {
    expect(inferCountryFromCurrency('JPY')).toBe('jp');
    expect(inferCountryFromCurrency('KRW')).toBe('kr');
    expect(inferCountryFromCurrency('THB')).toBe('th');
    expect(inferCountryFromCurrency('VND')).toBe('vn');
    expect(inferCountryFromCurrency('USD')).toBe('us');
    expect(inferCountryFromCurrency('CNY')).toBe('cn');
    expect(inferCountryFromCurrency('EUR')).toBeUndefined();

    expect(getTripCountry({ currency: 'USD', country: 'vn' })).toBe('vn');
    expect(getTripCountry({ currency: 'THB' })).toBe('th');
  });

  it('韓元與越南盾以 1,000 單位顯示匯率，其餘國家以 1 單位顯示', () => {
    expect(formatCountryRateDisplay('kr', 0.0235)).toBe('1,000 KRW ≈ 23.50 TWD');
    expect(formatCountryRateDisplay('vn', 0.00125)).toBe('1,000 VND ≈ 1.25 TWD');
    expect(formatCountryRateDisplay('jp', 0.212)).toBe('1 JPY ≈ 0.212 TWD');
    expect(formatCountryRateDisplay('us', 32.15)).toBe('1 USD ≈ 32.15 TWD');
  });

  it('六個支援國家皆具備出發前提醒文字清單', () => {
    for (const cid of COUNTRY_IDS) {
      expect(getCountryReminderTexts(cid).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('能正確轉換 WMO 天氣代碼與解析 Open-Meteo 7 日天氣預報', () => {
    expect(wmoCodeToWeatherInfo(0)).toEqual({ condition: '晴朗', icon: 'sun' });
    expect(wmoCodeToWeatherInfo(63)).toEqual({ condition: '中雨', icon: 'rain' });
    expect(wmoCodeToWeatherInfo(75)).toEqual({ condition: '大雪', icon: 'snow' });
    expect(wmoCodeToWeatherInfo(95)).toEqual({ condition: '雷陣雨', icon: 'storm' });

    const sampleOpenMeteo = {
      daily: {
        time: [
          '2026-12-27',
          '2026-12-28',
          '2026-12-29',
          '2026-12-30',
          '2026-12-31',
          '2027-01-01',
          '2027-01-02',
        ],
        weather_code: [0, 2, 3, 61, 80, 71, 95],
        temperature_2m_max: [31.6, 32.2, 30.1, 28.9, 29.4, 27.2, 30.8],
        temperature_2m_min: [23.4, 24.1, 22.8, 22.0, 23.1, 21.5, 24.0],
        precipitation_probability_max: [10, 20, 35, 70, 80, 15, 90],
      },
    };

    const days = parseOpenMeteoDaily(sampleOpenMeteo);
    expect(days).toHaveLength(7);
    expect(days[0].shortDate).toBe('12/27');
    expect(days[0].weekdayLabel).toContain('今日');
    expect(days[0].condition).toBe('晴朗');
    expect(days[0].tempMin).toBe(23);
    expect(days[0].tempMax).toBe(32);
    expect(days[0].pop).toBe(10);
    expect(days[6].icon).toBe('storm');
  });
});

import {
  loadJournalsForTripLocal,
  migrateJournalsTripIdLocal,
  normalizeJournalEntry,
  saveJournalEntryLocal,
  sortJournalEntries,
} from './journalStorage';
import { extractImportedJournalsFromJson, parseImportedJson } from './storage';

describe('心情手札正規化、時間排序、離線儲存遷移與 JSON 備份還原', () => {
  const sampleTinyJpeg =
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

  it('能正規化心情手札欄位、過濾無效照片並依 Day 與時間先後排序', () => {
    const e2 = normalizeJournalEntry(
      {
        id: 'j2',
        dayNumber: 2,
        time: '09:15',
        locationTitle: '清澄庭園',
        mood: 'chill',
        content: '早晨微風很舒服',
        photos: [sampleTinyJpeg, 'javascript:alert(1)'],
      },
      'trip_1'
    );
    const e1Late = normalizeJournalEntry(
      {
        id: 'j1_pm',
        dayNumber: 1,
        time: '18:30',
        locationTitle: '淺草今半',
        mood: 'yummy',
        content: '壽喜燒入口即化',
        photoFilter: 'mono',
      },
      'trip_1'
    );
    const e1Early = normalizeJournalEntry(
      {
        id: 'j1_am',
        dayNumber: 1,
        time: '10:00',
        locationTitle: '雷門',
        mood: 'surprise',
        content: '一早人潮不多',
      },
      'trip_1'
    );

    expect(e2.photos).toEqual([sampleTinyJpeg]);
    expect(e1Late.photoFilter).toBe('mono');

    const sorted = sortJournalEntries([e2, e1Late, e1Early]);
    expect(sorted.map((e) => e.id)).toEqual(['j1_am', 'j1_pm', 'j2']);
  });

  it('支援離線手札儲存、上傳雲端時 tripId 遷移，以及從匯出的 JSON 還原手札', async () => {
    const entry = normalizeJournalEntry(
      {
        id: 'j_local_1',
        tripId: 'local_trip_a',
        dayNumber: 1,
        time: '14:20',
        locationTitle: '隅田川河畔',
        mood: 'moved',
        author: '我',
        content: '陽光灑在河面上很美',
        photos: [sampleTinyJpeg],
      },
      'local_trip_a'
    );

    await saveJournalEntryLocal(entry);
    const loaded = await loadJournalsForTripLocal('local_trip_a');
    expect(loaded).toHaveLength(1);
    expect(loaded[0].locationTitle).toBe('隅田川河畔');

    const migrated = await migrateJournalsTripIdLocal('local_trip_a', 'ctrip_cloud_a');
    expect(migrated).toHaveLength(1);
    expect(migrated[0].tripId).toBe('ctrip_cloud_a');

    const backupJson = JSON.stringify({
      id: 'backup_trip_1',
      title: '京都散步',
      startDate: '2026-11-10',
      daysCount: 2,
      members: ['我', '小陳'],
      currency: 'JPY',
      baseCurrency: 'TWD',
      exchangeRate: 0.21,
      days: [],
      standaloneExpenses: [],
      exportedJournals: [
        {
          id: 'j_bak_1',
          dayNumber: 1,
          time: '16:00',
          locationTitle: '鴨川',
          mood: 'chill',
          author: '小陳',
          content: '坐在河邊喝咖啡',
          photos: [sampleTinyJpeg],
          photoFilter: 'color',
        },
      ],
    });

    const parsedTrips = parseImportedJson(backupJson);
    const importedJournals = extractImportedJournalsFromJson(backupJson, parsedTrips);
    expect(importedJournals).toHaveLength(1);
    expect(importedJournals[0].tripId).toBe('backup_trip_1');
    expect(importedJournals[0].locationTitle).toBe('鴨川');
    expect(importedJournals[0].photos).toEqual([sampleTinyJpeg]);
  });
});

import { getDefaultTripDayNumber, getTripTodayDayNumber } from './time';

describe('開啟手帳時依今日日期自動對應預設天數', () => {
  it('旅途進行中（含跨月／跨年）能自動定位至對應今日的 Day N', () => {
    // 2026-12-30 起共 5 天（Day 1=12/30, Day 2=12/31, Day 3=01/01, Day 4=01/02, Day 5=01/03）
    expect(getTripTodayDayNumber('2026-12-30', 5, new Date(2026, 11, 30, 8, 30))).toBe(1);
    expect(getTripTodayDayNumber('2026-12-30', 5, new Date(2027, 0, 1, 23, 50))).toBe(3);
    expect(getTripTodayDayNumber('2026-12-30', 5, new Date(2027, 0, 3, 0, 5))).toBe(5);

    expect(getDefaultTripDayNumber('2026-12-30', 5, new Date(2027, 0, 2, 14, 0))).toBe(4);
  });

  it('出發前或旅程結束後不在日期區間內時，預設回傳 Day 1', () => {
    // 出發前一天
    expect(getTripTodayDayNumber('2027-01-10', 4, new Date(2027, 0, 9, 12, 0))).toBeNull();
    expect(getDefaultTripDayNumber('2027-01-10', 4, new Date(2027, 0, 9, 12, 0))).toBe(1);

    // 旅程結束隔天
    expect(getTripTodayDayNumber('2027-01-10', 4, new Date(2027, 0, 14, 9, 0))).toBeNull();
    expect(getDefaultTripDayNumber('2027-01-10', 4, new Date(2027, 0, 14, 9, 0))).toBe(1);
  });
});
