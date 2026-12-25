import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  Share2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  getStandaloneSignInUrl,
  isEmbeddedPreviewIframe,
} from '../firebase';
import type { Trip } from '../types/stepnote';
import { formatInviteCodeDisplay } from '../utils/cloudSync';
import { MobileModalSheet } from './MobileModalSheet';

interface CloudSyncModalProps {
  open: boolean;
  user: User | null;
  syncing: boolean;
  trips: Trip[];
  focusedTripId?: string | null;
  authNeedsStandaloneTab?: boolean;
  authErrorMsg?: string;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
  onJoinByCode: (code: string) => Promise<void>;
  onGenerateInvite: (trip: Trip) => Promise<string>;
  onDisableInvite: (trip: Trip) => Promise<void>;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  user,
  syncing,
  trips,
  focusedTripId,
  authNeedsStandaloneTab,
  authErrorMsg,
  onClose,
  onSignIn,
  onSignOut,
  onManualSync,
  onJoinByCode,
  onGenerateInvite,
  onDisableInvite,
}) => {
  const [selectedShareTripId, setSelectedShareTripId] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [localMsg, setLocalMsg] = useState<string>('');
  const [localErr, setLocalErr] = useState<string>('');

  if (!open) return null;

  const ownedOrSyncedTrips = trips.filter((t) => !t.ownerId || t.ownerId === user?.uid);
  const activeShareTrip =
    trips.find((t) => t.id === (selectedShareTripId || focusedTripId)) ||
    ownedOrSyncedTrips[0] ||
    trips[0] ||
    null;

  const showStandaloneLink = isEmbeddedPreviewIframe() || Boolean(authNeedsStandaloneTab);

  const handleCopyInvite = async (code: string) => {
    const formatted = formatInviteCodeDisplay(code);
    try {
      await navigator.clipboard?.writeText(formatted);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setLocalMsg(`請手動複製邀請碼：${formatted}`);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) {
      setLocalErr('請輸入旅伴分享的共編邀請碼。');
      return;
    }
    setLocalErr('');
    setLocalMsg('');
    setBusyAction('join');
    try {
      await onJoinByCode(joinCodeInput);
      setJoinCodeInput('');
      setLocalMsg('✓ 已成功加入共編手帳！');
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : '加入失敗，請確認邀請碼。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateOrRotateInvite = async () => {
    if (!activeShareTrip) return;
    setLocalErr('');
    setLocalMsg('');
    setBusyAction('invite');
    try {
      const code = await onGenerateInvite(activeShareTrip);
      setLocalMsg(`✓ 已開啟共編邀請碼：${formatInviteCodeDisplay(code)}`);
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : '產生邀請碼失敗。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeInvite = async () => {
    if (!activeShareTrip) return;
    setLocalErr('');
    setLocalMsg('');
    setBusyAction('revoke');
    try {
      await onDisableInvite(activeShareTrip);
      setLocalMsg('已關閉此手帳的共編邀請碼。');
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : '關閉邀請碼失敗。');
    } finally {
      setBusyAction(null);
    }
  };

  const footerContent = (
    <button
      type="button"
      onClick={onClose}
      className="w-full py-2.5 px-4 rounded-lg bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[14px] font-medium hover:bg-[#FAF9F6] cursor-pointer"
    >
      返回手帳
    </button>
  );

  return (
    <MobileModalSheet
      titleId="cloud-sync-modal-title"
      title="跨裝置同步與旅伴共編"
      eyebrow="CLOUD SYNC & CO-EDITING"
      onClose={onClose}
      footer={footerContent}
    >
      <div className="space-y-5">
        {/* 1. Google 帳號電腦＋手機同步區塊 */}
        <section className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E2E2DF] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-[#1A1A1A] flex items-center gap-1.5">
                <Cloud className="w-4 h-4" strokeWidth={1.8} />
                電腦與手機即時同步
              </h3>
              <p className="text-[12.5px] text-[#666666] mt-1 leading-relaxed">
                在電腦與手機登入同一個 Google 帳號，整座手帳書架即會自動雙向同步；出國離線時仍可照常翻閱本機快取。
              </p>
            </div>
          </div>

          {!user ? (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                id="btn-google-signin"
                disabled={syncing}
                onClick={() => void onSignIn()}
                className="w-full py-3 px-4 rounded-xl bg-[#1A1A1A] text-white text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-[#333333] disabled:opacity-60 cursor-pointer"
              >
                {syncing ? '連線登入中...' : '使用 Google 帳號登入並開啟同步'}
              </button>

              {showStandaloneLink && (
                <a
                  href={getStandaloneSignInUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#FAF9F6]"
                >
                  在獨立瀏覽器分頁開啟以完成 Google 登入
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
                </a>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-white border border-[#1A1A1A] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1A1A1A]">
                    <span className="w-2 h-2 rounded-full bg-[#1A1A1A]" />
                    {syncing ? '雲端同步更新中...' : '雲端即時同步開啟中'}
                  </div>
                  <p className="text-[13px] text-[#666666] truncate mt-0.5">
                    {user.displayName ? `${user.displayName} · ` : ''}
                    {user.email || 'Google 帳號已連線'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-[#E2E2DF]">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void onManualSync()}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  立即同步書架
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="py-2 px-3 rounded-lg bg-white border border-[#E2E2DF] hover:border-[#1A1A1A] text-[12px] text-[#666666] hover:text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  登出
                </button>
              </div>
            </div>
          )}

          {authErrorMsg && (
            <div className="px-3 py-2 rounded-lg bg-[#1A1A1A] text-white text-[12px] leading-relaxed">
              ! {authErrorMsg}
            </div>
          )}
        </section>

        {/* 2. 輸入旅伴邀請碼加入共編 */}
        <section className="p-4 rounded-xl bg-white border border-[#E2E2DF] space-y-2.5">
          <h3 className="text-[15px] font-bold text-[#1A1A1A] flex items-center gap-1.5">
            <UserPlus className="w-4 h-4" strokeWidth={1.8} />
            輸入邀請碼，加入旅伴的手帳
          </h3>
          <p className="text-[12.5px] text-[#666666]">
            同行旅伴開啟共編後，輸入對方的邀請碼即可一起排行程、記公費（最多 4 人）。
          </p>

          <form onSubmit={handleJoinSubmit} className="flex items-center gap-2 pt-1">
            <input
              id="input-join-invite-code"
              type="text"
              enterKeyHint="done"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="例如：SN-8K4M-2P9X"
              className="flex-1 px-3 py-2.5 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] focus:bg-white focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[14px] font-medium text-[#1A1A1A] uppercase num-tabular"
            />
            <button
              type="submit"
              id="btn-join-invite-code"
              disabled={busyAction === 'join'}
              className="px-4 py-2.5 rounded-lg bg-[#1A1A1A] text-white text-[13px] font-semibold hover:bg-[#333333] disabled:opacity-60 cursor-pointer shrink-0"
            >
              {busyAction === 'join' ? '加入中...' : '加入共編'}
            </button>
          </form>
        </section>

        {/* 3. 產生單本手帳的共編邀請碼分享給旅伴 */}
        {trips.length > 0 && (
          <section className="p-4 rounded-xl bg-white border border-[#E2E2DF] space-y-3">
            <h3 className="text-[15px] font-bold text-[#1A1A1A] flex items-center gap-1.5">
              <Share2 className="w-4 h-4" strokeWidth={1.8} />
              邀請同行旅伴共編我的手帳
            </h3>

            {trips.length > 1 && (
              <div>
                <label
                  htmlFor="select-share-trip"
                  className="block text-[12px] text-[#666666] mb-1"
                >
                  選擇要分享共編的手帳
                </label>
                <select
                  id="select-share-trip"
                  value={activeShareTrip?.id || ''}
                  onChange={(e) => setSelectedShareTripId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] focus:border-[#1A1A1A] outline-none text-[16px] sm:text-[13px] text-[#1A1A1A]"
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeShareTrip && (
              <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E2E2DF] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#1A1A1A] truncate">
                    《{activeShareTrip.title}》
                  </span>
                  <span className="shrink-0 px-2 py-0.5 rounded bg-white border border-[#E2E2DF] text-[11px] text-[#666666] num-tabular">
                    已連線 {activeShareTrip.memberUids?.length || 1} / 4 人
                  </span>
                </div>

                {!user ? (
                  <p className="text-[12px] text-[#666666]">
                    請先點擊上方「使用 Google 帳號登入」，即可為這本手帳產生旅伴共編邀請碼。
                  </p>
                ) : activeShareTrip.ownerId && activeShareTrip.ownerId !== user.uid ? (
                  <p className="text-[12px] text-[#666666]">
                    你目前已是這本手帳的共編成員，所有行程與記帳修改都會即時同步給所有旅伴。
                  </p>
                ) : activeShareTrip.inviteCode ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-[#1A1A1A]">
                      <span
                        id="display-active-invite-code"
                        className="text-[17px] font-bold tracking-wider text-[#1A1A1A] num-tabular"
                      >
                        {formatInviteCodeDisplay(activeShareTrip.inviteCode)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite(activeShareTrip.inviteCode!)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#1A1A1A] text-white text-[12px] font-medium cursor-pointer"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            已複製
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            複製邀請碼
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <button
                        type="button"
                        disabled={busyAction === 'invite'}
                        onClick={() => void handleCreateOrRotateInvite()}
                        className="text-[#666666] hover:text-[#1A1A1A] underline cursor-pointer"
                      >
                        換一組新邀請碼
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'revoke'}
                        onClick={() => void handleRevokeInvite()}
                        className="inline-flex items-center gap-1 text-[#666666] hover:text-[#1A1A1A] cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        關閉邀請
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    id="btn-generate-invite"
                    disabled={busyAction === 'invite'}
                    onClick={() => void handleCreateOrRotateInvite()}
                    className="w-full py-2.5 px-4 rounded-lg bg-white border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-semibold hover:bg-[#FAF9F6] disabled:opacity-60 cursor-pointer"
                  >
                    {busyAction === 'invite' ? '產生中...' : '產生旅伴共編邀請碼'}
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {localMsg && (
          <div className="px-3 py-2 rounded-lg bg-[#FAF9F6] border border-[#1A1A1A] text-[#1A1A1A] text-[12.5px]">
            {localMsg}
          </div>
        )}

        {localErr && (
          <div className="px-3 py-2 rounded-lg bg-[#1A1A1A] text-white text-[12.5px]">
            ! {localErr}
          </div>
        )}
      </div>
    </MobileModalSheet>
  );
};
