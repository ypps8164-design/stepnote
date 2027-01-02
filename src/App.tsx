import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Cloud,
  Download,
  MoreHorizontal,
  Printer,
  RotateCcw,
  Settings,
  Share2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BookshelfView } from './components/BookshelfView';
import { ChecklistView } from './components/ChecklistView';
import { CloudSyncModal } from './components/CloudSyncModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CreateTripModal } from './components/CreateTripModal';
import { ItineraryView } from './components/ItineraryView';
import {
  JournalFormModal,
  type JournalDraftPrefill,
} from './components/JournalFormModal';
import { JournalView } from './components/JournalView';
import { LandingView } from './components/LandingView';
import { LedgerView } from './components/LedgerView';
import { PrintHandbook } from './components/PrintHandbook';
import { TripSettingsModal } from './components/TripSettingsModal';
import { WelcomeView } from './components/WelcomeView';
import {
  auth,
  signInWithGooglePopup,
  signOutGoogle,
} from './firebase';
import type {
  Day,
  JournalEntry,
  PackingItem,
  StandaloneExpense,
  Step,
  Trip,
} from './types/stepnote';
import {
  createCloudTripDocument,
  deleteAllCloudTripJournals,
  deleteCloudJournalEntry,
  disableTripCompanionInvite,
  enableTripCompanionInvite,
  joinTripWithInviteCode,
  reconcileLocalAndCloudTrips,
  removeOrLeaveCloudTrip,
  saveCloudJournalEntry,
  saveCloudTripContent,
  subscribeCloudTripJournals,
  subscribeUserCloudTrips,
} from './utils/cloudSync';
import {
  deleteJournalEntryLocal,
  deleteJournalsForTripLocal,
  loadJournalsForTripLocal,
  saveJournalEntriesBatchLocal,
  saveJournalEntryLocal,
  sortJournalEntries,
} from './utils/journalStorage';
import { useInlineInputStabilizer } from './utils/mobileViewport';
import {
  clearSingleTripContent,
  duplicateTripObject,
  exportTripAsJsonFile,
  extractImportedJournalsFromJson,
  hasSeenWelcome,
  loadTripsFromStorage,
  markWelcomeSeen,
  parseImportedJson,
  saveTripsToStorage,
} from './utils/storage';
import {
  applyHotelToDays,
  generateId,
  getDefaultTripDayNumber,
  getTripTodayDayNumber,
  moveStepToAnotherDay,
  type HotelInfoPayload,
} from './utils/time';

type ScreenStage = 'landing' | 'welcome' | 'app';
type TripTab = 'itinerary' | 'ledger' | 'checklist' | 'journal';

export function App() {
  useInlineInputStabilizer();
  const [trips, setTrips] = useState<Trip[]>(() => loadTripsFromStorage());
  const tripsRef = useRef<Trip[]>(trips);
  const [screen, setScreen] = useState<ScreenStage>('landing');
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const activeTripIdRef = useRef<string | null>(activeTripId);
  const [activeTab, setActiveTab] = useState<TripTab>('itinerary');
  const [selectedDayMap, setSelectedDayMap] = useState<Record<string, number>>({});

  // 雲端同步與 Google 帳號狀態
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudFocusTripId, setCloudFocusTripId] = useState<string | null>(null);
  const [authNeedsStandaloneTab, setAuthNeedsStandaloneTab] = useState(false);
  const [authErrorMsg, setAuthErrorMsg] = useState('');
  const writeTimersRef = useRef<Map<string, number>>(new Map());

  // 彈窗與選單狀態
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [includeJournalsInPdf, setIncludeJournalsInPdf] = useState(true);

  // 心情手札狀態（本機 IndexedDB ＋ 雲端子集合即時同步）
  const [activeJournals, setActiveJournals] = useState<JournalEntry[]>([]);
  const [journalFilterDay, setJournalFilterDay] = useState<number | 'all'>('all');
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [editingJournal, setEditingJournal] = useState<JournalEntry | null>(null);
  const [journalPrefill, setJournalPrefill] = useState<JournalDraftPrefill | null>(null);

  const [deleteTripTarget, setDeleteTripTarget] = useState<Trip | null>(null);
  const [clearTripConfirmOpen, setClearTripConfirmOpen] = useState(false);

  // 匯入衝突佇列（當匯入同 tripId 時詢問覆蓋或另存副本）
  const [importConflicts, setImportConflicts] = useState<Trip[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 每次 trips 更新時自動同步寫入本機 localStorage（確保出國離線仍可開啟）
  useEffect(() => {
    tripsRef.current = trips;
    saveTripsToStorage(trips);
  }, [trips]);

  useEffect(() => {
    activeTripIdRef.current = activeTripId;
  }, [activeTripId]);

  // 監聽 Firebase Auth 登入狀態，登入後自動合併本機與雲端書架並開啟即時同步
  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubSnapshot?.();
      unsubSnapshot = null;
      setCloudUser(user);

      if (!user) {
        setCloudSyncing(false);
        return;
      }

      setCloudSyncing(true);
      try {
        const prevActiveId = activeTripIdRef.current;
        const prevActiveTitle = tripsRef.current.find((t) => t.id === prevActiveId)?.title;

        const merged = await reconcileLocalAndCloudTrips(tripsRef.current, user.uid);
        if (cancelled) return;
        setTrips(merged);

        if (prevActiveId && !merged.some((t) => t.id === prevActiveId) && prevActiveTitle) {
          const remapped = merged.find((t) => t.title === prevActiveTitle);
          if (remapped) setActiveTripId(remapped.id);
        }

        unsubSnapshot = subscribeUserCloudTrips(
          user.uid,
          (remoteTrips) => {
            if (cancelled) return;
            setTrips((currentLocal) => {
              // 保留尚在上傳途中的純本機暫存項目，並以雲端最新結果合併
              const pendingLocalOnly = currentLocal.filter((t) => !t.ownerId);
              const remoteIds = new Set(remoteTrips.map((r) => r.id));
              const keptLocal = pendingLocalOnly.filter((t) => !remoteIds.has(t.id));
              return [...keptLocal, ...remoteTrips];
            });
          },
          () => {
            if (!cancelled) setCloudSyncing(false);
          }
        );
      } catch (err) {
        console.error('雲端初始同步失敗:', err);
      } finally {
        if (!cancelled) setCloudSyncing(false);
      }
    });

    const timersMap = writeTimersRef.current;
    return () => {
      cancelled = true;
      unsubSnapshot?.();
      unsubAuth();
      timersMap.forEach((timer) => window.clearTimeout(timer));
      timersMap.clear();
    };
  }, []);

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
  const activeTripOwnerId = activeTrip?.ownerId;
  const cloudUid = cloudUser?.uid;

  const showToast = (msg: string) => setToastMsg(msg);

  // 載入當前開啟手帳的心情手札（本機 IndexedDB ＋ 雲端即時訂閱）
  useEffect(() => {
    let cancelled = false;
    let unsubJournals: (() => void) | null = null;

    if (!activeTrip) {
      void Promise.resolve().then(() => {
        if (!cancelled) setActiveJournals([]);
      });
      return () => {
        cancelled = true;
      };
    }

    const targetTrip = activeTrip;
    void loadJournalsForTripLocal(targetTrip.id).then((localEntries) => {
      if (!cancelled) {
        setActiveJournals(localEntries);
      }
    });

    if (cloudUid && targetTrip.ownerId) {
      unsubJournals = subscribeCloudTripJournals(
        targetTrip,
        cloudUid,
        () => loadJournalsForTripLocal(targetTrip.id),
        (remoteEntries) => {
          if (!cancelled) {
            setActiveJournals(remoteEntries);
          }
        }
      );
    }

    return () => {
      cancelled = true;
      unsubJournals?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.id, activeTripOwnerId, cloudUid]);

  const handleOpenCreateJournal = (defaultDay?: number) => {
    if (!activeTrip) return;
    const tripDefaultDay = getDefaultTripDayNumber(activeTrip.startDate, activeTrip.daysCount);
    const fallbackDay = defaultDay ?? (selectedDayMap[activeTrip.id] || tripDefaultDay);
    setEditingJournal(null);
    setJournalPrefill({ dayNumber: fallbackDay });
    setJournalModalOpen(true);
  };

  const handleOpenEditJournal = (entry: JournalEntry) => {
    setJournalPrefill(null);
    setEditingJournal(entry);
    setJournalModalOpen(true);
  };

  const handleWriteJournalFromStep = (dayNumber: number, step: Step) => {
    setEditingJournal(null);
    setJournalPrefill({
      dayNumber,
      time: step.startTime || '12:00',
      locationTitle: step.title,
      stepId: step.id,
    });
    setJournalModalOpen(true);
  };

  const handleSaveJournalEntry = (entry: JournalEntry) => {
    if (!activeTrip) return;
    const isUpdating = activeJournals.some((j) => j.id === entry.id);
    const enriched: JournalEntry = {
      ...entry,
      tripId: activeTrip.id,
      authorUid: entry.authorUid || cloudUser?.uid,
    };

    void saveJournalEntryLocal(enriched).then((savedLocal) => {
      setActiveJournals((prev) => {
        const exists = prev.some((j) => j.id === savedLocal.id);
        const next = exists
          ? prev.map((j) => (j.id === savedLocal.id ? savedLocal : j))
          : [...prev, savedLocal];
        return sortJournalEntries(next);
      });
    });

    if (auth.currentUser && activeTrip.ownerId) {
      void saveCloudJournalEntry(activeTrip, enriched, auth.currentUser.uid).catch((err) => {
        console.error('同步心情手札至雲端失敗:', err);
      });
    }

    showToast(
      isUpdating
        ? '已更新心情手札'
        : enriched.locationTitle
          ? `已將「${enriched.locationTitle}」收進心情手札`
          : '已收錄至心情手札'
    );
  };

  const handleDeleteJournalEntry = (entryId: string) => {
    if (!activeTrip) return;
    void deleteJournalEntryLocal(entryId);
    setActiveJournals((prev) => prev.filter((j) => j.id !== entryId));

    if (auth.currentUser && activeTrip.ownerId) {
      void deleteCloudJournalEntry(activeTrip, entryId).catch((err) => {
        console.error('刪除雲端心情手札失敗:', err);
      });
    }

    showToast('已刪除該篇心情手札');
  };

  const scheduleCloudSave = (updatedTrip: Trip) => {
    const user = auth.currentUser;
    if (!user) return;

    const prevTimer = writeTimersRef.current.get(updatedTrip.id);
    if (prevTimer) window.clearTimeout(prevTimer);

    const timer = window.setTimeout(async () => {
      writeTimersRef.current.delete(updatedTrip.id);
      try {
        if (!updatedTrip.ownerId) {
          const uploaded = await createCloudTripDocument(updatedTrip, user.uid);
          setTrips((prev) =>
            prev.map((t) => (t.id === updatedTrip.id ? uploaded : t))
          );
          setActiveTripId((curr) => (curr === updatedTrip.id ? uploaded.id : curr));
        } else {
          await saveCloudTripContent(updatedTrip, user.uid);
        }
      } catch (err) {
        console.error('背景寫入雲端手帳失敗:', err);
      }
    }, 320);

    writeTimersRef.current.set(updatedTrip.id, timer);
  };

  const uploadNewTripsIfSignedIn = async (newTrips: Trip[], selectFirst = false) => {
    const user = auth.currentUser;
    if (!user) return;
    setCloudSyncing(true);
    try {
      for (let i = 0; i < newTrips.length; i += 1) {
        const localItem = newTrips[i];
        const uploaded = await createCloudTripDocument(localItem, user.uid);
        setTrips((prev) =>
          prev.map((t) => (t.id === localItem.id ? uploaded : t))
        );
        if (selectFirst && i === 0) {
          setActiveTripId((curr) => (curr === localItem.id ? uploaded.id : curr));
          setSelectedDayMap((m) => ({
            ...m,
            [uploaded.id]:
              m[localItem.id] ||
              getDefaultTripDayNumber(uploaded.startDate, uploaded.daysCount),
          }));
        }
      }
    } catch (err) {
      console.error('上傳新手帳至雲端失敗:', err);
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleOpenCloudSyncModal = (focusTripId?: string) => {
    setCloudFocusTripId(focusTripId || activeTripId || null);
    setAuthErrorMsg('');
    setCloudModalOpen(true);
  };

  const handleGoogleSignIn = async () => {
    setAuthErrorMsg('');
    setAuthNeedsStandaloneTab(false);
    setCloudSyncing(true);
    const res = await signInWithGooglePopup();
    if (!res.user) {
      setCloudSyncing(false);
      if (res.needsStandaloneTab) setAuthNeedsStandaloneTab(true);
      if (res.errorMessage) setAuthErrorMsg(res.errorMessage);
    } else {
      showToast('已登入 Google 帳號，雲端同步已開啟');
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    showToast('已登出雲端帳號（本機手帳仍保留）');
  };

  const handleManualSync = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setCloudSyncing(true);
    try {
      const merged = await reconcileLocalAndCloudTrips(tripsRef.current, user.uid);
      setTrips(merged);
      showToast('已完成雲端書架同步');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '雲端同步失敗');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleJoinByInviteCode = async (rawCode: string) => {
    if (!auth.currentUser) {
      const signInRes = await signInWithGooglePopup();
      if (!signInRes.user) {
        if (signInRes.needsStandaloneTab) setAuthNeedsStandaloneTab(true);
        throw new Error(signInRes.errorMessage || '請先完成 Google 登入後再加入共編。');
      }
    }
    const result = await joinTripWithInviteCode(rawCode, tripsRef.current);
    showToast(
      result.alreadyJoined
        ? `你已在《${result.tripTitle}》共編名單中`
        : `已加入《${result.tripTitle}》共編手帳`
    );
  };

  const handleGenerateInvite = async (trip: Trip): Promise<string> => {
    const user = auth.currentUser;
    if (!user) throw new Error('請先登入 Google 帳號。');

    let targetTrip = trip;
    if (!targetTrip.ownerId) {
      targetTrip = await createCloudTripDocument(targetTrip, user.uid);
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? targetTrip : t)));
      if (activeTripId === trip.id) setActiveTripId(targetTrip.id);
    }

    const code = await enableTripCompanionInvite(targetTrip, user.uid);
    setTrips((prev) =>
      prev.map((t) => (t.id === targetTrip.id ? { ...t, inviteCode: code } : t))
    );
    return code;
  };

  const handleDisableInvite = async (trip: Trip): Promise<void> => {
    const user = auth.currentUser;
    if (!user || !trip.ownerId) return;
    await disableTripCompanionInvite(trip, user.uid);
    setTrips((prev) =>
      prev.map((t) => (t.id === trip.id ? { ...t, inviteCode: undefined } : t))
    );
  };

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

  // 打開指定手帳時，若今天落在該旅程日期區間內，自動定位至對應的 Day N（否則預設 Day 1）
  const openTripWithDefaultDay = (tripId: string) => {
    const target =
      tripsRef.current.find((t) => t.id === tripId) ||
      trips.find((t) => t.id === tripId);
    const defaultDay = target
      ? getDefaultTripDayNumber(target.startDate, target.daysCount)
      : 1;
    setSelectedDayMap((m) => ({ ...m, [tripId]: defaultDay }));
    setJournalFilterDay('all');
    setActiveTripId(tripId);
    setActiveTab('itinerary');
  };

  const handleOpenRecentTripFromLanding = (tripId: string) => {
    markWelcomeSeen();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    openTripWithDefaultDay(tripId);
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
    let nextTripForCloud: Trip | null = null;
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id !== tripId) return t;
        const updated: Trip = {
          ...updater(t),
          updatedAt: new Date().toISOString(),
        };
        nextTripForCloud = updated;
        return updated;
      })
    );
    if (nextTripForCloud) {
      scheduleCloudSave(nextTripForCloud);
    }
  };

  // 建立新旅程
  const handleCreatedTrip = (newTrip: Trip) => {
    const defaultDay = getDefaultTripDayNumber(newTrip.startDate, newTrip.daysCount);
    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newTrip.id);
    setActiveTab('itinerary');
    setJournalFilterDay('all');
    setSelectedDayMap((m) => ({ ...m, [newTrip.id]: defaultDay }));
    showToast(`已建立《${newTrip.title}》`);
    void uploadNewTripsIfSignedIn([newTrip], true);
  };

  // 複製旅程
  const handleDuplicateTrip = (tripId: string) => {
    const source = trips.find((t) => t.id === tripId);
    if (!source) return;
    const cloned = duplicateTripObject(source);
    setTrips((prev) => [cloned, ...prev]);
    showToast(`已複製《${cloned.title}》`);
    void uploadNewTripsIfSignedIn([cloned]);
  };

  // 刪除或退出共編旅程
  const handleConfirmDeleteTrip = () => {
    if (!deleteTripTarget) return;
    const target = deleteTripTarget;
    const isCompanionLeave = Boolean(
      cloudUser && target.ownerId && target.ownerId !== cloudUser.uid
    );
    setTrips((prev) => prev.filter((t) => t.id !== target.id));
    if (activeTripId === target.id) {
      setActiveTripId(null);
    }
    setDeleteTripTarget(null);

    if (!isCompanionLeave) {
      void deleteJournalsForTripLocal(target.id);
    }

    if (auth.currentUser && target.ownerId) {
      void removeOrLeaveCloudTrip(target, auth.currentUser.uid).catch((err) => {
        console.error('移除雲端手帳失敗:', err);
      });
    }

    showToast(isCompanionLeave ? `已退出《${target.title}》共編` : `已刪除《${target.title}》`);
  };

  // JSON 匯入與同 ID 防呆處理（含附帶的心情手札備份）
  const handleImportJsonText = (jsonText: string) => {
    try {
      const importedList = parseImportedJson(jsonText).map((item) => ({
        ...item,
        ownerId: undefined,
        memberUids: undefined,
        inviteCode: undefined,
      }));
      const importedJournals = extractImportedJournalsFromJson(jsonText, importedList);
      if (importedJournals.length > 0) {
        void saveJournalEntriesBatchLocal(importedJournals);
      }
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
        void uploadNewTripsIfSignedIn(directAdds);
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
    const existing = trips.find((t) => t.id === currentConflict.id);
    const mergedOverwrite: Trip = {
      ...currentConflict,
      ownerId: existing?.ownerId,
      memberUids: existing?.memberUids,
      inviteCode: existing?.inviteCode,
      updatedAt: new Date().toISOString(),
    };
    setTrips((prev) =>
      prev.map((t) => (t.id === mergedOverwrite.id ? mergedOverwrite : t))
    );
    scheduleCloudSave(mergedOverwrite);
    setImportConflicts((q) => q.slice(1));
    showToast(`已覆蓋更新《${mergedOverwrite.title}》`);
  };

  const resolveConflictSaveAsCopy = () => {
    if (!currentConflict) return;
    const copyTrip: Trip = {
      ...currentConflict,
      id: generateId('trip'),
      title: `${currentConflict.title}（匯入副本）`,
      ownerId: undefined,
      memberUids: undefined,
      inviteCode: undefined,
      updatedAt: new Date().toISOString(),
    };
    setTrips((prev) => [copyTrip, ...prev]);
    void uploadNewTripsIfSignedIn([copyTrip]);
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

  // 將已排定行程轉移至其他天
  const handleMoveStepToDay = (fromDayNumber: number, toDayNumber: number, step: Step) => {
    if (!activeTrip || fromDayNumber === toDayNumber) return;
    updateSingleTrip(activeTrip.id, (t) => ({
      ...t,
      days: moveStepToAnotherDay(t.days, fromDayNumber, toDayNumber, step),
    }));
    showToast(`已將「${step.title}」轉移至 Day ${toDayNumber}`);
  };

  // 將住宿資訊批次套用至多個天數
  const handleApplyHotelToDays = (
    targetDayNumbers: number[],
    hotel: HotelInfoPayload,
    toastMessage?: string
  ) => {
    if (!activeTrip || targetDayNumbers.length === 0) return;
    updateSingleTrip(activeTrip.id, (t) => ({
      ...t,
      days: applyHotelToDays(t.days, targetDayNumbers, hotel),
    }));
    if (toastMessage) {
      showToast(toastMessage);
    }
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

  const activeTripTodayDay = activeTrip
    ? getTripTodayDayNumber(activeTrip.startDate, activeTrip.daysCount)
    : null;
  const activeTripDefaultDay = activeTripTodayDay ?? 1;

  const selectedDayNumber = activeTrip
    ? Math.min(activeTrip.daysCount, selectedDayMap[activeTrip.id] || activeTripDefaultDay)
    : 1;

  const handleAddReminderToRecentTrip = (reminderText: string) => {
    const target = trips[0];
    if (!target) return;
    updateSingleTrip(target.id, (t) => ({
      ...t,
      days: t.days.map((d, idx) => {
        if (idx !== 0) return d;
        const alreadyExists = d.note.reminders.some((r) => r.text === reminderText);
        if (alreadyExists) return d;
        return {
          ...d,
          note: {
            ...d.note,
            reminders: [
              ...d.note.reminders,
              { id: generateId('rem'), text: reminderText, done: false },
            ],
          },
        };
      }),
    }));
    showToast(`已加入《${target.title}》Day 1 今日便條與清單`);
  };

  const handleApplyLiveRateToRecentTrip = (liveRate: number) => {
    const target = trips[0];
    if (!target || liveRate <= 0) return;
    updateSingleTrip(target.id, (t) => ({
      ...t,
      exchangeRate: liveRate,
      settledTransfers: liveRate !== t.exchangeRate ? [] : t.settledTransfers,
    }));
    showToast(`已將《${target.title}》匯率更新為 ${liveRate}`);
  };

  // 1. 響應式寬版日系品牌形象首頁（整合日本最新旅行資訊與新制分享中心）
  if (screen === 'landing') {
    return (
      <>
        <LandingView
          trips={trips}
          onStartApp={handleEnterFromLanding}
          onOpenWelcome={handleOpenWelcome}
          onOpenRecentTrip={handleOpenRecentTripFromLanding}
          onAddReminderToRecentTrip={handleAddReminderToRecentTrip}
          onApplyLiveRateToRecentTrip={handleApplyLiveRateToRecentTrip}
        />
        {toastMsg && (
          <div
            role="status"
            id="global-toast"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1A1A1A] text-white text-[12px] tracking-wide border border-white/20 animate-fade-in pointer-events-none"
          >
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  // 1b. 黑白手帳版 PDF 預覽與列印模式
  if (activeTrip && printPreviewOpen) {
    return (
      <div className="min-h-dvh w-full bg-[#F0EFEA] print:bg-white">
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E2E2DF] print:hidden">
          <div className="max-w-[760px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              id="btn-close-print-preview"
              onClick={() => setPrintPreviewOpen(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              返回手帳
            </button>

            <div className="flex items-center gap-2.5 flex-wrap">
              <label
                htmlFor="checkbox-pdf-include-journals"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer select-none num-tabular"
              >
                <input
                  id="checkbox-pdf-include-journals"
                  type="checkbox"
                  checked={includeJournalsInPdf}
                  onChange={(e) => setIncludeJournalsInPdf(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#1A1A1A] cursor-pointer"
                />
                <span>包含心情手札（{activeJournals.length}）</span>
              </label>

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
          </div>
        </header>

        <main className="px-3 sm:px-6 pb-12 print:p-0">
          <PrintHandbook
            trip={activeTrip}
            journals={activeJournals}
            includeJournals={includeJournalsInPdf}
            previewMode={true}
          />
        </main>
      </div>
    );
  }

  const isDeletingSharedAsCompanion = Boolean(
    deleteTripTarget &&
      cloudUser &&
      deleteTripTarget.ownerId &&
      deleteTripTarget.ownerId !== cloudUser.uid
  );

  // 2. 隨身手帳比例（最大寬度 480px）：歡迎導覽扉頁 & 手帳書架 / 步履 / 帳頁 / 清單 / 手札
  return (
    <>
      {activeTrip && (
        <PrintHandbook
          trip={activeTrip}
          journals={activeJournals}
          includeJournals={includeJournalsInPdf}
        />
      )}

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
              cloudUser={cloudUser}
              cloudSyncing={cloudSyncing}
              onSelectTrip={(tripId) => {
                openTripWithDefaultDay(tripId);
              }}
              onOpenCreateModal={() => setCreateModalOpen(true)}
              onDuplicateTrip={handleDuplicateTrip}
              onRequestDeleteTrip={(trip) => setDeleteTripTarget(trip)}
              onImportFileContent={handleImportJsonText}
              onGoHome={() => setScreen('landing')}
              onOpenCloudSync={(focusTripId) => handleOpenCloudSyncModal(focusTripId)}
            />
          ) : (
            <>
              {/* 手帳主頁共用頂部導覽列：上列 [ ← 書架 ＋ 完整標題 ＋ 雲端 ＋ ··· ]、下列四章節 [ 步履 | 帳頁 | 清單 | 手札 ] */}
              <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E2E2DF] px-3.5 pt-2.5 pb-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      id="btn-back-bookshelf"
                      onClick={() => setActiveTripId(null)}
                      className="shrink-0 inline-flex items-center gap-0.5 px-2 py-1 rounded-md border border-[#E2E2DF] bg-white hover:border-[#1A1A1A] text-[12px] text-[#1A1A1A] cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
                      書架
                    </button>
                    <h1 className="font-serif-jp text-[15px] font-semibold text-[#1A1A1A] truncate">
                      {activeTrip.title}
                    </h1>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      id="btn-header-cloud-sync"
                      title="跨裝置同步與旅伴共編邀請碼"
                      aria-label="跨裝置同步與旅伴共編"
                      onClick={() => handleOpenCloudSyncModal(activeTrip.id)}
                      className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                        cloudUser
                          ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white'
                          : 'bg-white border-[#E2E2DF] hover:border-[#1A1A1A] text-[#1A1A1A]'
                      }`}
                    >
                      <Cloud className="w-4 h-4" strokeWidth={1.7} />
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        id="btn-trip-more-menu"
                        aria-label="更多手帳功能"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHeaderMenuOpen((o) => !o);
                        }}
                        className="p-1.5 rounded-md border border-[#E2E2DF] bg-white hover:border-[#1A1A1A] text-[#1A1A1A] cursor-pointer"
                      >
                        <MoreHorizontal className="w-4 h-4" strokeWidth={1.6} />
                      </button>

                      {headerMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 z-40 w-48 rounded-xl bg-white border border-[#1A1A1A] py-1.5 animate-fade-in"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              handleOpenCloudSyncModal(activeTrip.id);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            同步與旅伴共編碼
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setSettingsModalOpen(true);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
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
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                            匯出 PDF 手冊
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              exportTripAsJsonFile(activeTrip, activeJournals);
                              showToast('已匯出 JSON 旅程檔（含心情手札）');
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                            匯出 JSON
                          </button>

                          <div className="my-1 border-t border-[#E2E2DF]" />

                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setClearTripConfirmOpen(true);
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#1A1A1A] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                            清空重來
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 四章節切換列：[ 步履 | 帳頁 | 清單 | 手札 ] */}
                <div className="grid grid-cols-4 rounded-md overflow-hidden border border-[#1A1A1A] bg-white">
                  <button
                    type="button"
                    id="tab-mode-itinerary"
                    onClick={() => setActiveTab('itinerary')}
                    className={`py-1.5 text-[12.5px] border-r border-[#1A1A1A] transition-colors cursor-pointer ${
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
                    className={`py-1.5 text-[12.5px] border-r border-[#1A1A1A] transition-colors cursor-pointer ${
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
                    className={`py-1.5 text-[12.5px] border-r border-[#1A1A1A] transition-colors cursor-pointer ${
                      activeTab === 'checklist'
                        ? 'bg-[#1A1A1A] text-white font-medium'
                        : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    清單
                  </button>
                  <button
                    type="button"
                    id="tab-mode-journal"
                    onClick={() => setActiveTab('journal')}
                    className={`py-1.5 text-[12.5px] transition-colors cursor-pointer num-tabular ${
                      activeTab === 'journal'
                        ? 'bg-[#1A1A1A] text-white font-medium'
                        : 'bg-white text-[#1A1A1A] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    手札{activeJournals.length > 0 ? ` (${activeJournals.length})` : ''}
                  </button>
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
                  onMoveStepToDay={handleMoveStepToDay}
                  onApplyHotelToDays={handleApplyHotelToDays}
                  onWriteJournalFromStep={handleWriteJournalFromStep}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerView
                  trip={activeTrip}
                  defaultDayNumber={activeTripTodayDay ?? undefined}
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

              {activeTab === 'journal' && (
                <JournalView
                  trip={activeTrip}
                  entries={activeJournals}
                  currentUserUid={cloudUser?.uid}
                  filterDayNumber={journalFilterDay}
                  onSelectFilterDay={setJournalFilterDay}
                  onOpenCreate={handleOpenCreateJournal}
                  onOpenEdit={handleOpenEditJournal}
                />
              )}

              <JournalFormModal
                open={journalModalOpen}
                trip={activeTrip}
                defaultDayNumber={selectedDayNumber}
                initialEntry={editingJournal}
                prefill={journalPrefill}
                onClose={() => {
                  setJournalModalOpen(false);
                  setEditingJournal(null);
                  setJournalPrefill(null);
                }}
                onSave={handleSaveJournalEntry}
                onDelete={handleDeleteJournalEntry}
              />

              <TripSettingsModal
                open={settingsModalOpen}
                trip={activeTrip}
                onClose={() => setSettingsModalOpen(false)}
                onSave={(updated) => {
                  const dateChanged = updated.startDate !== activeTrip.startDate;
                  setTrips((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  );
                  if (dateChanged) {
                    const nextDefaultDay = getDefaultTripDayNumber(
                      updated.startDate,
                      updated.daysCount
                    );
                    setSelectedDayMap((m) => ({ ...m, [updated.id]: nextDefaultDay }));
                  } else {
                    setSelectedDayMap((m) => ({
                      ...m,
                      [updated.id]: Math.min(updated.daysCount, m[updated.id] || 1),
                    }));
                  }
                  scheduleCloudSave(updated);
                  showToast('已儲存旅程設定');
                }}
              />
            </>
          )}

          {/* 雲端跨裝置同步與旅伴共編彈窗 */}
          <CloudSyncModal
            open={cloudModalOpen}
            user={cloudUser}
            syncing={cloudSyncing}
            trips={trips}
            focusedTripId={cloudFocusTripId}
            authNeedsStandaloneTab={authNeedsStandaloneTab}
            authErrorMsg={authErrorMsg}
            onClose={() => setCloudModalOpen(false)}
            onSignIn={handleGoogleSignIn}
            onSignOut={handleGoogleSignOut}
            onManualSync={handleManualSync}
            onJoinByCode={handleJoinByInviteCode}
            onGenerateInvite={handleGenerateInvite}
            onDisableInvite={handleDisableInvite}
          />

          {/* 新建手帳 3 步驟引導彈窗 */}
          <CreateTripModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            onCreated={handleCreatedTrip}
          />

          {/* 刪除或退出共編旅程二次確認 */}
          <ConfirmDialog
            open={Boolean(deleteTripTarget)}
            title={isDeletingSharedAsCompanion ? '確認退出這本共編手帳？' : '確認刪除這本手帳？'}
            description={
              deleteTripTarget
                ? isDeletingSharedAsCompanion
                  ? `退出後，《${deleteTripTarget.title}》將從你的書架移除，但不會刪除擁有者與其他旅伴的資料。`
                  : `即將永久刪除《${deleteTripTarget.title}》的所有行程、分帳與心情手札紀錄。建議刪除前可先匯出 JSON 備份。`
                : ''
            }
            confirmLabel={isDeletingSharedAsCompanion ? '確認退出共編' : '確認刪除'}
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
                ? `將清空《${activeTrip.title}》內的所有每日行程、住宿便條、花費紀錄與心情手札，並重置打包清單，但保留旅程日期、旅伴與匯率設定。此操作無法復原。`
                : ''
            }
            confirmLabel="確認清空內容"
            cancelLabel="取消"
            onConfirm={() => {
              if (activeTrip) {
                updateSingleTrip(activeTrip.id, (t) => clearSingleTripContent(t));
                void deleteJournalsForTripLocal(activeTrip.id);
                setActiveJournals([]);
                if (auth.currentUser && activeTrip.ownerId) {
                  void deleteAllCloudTripJournals(
                    activeTrip.id,
                    auth.currentUser.uid,
                    activeTrip.ownerId
                  );
                }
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
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1A1A1A] text-white text-[12px] tracking-wide border border-white/20 animate-fade-in pointer-events-none"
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
