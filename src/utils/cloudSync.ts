import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../firebase';
import type { Trip } from '../types/stepnote';
import { normalizeTrip } from './storage';

export interface CloudTripDoc {
  tripId: string;
  ownerId: string;
  memberUids: string[];
  inviteCode: string;
  lastJoinProof: string;
  title: string;
  startDate: string;
  daysCount: number;
  tripJson: string;
  createdAtMs: number;
  updatedAtMs: number;
  updatedByUid: string;
}

export interface TripInviteDoc {
  inviteCode: string;
  tripId: string;
  ownerId: string;
  tripTitle: string;
  active: boolean;
  createdAtMs: number;
}

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomChars(alphabet: string, length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateCloudTripId(): string {
  return `ctrip_${Date.now().toString(36)}_${randomChars(ID_ALPHABET, 10)}`;
}

export function generateInviteCode(): string {
  return `SN${randomChars(INVITE_ALPHABET, 8)}`;
}

export function formatInviteCodeDisplay(code: string): string {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length === 10) {
    return `${clean.slice(0, 2)}-${clean.slice(2, 6)}-${clean.slice(6)}`;
  }
  return clean;
}

export function normalizeInviteCodeInput(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function toSafeIntMs(iso?: string): number {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.max(1, Math.trunc(parsed));
  }
  return Math.max(1, Math.trunc(Date.now()));
}

export function isUntouchedFactorySample(trip: Trip): boolean {
  return (
    trip.id === 'sample_tokyo_2026' &&
    trip.updatedAt === '2026-04-15T09:00:00.000Z'
  );
}

export function cloudDocToTrip(data: CloudTripDoc): Trip {
  let parsedPayload: Partial<Trip> = {};
  try {
    parsedPayload = JSON.parse(data.tripJson) as Partial<Trip>;
  } catch {
    parsedPayload = {};
  }

  return normalizeTrip({
    ...parsedPayload,
    id: data.tripId,
    title: data.title,
    startDate: data.startDate,
    daysCount: data.daysCount,
    ownerId: data.ownerId,
    memberUids: data.memberUids,
    inviteCode: data.inviteCode || undefined,
    createdAt: new Date(data.createdAtMs).toISOString(),
    updatedAt: new Date(data.updatedAtMs).toISOString(),
  });
}

function sanitizeTripPayloadJson(trip: Trip, cloudTripId: string, ownerId: string, memberUids: string[], inviteCode: string): string {
  const cleanCopy: Trip = {
    ...trip,
    id: cloudTripId,
    title: trip.title.trim().slice(0, 120) || '未命名旅程',
    startDate: trip.startDate.slice(0, 20),
    daysCount: Math.max(1, Math.min(30, Math.trunc(trip.daysCount || 1))),
    ownerId,
    memberUids,
    inviteCode: inviteCode || undefined,
  };
  const json = JSON.stringify(cleanCopy);
  if (json.length > 350000) {
    throw new Error('單本手帳資料量超過雲端同步上限（350KB），請精簡備註長度。');
  }
  return json;
}

/**
 * 將單本新建手帳首次建立至 Cloud Firestore
 */
export async function createCloudTripDocument(localTrip: Trip, uid: string): Promise<Trip> {
  const cloudTripId =
    localTrip.id.startsWith('ctrip_') && /^[a-zA-Z0-9_-]{1,80}$/.test(localTrip.id)
      ? localTrip.id
      : generateCloudTripId();

  const nowMs = Math.max(1, Math.trunc(Date.now()));
  const createdMs = toSafeIntMs(localTrip.createdAt);
  const updatedMs = Math.max(createdMs, toSafeIntMs(localTrip.updatedAt), nowMs);
  const memberUids = [uid];
  const safeTitle = (localTrip.title.trim() || '未命名旅程').slice(0, 120);
  const safeStartDate = (localTrip.startDate || new Date().toISOString().slice(0, 10)).slice(0, 20);
  const safeDaysCount = Math.max(1, Math.min(30, Math.trunc(localTrip.daysCount || 1)));

  const syncedTrip: Trip = normalizeTrip({
    ...localTrip,
    id: cloudTripId,
    title: safeTitle,
    startDate: safeStartDate,
    daysCount: safeDaysCount,
    ownerId: uid,
    memberUids,
    inviteCode: undefined,
    createdAt: new Date(createdMs).toISOString(),
    updatedAt: new Date(updatedMs).toISOString(),
  });

  const docData: CloudTripDoc = {
    tripId: cloudTripId,
    ownerId: uid,
    memberUids,
    inviteCode: '',
    lastJoinProof: '',
    title: safeTitle,
    startDate: safeStartDate,
    daysCount: safeDaysCount,
    tripJson: sanitizeTripPayloadJson(syncedTrip, cloudTripId, uid, memberUids, ''),
    createdAtMs: createdMs,
    updatedAtMs: updatedMs,
    updatedByUid: uid,
  };

  const path = `trips/${cloudTripId}`;
  try {
    await setDoc(doc(db, 'trips', cloudTripId), docData);
    return syncedTrip;
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    throw err;
  }
}

/**
 * 更新既有雲端手帳內容（擁有者與共編旅伴皆可呼叫，不更動權限與邀請碼欄位）
 */
export async function saveCloudTripContent(trip: Trip, uid: string): Promise<void> {
  if (!trip.ownerId) return;
  const safeTitle = (trip.title.trim() || '未命名旅程').slice(0, 120);
  const safeStartDate = (trip.startDate || new Date().toISOString().slice(0, 10)).slice(0, 20);
  const safeDaysCount = Math.max(1, Math.min(30, Math.trunc(trip.daysCount || 1)));
  const updatedMs = Math.max(1, toSafeIntMs(trip.updatedAt));
  const memberUids = trip.memberUids && trip.memberUids.length > 0 ? trip.memberUids : [trip.ownerId];
  const inviteCode = trip.inviteCode || '';

  const tripJson = sanitizeTripPayloadJson(
    trip,
    trip.id,
    trip.ownerId,
    memberUids,
    inviteCode
  );

  const path = `trips/${trip.id}`;
  try {
    await updateDoc(doc(db, 'trips', trip.id), {
      title: safeTitle,
      startDate: safeStartDate,
      daysCount: safeDaysCount,
      tripJson,
      updatedAtMs: updatedMs,
      updatedByUid: uid,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

/**
 * 首次登入時合併本機手帳與雲端書架
 */
export async function reconcileLocalAndCloudTrips(
  localTrips: Trip[],
  uid: string
): Promise<Trip[]> {
  const q = query(collection(db, 'trips'), where('memberUids', 'array-contains', uid));
  let remoteDocs: CloudTripDoc[] = [];
  try {
    const snap = await getDocs(q);
    remoteDocs = snap.docs.map((d) => d.data() as CloudTripDoc);
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.LIST, 'trips');
    }
    throw err;
  }

  const remoteMap = new Map<string, CloudTripDoc>();
  for (const r of remoteDocs) {
    remoteMap.set(r.tripId, r);
  }

  const mergedTrips: Trip[] = [];

  // 1. 處理本機尚未綁定雲端的離線手帳
  for (const local of localTrips) {
    if (!local.ownerId) {
      // 若雲端已有手帳，且這本只是未曾編輯過的預設範例，則不重複上傳範例
      if (remoteDocs.length > 0 && isUntouchedFactorySample(local)) {
        continue;
      }
      const uploaded = await createCloudTripDocument(local, uid);
      mergedTrips.push(uploaded);
      continue;
    }

    // 2. 已綁定雲端的手帳：比對本機離線修改時間與雲端時間
    const remote = remoteMap.get(local.id);
    if (remote) {
      const localMs = toSafeIntMs(local.updatedAt);
      if (localMs > remote.updatedAtMs + 500) {
        const syncedLocal: Trip = {
          ...local,
          ownerId: remote.ownerId,
          memberUids: remote.memberUids,
          inviteCode: remote.inviteCode || undefined,
        };
        await saveCloudTripContent(syncedLocal, uid);
        mergedTrips.push(syncedLocal);
      } else {
        mergedTrips.push(cloudDocToTrip(remote));
      }
      remoteMap.delete(local.id);
    } else if (local.ownerId === uid) {
      // 先前擁有但雲端已被刪除，或需要重新建立
      const reuploaded = await createCloudTripDocument({ ...local, ownerId: undefined }, uid);
      mergedTrips.push(reuploaded);
    }
  }

  // 3. 加入其餘僅存在於雲端（例如另一台電腦新建或共編加入）的手帳
  for (const remainingRemote of remoteMap.values()) {
    mergedTrips.push(cloudDocToTrip(remainingRemote));
  }

  return mergedTrips.sort(
    (a, b) => toSafeIntMs(b.createdAt) - toSafeIntMs(a.createdAt)
  );
}

/**
 * 訂閱使用者名下與共編的所有雲端手帳即時更新
 */
export function subscribeUserCloudTrips(
  uid: string,
  onTripsSnapshot: (cloudTrips: Trip[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'trips'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => cloudDocToTrip(d.data() as CloudTripDoc))
        .sort((a, b) => toSafeIntMs(b.createdAt) - toSafeIntMs(a.createdAt));
      onTripsSnapshot(list);
    },
    (err) => {
      onError?.(err);
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'trips');
        } catch {
          // 已記錄結構化 FirestoreErrorInfo
        }
      }
    }
  );
}

/**
 * 刪除雲端手帳（擁有者為永久刪除，共編旅伴則為退出共編）
 */
export async function removeOrLeaveCloudTrip(trip: Trip, uid: string): Promise<void> {
  if (!trip.ownerId) return;

  if (trip.ownerId === uid) {
    if (trip.inviteCode) {
      try {
        await deleteDoc(doc(db, 'trip_invites', trip.inviteCode));
      } catch {
        // ignore invite cleanup error
      }
    }
    const path = `trips/${trip.id}`;
    try {
      await deleteDoc(doc(db, 'trips', trip.id));
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      throw err;
    }
  } else {
    const path = `trips/${trip.id}`;
    try {
      await updateDoc(doc(db, 'trips', trip.id), {
        memberUids: arrayRemove(uid),
      });
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      throw err;
    }
  }
}

/**
 * 擁有者為單本手帳開啟（或重新產生）旅伴共編邀請碼
 */
export async function enableTripCompanionInvite(trip: Trip, uid: string): Promise<string> {
  if (trip.ownerId !== uid) {
    throw new Error('僅手帳建立者可開啟或重設共編邀請碼。');
  }
  const oldCode = trip.inviteCode;
  const newCode = generateInviteCode();
  const nowMs = Math.max(1, Math.trunc(Date.now()));

  const inviteDoc: TripInviteDoc = {
    inviteCode: newCode,
    tripId: trip.id,
    ownerId: uid,
    tripTitle: (trip.title.trim() || '未命名旅程').slice(0, 120),
    active: true,
    createdAtMs: nowMs,
  };

  try {
    await setDoc(doc(db, 'trip_invites', newCode), inviteDoc);
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.CREATE, `trip_invites/${newCode}`);
    }
    throw err;
  }

  try {
    await updateDoc(doc(db, 'trips', trip.id), {
      inviteCode: newCode,
      updatedAtMs: nowMs,
      updatedByUid: uid,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.UPDATE, `trips/${trip.id}`);
    }
    throw err;
  }

  if (oldCode && oldCode !== newCode) {
    try {
      await deleteDoc(doc(db, 'trip_invites', oldCode));
    } catch {
      // ignore old code cleanup
    }
  }

  return newCode;
}

/**
 * 擁有者關閉旅伴共編邀請碼
 */
export async function disableTripCompanionInvite(trip: Trip, uid: string): Promise<void> {
  if (trip.ownerId !== uid) {
    throw new Error('僅手帳建立者可關閉共編邀請碼。');
  }
  const oldCode = trip.inviteCode;
  const nowMs = Math.max(1, Math.trunc(Date.now()));

  try {
    await updateDoc(doc(db, 'trips', trip.id), {
      inviteCode: '',
      lastJoinProof: '',
      updatedAtMs: nowMs,
      updatedByUid: uid,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.UPDATE, `trips/${trip.id}`);
    }
    throw err;
  }

  if (oldCode) {
    try {
      await deleteDoc(doc(db, 'trip_invites', oldCode));
    } catch {
      // ignore
    }
  }
}

/**
 * 旅伴輸入邀請碼加入共編手帳
 */
export async function joinTripWithInviteCode(
  rawInput: string,
  existingLocalTrips: Trip[]
): Promise<{ tripId: string; tripTitle: string; alreadyJoined: boolean }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('請先登入 Google 帳號後再輸入共編邀請碼。');
  }

  const code = normalizeInviteCodeInput(rawInput);
  if (!/^[A-Z0-9]{8,16}$/.test(code)) {
    throw new Error('邀請碼格式不正確，請輸入完整的英數邀請碼（例如 SN-XXXX-XXXX）。');
  }

  let inviteData: TripInviteDoc | null = null;
  try {
    const inviteSnap = await getDoc(doc(db, 'trip_invites', code));
    if (inviteSnap.exists()) {
      inviteData = inviteSnap.data() as TripInviteDoc;
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, `trip_invites/${code}`);
    }
    throw err;
  }

  if (!inviteData || !inviteData.active) {
    throw new Error('找不到此共編邀請碼，或擁有者已關閉邀請。');
  }

  const alreadyLocal = existingLocalTrips.find(
    (t) => t.id === inviteData.tripId && t.memberUids?.includes(user.uid)
  );
  if (alreadyLocal) {
    return {
      tripId: inviteData.tripId,
      tripTitle: inviteData.tripTitle,
      alreadyJoined: true,
    };
  }

  try {
    await updateDoc(doc(db, 'trips', inviteData.tripId), {
      memberUids: arrayUnion(user.uid),
      lastJoinProof: `${user.uid}:${code}`,
    });
    return {
      tripId: inviteData.tripId,
      tripTitle: inviteData.tripTitle,
      alreadyJoined: false,
    };
  } catch (err) {
    // 檢查是否其實已在成員名單內，或是已滿 4 人
    try {
      const tripSnap = await getDoc(doc(db, 'trips', inviteData.tripId));
      if (tripSnap.exists()) {
        const tData = tripSnap.data() as CloudTripDoc;
        if (tData.memberUids.includes(user.uid)) {
          return {
            tripId: inviteData.tripId,
            tripTitle: tData.title,
            alreadyJoined: true,
          };
        }
      }
    } catch {
      // 非既有成員無法 get，屬正常權限保護
    }
    throw new Error(
      err instanceof Error && err.message.includes('permissions')
        ? '無法加入此手帳（可能共編人數已滿 4 人，或邀請碼已失效）。'
        : '加入共編手帳失敗，請確認邀請碼是否正確。'
    );
  }
}
