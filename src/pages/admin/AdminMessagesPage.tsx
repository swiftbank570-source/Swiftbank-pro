import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { DEFAULT_AVATAR_URL } from '../../constants/defaults';
import { useAuth } from '../../context/AuthContext';
import { formatTimestamp, generateId } from '../../lib/crypto';
import { db } from '../../lib/firebase';
import { type ChatMessage, type MessageThread } from '../../types/banking';

export default function AdminMessagesPage() {
  const { user } = useAuth();
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [activeThread, setActiveThread] = useState<MessageThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'messages'), orderBy('updatedAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MessageThread);
        setThreads(list);
      },
      (err) => {
        console.error('Admin messages list error:', err);
        setError('Unable to load customer conversations.');
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }

    if (activeThread.unreadByAdmin) {
      void updateDoc(doc(db, 'messages', activeThread.userId), {
        unreadByAdmin: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    const itemsQ = query(
      collection(db, 'messages', activeThread.userId, 'items'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const unsub = onSnapshot(
      itemsQ,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => {
        console.error('Admin chat thread listener error:', err);
        setError('Unable to load messages for this conversation.');
      },
    );
    return unsub;
  }, [activeThread?.userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeThread) return;
    const text = reply.trim();
    if (!text) return;

    setSending(true);
    setError('');
    try {
      const batch = writeBatch(db);
      const threadRef = doc(db, 'messages', activeThread.userId);
      const msgId = generateId('msg');
      const msgRef = doc(db, 'messages', activeThread.userId, 'items', msgId);

      batch.update(threadRef, {
        lastMessage: text.slice(0, 500),
        lastSenderRole: 'admin',
        unreadByAdmin: false,
        unreadByUser: true,
        updatedAt: serverTimestamp(),
      });

      batch.set(msgRef, {
        id: msgId,
        senderId: user.uid,
        senderRole: 'admin',
        senderName: 'Swift Bank Support',
        text: text.slice(0, 2000),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setReply('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <AdminShell title="Messages">
      <div className="grid lg:grid-cols-12 gap-5 min-h-[70vh]">
        {/* Thread List */}
        <div className="min-w-0 lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[55vh] lg:max-h-[75vh]">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 font-display text-sm font-semibold">
            Conversations ({threads.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {threads.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No customer conversations yet.</p>
            ) : (
              threads.map((t) => {
                const selected = activeThread?.userId === t.userId;
                return (
                  <button
                    key={t.userId}
                    type="button"
                    onClick={() => setActiveThread(t)}
                    className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition-colors ${
                      selected ? 'bg-blue-50 dark:bg-blue-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <img
                      src={t.userAvatar || DEFAULT_AVATAR_URL}
                      alt={t.userName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{t.userName}</p>
                        {t.unreadByAdmin && (
                          <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                            New
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{t.lastMessage}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation */}
        <div className="min-w-0 lg:col-span-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[420px] max-h-[75vh]">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 text-center">
              Select a conversation to view messages and reply.
            </div>
          ) : (
            <>
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 min-w-0">
                <img
                  src={activeThread.userAvatar || DEFAULT_AVATAR_URL}
                  alt={activeThread.userName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{activeThread.userName}</p>
                  <p className="text-xs text-slate-500 truncate">{activeThread.userEmail}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50 dark:bg-[#070b14]">
                {messages.map((m) => {
                  const isAdminMsg = m.senderRole === 'admin';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-slate-400 mb-1 max-w-full truncate">
                        {isAdminMsg ? 'Support' : activeThread.userName} · {formatTimestamp(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-3.5 sm:px-4 py-2.5 text-sm break-words ${
                          isAdminMsg
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {error && (
                <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 text-xs text-red-600 dark:text-red-400 border-t border-red-200 dark:border-red-900 break-words">
                  {error}
                </div>
              )}

              <form
                onSubmit={handleSendReply}
                className="p-3 sm:p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply..."
                  className="min-w-0 flex-1 min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="shrink-0 min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
