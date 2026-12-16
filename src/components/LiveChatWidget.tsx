import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_AVATAR_URL } from '../constants/defaults';
import { useAuth } from '../context/AuthContext';
import { useChatWidget } from '../context/ChatContext';
import { formatTimestamp, generateId } from '../lib/crypto';
import { db } from '../lib/firebase';
import { type ChatMessage, type MessageThread } from '../types/banking';

export function LiveChatWidget() {
  const { user, profile, authReady } = useAuth();
  const { chatOpen, toggleChat, closeChat } = useChatWidget();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [thread, setThread] = useState<MessageThread | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;

    const threadRef = doc(db, 'messages', user.uid);
    const unsubThread = onSnapshot(
      threadRef,
      (snap) => {
        if (snap.exists()) {
          setThread(snap.data() as MessageThread);
        } else {
          setThread(null);
        }
        setError('');
      },
      (err) => {
        console.error('Support thread subscription error:', err);
        setError('Unable to load support status right now.');
      },
    );

    const itemsPath = `messages/${user.uid}/items`;
    const q = query(collection(db, itemsPath), orderBy('createdAt', 'asc'), limit(100));
    const unsubItems = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => list.push(d.data() as ChatMessage));
        setMessages(list);
      },
      (err) => {
        console.error('Support messages subscription error:', err);
        setError('Unable to sync messages right now. Please try again.');
      },
    );

    return () => {
      unsubThread();
      unsubItems();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (chatOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (user && thread?.unreadByUser) {
        void updateDoc(doc(db, 'messages', user.uid), {
          unreadByUser: false,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    }
  }, [messages.length, chatOpen, thread?.unreadByUser, user]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    const text = input.trim();
    if (!text) return;

    setSending(true);
    setError('');

    try {
      const threadRef = doc(db, 'messages', user.uid);
      const threadSnap = await getDoc(threadRef);
      const batch = writeBatch(db);
      const msgId = generateId('msg');
      const msgRef = doc(db, 'messages', user.uid, 'items', msgId);

      const safeName = (profile.fullName || user.displayName || 'Swift Bank User').trim().slice(0, 100);
      const safeEmail = (profile.email || user.email || 'user@swiftbank.demo').trim().slice(0, 150);
      const safeAvatar = (profile.avatarUrl || '').slice(0, 500);

      if (!threadSnap.exists()) {
        batch.set(threadRef, {
          userId: user.uid,
          userName: safeName,
          userEmail: safeEmail,
          userAvatar: safeAvatar,
          lastMessage: text.slice(0, 500),
          lastSenderRole: 'user',
          unreadByAdmin: true,
          unreadByUser: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(threadRef, {
          userName: safeName,
          userAvatar: safeAvatar,
          lastMessage: text.slice(0, 500),
          lastSenderRole: 'user',
          unreadByAdmin: true,
          unreadByUser: false,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        id: msgId,
        senderId: user.uid,
        senderRole: 'user',
        senderName: safeName,
        text: text.slice(0, 2000),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setInput('');
    } catch (err) {
      console.error('Support send failed:', err);
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  if (!user || !profile) return null;

  return (
    <div className="fixed bottom-20 right-3 sm:right-4 lg:bottom-6 lg:right-6 z-40 max-w-[calc(100vw-1.5rem)]">
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="mb-3 w-[calc(100vw-1.5rem)] sm:w-96 max-w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[70vh]"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <img
                  src={profile.avatarUrl || DEFAULT_AVATAR_URL}
                  alt="Support"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover bg-slate-800"
                />
                <div>
                  <p className="text-sm font-semibold leading-tight">Swift Bank Support</p>
                  <p className="text-xs text-slate-400">Available 24/7</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeChat}
                aria-label="Close live chat"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-[#070b14] min-h-[260px]">
              {messages.length === 0 ? (
                <div className="text-center py-8 px-4">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Welcome to Swift Bank Support
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Send us a message anytime. Our team replies right here in real time.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.senderRole === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1 px-1">
                        {isUser ? 'You' : msg.senderName || 'Support Agent'} · {formatTimestamp(msg.createdAt)}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words ${
                          isUser
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {error && (
              <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 text-xs text-red-600 dark:text-red-400 border-t border-red-200 dark:border-red-900">
                {error}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={handleSend}
              className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write a message..."
                maxLength={2000}
                className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="min-h-[42px] min-w-[42px] shrink-0 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Launcher */}
      <button
        type="button"
        onClick={toggleChat}
        aria-label="Toggle support chat"
        className="relative ml-auto w-13 h-13 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center transition-transform active:scale-95"
      >
        {chatOpen ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
        {thread?.unreadByUser && !chatOpen && (
          <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-950" />
        )}
      </button>
    </div>
  );
}
