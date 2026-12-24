import {
  ArrowLeft,
  Download,
  MoreHorizontal,
  Printer,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BookshelfView } from './components/BookshelfView';
import { ChecklistView } from './components/ChecklistView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CreateTripModal } from './components/CreateTripModal';
import { ItineraryView } from './components/ItineraryView';
import { LandingView } from './components/LandingView';
import { LedgerView } from './components/LedgerView';
import { PrintHandbook } from './components/PrintHandbook';
import { TripSettingsModal } from './components/TripSettingsModal';
import { WelcomeView } from './components/WelcomeView';
import type { Day, PackingItem, StandaloneExpense, Trip } from './types/stepnote';
import { useInlineInputStabilizer } from './utils/mobileViewport';
import {
  clearSingleTripContent,
  duplicateTripObject,
  exportTripAsJsonFile,
  hasSeenWelcome,
  loadTripsFromStorage,
  markWelcomeSeen,
  parseImportedJson,
  saveTripsToStorage,
} from './utils/storage';
import { generateId } from './utils/time';

type ScreenStage = 'landing' | 'welcome' | 'app';
type TripTab = 'itinerary' | 'ledger' | 'checklist';

export function App() {
  useInlineInputStabilizer();
  const [trips, setTrips] = useState<Trip[]>(() => loadTripsFromStorage());
  const [screen, setScreen] = useState<ScreenStage>('landing');
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TripTab>('itinerary');
  const [selectedDayMap, setSelectedDayMap] = useState<Record<string, number>>({});

  // 彈窗與選單狀態
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  const [deleteTripTarget, setDeleteTripTarget] = useState<Trip | null>(null);
  const [clearTripConfirmOpen, setClearTripConfirmOpen] = useState(false);

  // 匯入衝突佇列（當匯入同 tripId 時詢問覆蓋或另存副本）
  const [importConflicts, setImportConflicts] = useState<Trip[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 每次 trips 更新時自動同步寫入 localStorage
  useEffect(() => {
    saveTripsToStorage(trips);
  }, [trips]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const closeMenu = () => setHeaderMenuOpen(false);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [headerMenuOpen]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const activeTrip = trips.find((t) => t.id === activeTripId) || null;

  const showToast = (msg: string) => setToastMsg(msg);

  // 從品牌首頁點擊「翻開我的手帳 / 進入書架」：首次造訪先進入歡迎扉頁，已看過則直達書架
  const handleEnterFromLanding = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (!hasSeenWelcome()) {
      setScreen('welcome');
    } else {
      setActiveTripId(null);
      setScreen('app');
    }
  };

  const handleOpenWelcome = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setScreen('welcome');
  };

  const handleOpenRecentTripFromLanding = (tripId: string) => {
    markWelcomeSeen();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setActiveTripId(tripId);
    setActiveTab('itinerary');
    setScreen('app');
  };

  const handleFinishWelcomeToBookshelf = () => {
    markWelcomeSeen();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setActiveTripId(null);
    setScreen('app');
  };

  const handleFinishWelcomeAndCreate = () => {
    markWelcomeSeen();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setActiveTripId(null);
    setScreen('app');
    setCreateModalOpen(true);
  };

  const updateSingleTrip = (tripId: string, updater: (trip: Trip) => Trip) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...updater(t),
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  // 建立新旅程
  const handleCreatedTrip = (newTrip: Trip) => {
    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newTrip.id);
    setActiveTab('itinerary');
    setSelectedDayMap((m) => ({ ...m, [newTrip.id]: 1 }));
    showToast(`已建立《${newTrip.title}》`);
  };

  // 複製旅程
  const handleDuplicateTrip = (tripId: string) => {
    const source = trips.find((t) => t.id === tripId);
    if (!source) return;
    const cloned = duplicateTripObject(source);
    setTrips((prev) => [cloned, ...prev]);
    showToast(`已複製《${cloned.title}》`);
  };

  // 刪除旅程
  const handleConfirmDeleteTrip = () => {
    if (!deleteTripTarget) return;
    const targetTitle = deleteTripTarget.title;
    setTrips((prev) => prev.filter((t) => t.id !== deleteTripTarget.id));
    if (activeTripId === deleteTripTarget.id) {
      setActiveTripId(null);
    }
    setDeleteTripTarget(null);
    showToast(`已刪除《${targetTitle}》`);
  };

  // JSON 匯入與同 ID 防呆處理
  const handleImportJsonText = (jsonText: string) => {
    try {
      const importedList = parseImportedJson(jsonText);
      const existingIds = new Set(trips.map((t) => t.id));
      const directAdds: Trip[] = [];
      const conflicts: Trip[] = [];

      for (const item of importedList) {
        if (existingIds.has(item.id)) {
          conflicts.push(item);
        } else {
          directAdds.push(item);
          existingIds.add(item.id);
        }
      }

      if (directAdds.length > 0) {
        setTrips((prev) => [...directAdds, ...prev]);
        showToast(`已匯入 ${directAdds.length} 本手帳`);
      }

      if (conflicts.length > 0) {
        setImportConflicts(conflicts);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '匯入 JSON 失敗');
    }
  };

  const currentConflict = importConflicts[0] || null;

  const resolveConflictOverwrite = () => {
    if (!currentConflict) return;
    setTrips((prev) =>
      prev.map((t) => (t.id === currentConflict.id ? currentConflict : t))
    );
    setImportConflicts((q) => q.slice(1));
    showToast(`已覆蓋更新《${currentConflict.title}》`);
  };

  const resolveConflictSaveAsCopy = () => {
    if (!currentConflict) return;
    const copyTrip: Trip = {
      ...currentConflict,
      id: generateId('trip'),
      title: `${currentConflict.title}（匯入副本）`,
      updatedAt: new Date().toISOString(),
    };
    setTrips((prev) => [copyTrip, ...prev]);
    setImportConflicts((q) => q.slice(1));
    showToast(`已另存新副本《${copyTrip.title}》`);
  };

  // 更新某一日內容
  const handleUpdateDay = (dayNumber: number, updater: (day: Day) => Day) => {
    if (!activeTrip) return;
    updateSingleTrip(activeTrip.id, (t) => ({
      ...t,
      days: t.days.map((d) => (d.dayNumber === dayNumber ? updater(d) : d)),
    }));
  };

  // 清單分頁：雙向同步打勾某日便條提醒
  const handleToggleDayReminder = (dayNumber: number, reminderId: string) => {
    handleUpdateDay(dayNumber, (d) => ({
      ...d,
      note: {
        ...d.note,
        reminders: d.note.reminders.map((r) =>
          r.id === reminderId ? { ...r, done: !r.done } : r
        ),
      },
    }));
  };

  // 清單分頁：更新行前打包清單
  const handleUpdatePackingList = (nextList: PackingItem[]) => {
    if (!activeTrip) return;
    updateSingleTrip(activeTrip.id, (t) => ({
      ...t,
      packingList: nextList,
    }));
  };

  // 帳頁：切換已結清勾選
  const handleToggleTransferSettled = (transferKey: string) => {
    if (!activeTrip) return;
    updateSingleTrip(activeTrip.id, (t) => {
      const current = new Set(t.settledTransfers || []);
      if (current.has(transferKey)) {
        current.delete(transferKey);
      } else {
        current.add(transferKey);
      }
      return {
        ...t,
        settledTransfers: Array.from(current),
      };
    });
  };

  // 帳頁：新增或修改獨立花費
  const handleSaveStandaloneExpense = (expense: StandaloneExpense) => {
    if (!activeTrip) return;
    updateSingleTrip(activeTrip.id, (t) => {
      const exists = t.standaloneExpenses.some((e) => e.id === expense.id);
      return {
        ...t,
        standaloneExpenses: exists
          ? t.standaloneExpenses.map((e) => (e.id === expense.id ? expense : e))
          : [expense, ...t.standaloneExpenses],
      };
    });
  };

  const handleDeleteStandaloneExpense = (expenseId: string) => {
    if (!activeTrip) return;
    updateSingleTrip(activeTrip.id, (t) => ({
      ...t,
      standaloneExpenses: t.standaloneExpenses.filter((e) => e.id !== expenseId),
    }));
  };

  // 帳頁：同步修改來自某站行程卡的實際花費
  const handleUpdateStepExpense = (
    stepId: string,
    dayNumber: number,
    updates: {
      actualAmount?: number;
      currency: string;
      paidBy: string;
      splitAmong: string[];
    } | null
  ) => {
    if (!activeTrip) return;
    handleUpdateDay(dayNumber, (d) => ({
      ...d,
      steps: d.steps.map((s) => {
        if (s.id !== stepId) return s;
        if (!updates) {
          if (s.expense?.estimatedAmount && s.expense.estimatedAmount > 0) {
            return {
              ...s,
              expense: {
                ...s.expense,
                actualAmount: undefined,
              },
            };
          }
          return { ...s, expense: undefined };
        }
        return {
          ...s,
          expense: {
            estimatedAmount: s.expense?.estimatedAmount,
            actualAmount: updates.actualAmount,
            currency: updates.currency,
            paidBy: updates.paidBy,
            splitAmong: updates.splitAmong,
          },
        };
      }),
    }));
  };

  const selectedDayNumber = activeTrip
    ? Math.min(activeTrip.daysCount, selectedDayMap[activeTrip.id] || 1)
    : 1;

  // 1. 響應式寬版日系品牌形象首頁
  if (screen === 'landing') {
    return (
      <LandingView
        trips={trips}
        onStartApp={handleEnterFromLanding}
        onOpenWelcome={handleOpenWelcome}
        onOpenRecentTrip={handleOpenRecentTripFromLanding}
      />
    );
  }

  // 1b. 黑白手帳版 PDF 預覽與列印模式（支援預覽確認與一鍵呼叫 window.print()，列印時自動隱藏頂部工具列）
  if (activeTrip && printPreviewOpen) {
    return (
      <div className="min-h-dvh w-full bg-[#F0EFEA] print:bg-white">
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E2E2DF] print:hidden">
          <div className="max-w-[760px] mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              id="btn-close-print-preview"
              onClick={() => setPrintPreviewOpen(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              返回手帳
            </button>

            <span className="font-serif-jp text-[13px] sm:text-[14px] font-semibold text-[#1A1A1A] truncate">
              黑白手帳版 PDF 預覽
            </span>

            <button
              type="button"
              id="btn-trigger-print"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1A1A1A] text-white text-[12px] font-medium hover:bg-[#333333] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" strokeWidth={1.6} />
              列印 ／ 另存 PDF
            </button>
          </div>
        </header>

        <main className="px-3 sm:px-6 pb-12 print:p-0">
          <PrintHandbook trip={activeTrip} previewMode={true} />
        </main>
      </div>
    );
  }

  // 2. 隨身手帳比例（最大寬度 480px）：歡迎導覽扉頁 & 手帳書架 / 步履 / 帳頁 / 清單
  return (
    <>
      {/* 專屬列印版面：即使未開預覽直接按 Ctrl+P / Cmd+P 也能直接印出整本黑白手帳 */}
      {activeTrip && <PrintHandbook trip={activeTrip} />}

      <div className="min-h-dvh w-full flex justify-center print:hidden">
        <div className="w-full max-w-[480px] min-h-dvh bg-[#FAF9F6] sm:border-x sm:border-[#E2E2DF] flex flex-col relative">
          {screen === 'welcome' ? (
            <WelcomeView
              onBackToHome={() => setScreen('landing')}
              onFinishToBookshelf={handleFinishWelcomeToBookshelf}
              onFinishAndCreateTrip={handleFinishWelcomeAndCreate}
            />
          ) : !activeTrip ? (
            <BookshelfView
              trips={trips}
              onSelectTrip={(tripId) => {
                setActiveTripId(tripId);
                setActiveTab('itinerary');
              }}
              onOpenCreateModal={() => setCreateModalOpen(true)}
              onDuplicateTrip={handleDuplicateTrip}
              onRequestDeleteTrip={(trip) => setDeleteTripTarget(trip)}
              onImportFileContent={handleImportJsonText}
              onGoHome={() => setScreen('landing')}
              onOpenWelcome={handleOpenWelcome}
            />
          ) : (
            <>
              {/* 手帳主頁共用頂部導覽列：[ 步履 | 帳頁 | 清單 ] ＋ ··· 更多選單 */}
              <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E2E2DF] px-3 py-2.5 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    id="btn-back-bookshelf"
                    onClick={() => setActiveTripId(null)}
                    className="shrink-0 inline-flex items-center gap-0.5 px-2 py-1 border border-[#E2E2DF] bg-white hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
                    書架
                  </button>
                  <img
                    src="/logo-mark.png"
                    alt="步旅"
                    className="w-5 h-5 object-contain shrink-0 hidden min-[370px]:block"
                  />
                  <h1 className="font-serif-jp text-[14px] sm:text-[15px] font-semibold text-[#1A1A1A] truncate">
                    {activeTrip.title}
                  </h1>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex border border-[#1A1A1A] bg-white">
                    <button
                      type="button"
                      id="tab-mode-itinerary"
                      onClick={() => setActiveTab('itinerary')}
                      className={`px-2 py-1 text-[12px] border-r border-[#1A1A1A] transition-colors cursor-pointer ${
                        activeTab === 'itinerary'
                          ? 'bg-[#1A1A1A] text-white font-medium'
                          : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      步履
                    </button>
                    <button
                      type="button"
                      id="tab-mode-ledger"
                      onClick={() => setActiveTab('ledger')}
                      className={`px-2 py-1 text-[12px] border-r border-[#1A1A1A] transition-colors cursor-pointer ${
                        activeTab === 'ledger'
                          ? 'bg-[#1A1A1A] text-white font-medium'
                          : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      帳頁
                    </button>
                    <button
                      type="button"
                      id="tab-mode-checklist"
                      onClick={() => setActiveTab('checklist')}
                      className={`px-2 py-1 text-[12px] transition-colors cursor-pointer ${
                        activeTab === 'checklist'
                          ? 'bg-[#1A1A1A] text-white font-medium'
                          : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      清單
                    </button>
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      id="btn-trip-more-menu"
                      aria-label="更多手帳功能"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHeaderMenuOpen((o) => !o);
                      }}
                      className="p-1.5 border border-[#E2E2DF] bg-white hover:border-[#1A1A1A] text-[#1A1A1A] cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" strokeWidth={1.6} />
                    </button>

                    {headerMenuOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-9 z-40 w-44 bg-white border border-[#1A1A1A] py-1 animate-fade-in"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            setSettingsModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
                          旅程設定
                        </button>

                        <button
                          type="button"
                          id="btn-export-pdf"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            setPrintPreviewOpen(true);
                            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                          匯出 PDF 手冊
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            exportTripAsJsonFile(activeTrip);
                            showToast('已匯出 JSON 旅程檔');
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                          匯出 JSON
                        </button>

                        <div className="border-t border-[#E2E2DF]" />

                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            setClearTripConfirmOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                          清空重來
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </header>

              {activeTab === 'itinerary' && (
                <ItineraryView
                  trip={activeTrip}
                  selectedDayNumber={selectedDayNumber}
                  onSelectDay={(dayNum) =>
                    setSelectedDayMap((m) => ({ ...m, [activeTrip.id]: dayNum }))
                  }
                  onUpdateDay={handleUpdateDay}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerView
                  trip={activeTrip}
                  onToggleTransferSettled={handleToggleTransferSettled}
                  onSaveStandaloneExpense={handleSaveStandaloneExpense}
                  onDeleteStandaloneExpense={handleDeleteStandaloneExpense}
                  onUpdateStepExpense={handleUpdateStepExpense}
                />
              )}

              {activeTab === 'checklist' && (
                <ChecklistView
                  trip={activeTrip}
                  onToggleDayReminder={handleToggleDayReminder}
                  onJumpToDay={(dayNum) => {
                    setSelectedDayMap((m) => ({ ...m, [activeTrip.id]: dayNum }));
                    setActiveTab('itinerary');
                  }}
                  onUpdatePackingList={handleUpdatePackingList}
                />
              )}

              <TripSettingsModal
                open={settingsModalOpen}
                trip={activeTrip}
                onClose={() => setSettingsModalOpen(false)}
                onSave={(updated) => {
                  setTrips((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  );
                  showToast('已儲存旅程設定');
                }}
              />
            </>
          )}

          {/* 新建手帳 3 步驟引導彈窗 */}
          <CreateTripModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            onCreated={handleCreatedTrip}
          />

          {/* 刪除旅程二次確認 */}
          <ConfirmDialog
            open={Boolean(deleteTripTarget)}
            title="確認刪除這本手帳？"
            description={
              deleteTripTarget
                ? `即將永久刪除《${deleteTripTarget.title}》的所有行程與分帳紀錄。建議刪除前可先匯出 JSON 備份。`
                : ''
            }
            confirmLabel="確認刪除"
            cancelLabel="保留手帳"
            onConfirm={handleConfirmDeleteTrip}
            onCancel={() => setDeleteTripTarget(null)}
          />

          {/* 單本手帳「清空重來」二次確認 */}
          <ConfirmDialog
            open={clearTripConfirmOpen && Boolean(activeTrip)}
            title="確認清空重來？"
            description={
              activeTrip
                ? `將清空《${activeTrip.title}》內的所有每日行程、住宿便條與花費紀錄，並重置打包清單，但保留旅程日期、旅伴與匯率設定。此操作無法復原。`
                : ''
            }
            confirmLabel="確認清空內容"
            cancelLabel="取消"
            onConfirm={() => {
              if (activeTrip) {
                updateSingleTrip(activeTrip.id, (t) => clearSingleTripContent(t));
                setClearTripConfirmOpen(false);
                showToast('已清空本冊內容');
              }
            }}
            onCancel={() => setClearTripConfirmOpen(false)}
          />

          {/* JSON 匯入同 tripId 衝突詢問彈窗 */}
          <ConfirmDialog
            open={Boolean(currentConflict)}
            title="偵測到相同 ID 的現有手帳"
            description={
              currentConflict
                ? `書架上已存在相同識別碼的手帳《${currentConflict.title}》。請選擇要直接覆蓋現有紀錄，或另存為一本新副本：`
                : ''
            }
            confirmLabel="覆蓋現有手帳"
            secondaryActionLabel="另存為新副本"
            cancelLabel="取消匯入此筆"
            onConfirm={resolveConflictOverwrite}
            onSecondaryAction={resolveConflictSaveAsCopy}
            onCancel={() => setImportConflicts((q) => q.slice(1))}
          />

          {/* 極簡黑白輕量通知 Toast */}
          {toastMsg && (
            <div
              role="status"
              id="global-toast"
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[#1A1A1A] text-white text-[12px] tracking-wide border border-white/20 animate-fade-in pointer-events-none"
            >
              {toastMsg}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default App;
