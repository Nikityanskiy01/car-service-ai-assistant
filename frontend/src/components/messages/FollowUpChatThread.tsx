import { useCallback, useEffect, useRef, useState } from 'react';
import type { FollowUpMessage } from '../../api/dashboard';
import { EmptyState } from '../ui/EmptyState';
import { FollowUpMessageBubble } from './FollowUpMessageBubble';
import { dayKey, messageAuthorKey } from './messengerUtils';

type Props = {
  messages: FollowUpMessage[];
  viewerRole?: 'CLIENT' | 'MANAGER' | 'ADMINISTRATOR';
  emptyTitle?: string;
  emptyDescription?: string;
  layout?: 'card' | 'messenger';
  scrollKey?: string;
};

const NEAR_BOTTOM_PX = 96;

function formatDayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const key = dayKey(date);
  if (key === dayKey(today)) return 'Сегодня';
  if (key === dayKey(yesterday)) return 'Вчера';

  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  });
}

export function FollowUpChatThread({
  messages,
  viewerRole = 'CLIENT',
  emptyTitle = 'Сообщений пока нет',
  emptyDescription = 'Напишите первое сообщение — ответ появится здесь.',
  layout = 'card',
  scrollKey,
}: Props) {
  const chatRef = useRef<HTMLElement>(null);
  const nearBottomRef = useRef(true);
  const prevCountRef = useRef(messages.length);
  const [showJump, setShowJump] = useState(false);

  const syncNearBottom = useCallback(() => {
    const el = chatRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottomRef.current) setShowJump(false);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = chatRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setShowJump(false);
  }, []);

  useEffect(() => {
    const el = chatRef.current;
    if (!el) return;

    const grew = messages.length > prevCountRef.current;
    prevCountRef.current = messages.length;

    if (!messages.length) return;

    if (nearBottomRef.current) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
      return;
    }

    if (grew) setShowJump(true);
  }, [messages]);

  useEffect(() => {
    const el = chatRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
      nearBottomRef.current = true;
      setShowJump(false);
    });
  }, [scrollKey]);

  let lastDay = '';

  const threadClass =
    layout === 'messenger'
      ? 'messenger-thread consultation-chat follow-up-chat-thread'
      : 'consultation-chat follow-up-chat-thread';

  return (
    <div className={`messenger-thread-wrap${layout === 'messenger' ? ' is-messenger' : ''}`}>
      <section
        ref={chatRef}
        className={threadClass}
        aria-label="Переписка"
        onScroll={syncNearBottom}
      >
        {messages.length === 0 ? (
          <div className="follow-up-chat-empty">
            <EmptyState title={emptyTitle} description={emptyDescription} />
          </div>
        ) : (
          messages.map((message, index) => {
            const key = dayKey(new Date(message.createdAt));
            const showDay = key !== lastDay;
            lastDay = key;

            const prev = index > 0 ? messages[index - 1] : null;
            const prevDay = prev ? dayKey(new Date(prev.createdAt)) : '';
            const sameDayAsPrev = prev && prevDay === key;
            const groupedWithPrevious =
              Boolean(sameDayAsPrev) &&
              messageAuthorKey(prev!) === messageAuthorKey(message);

            const next = index < messages.length - 1 ? messages[index + 1] : null;
            const nextDay = next ? dayKey(new Date(next.createdAt)) : '';
            const sameDayAsNext = next && nextDay === key;
            const groupedWithNext =
              Boolean(sameDayAsNext) &&
              messageAuthorKey(next!) === messageAuthorKey(message);
            const isGroupTail = !groupedWithNext;

            return (
              <div key={message.id} className="follow-up-chat-item">
                {showDay ? (
                  <div className="follow-up-day-sep" role="separator">
                    <span>{formatDayLabel(message.createdAt)}</span>
                  </div>
                ) : null}
                <FollowUpMessageBubble
                  message={message}
                  viewerRole={viewerRole}
                  groupedWithPrevious={groupedWithPrevious}
                  isGroupTail={isGroupTail}
                />
              </div>
            );
          })
        )}
      </section>
      {showJump ? (
        <button
          type="button"
          className="messenger-jump-new"
          onClick={() => scrollToBottom('smooth')}
        >
          Новые сообщения
        </button>
      ) : null}
    </div>
  );
}