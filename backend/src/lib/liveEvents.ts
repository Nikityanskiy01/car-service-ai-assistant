import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { getRedis } from './redis.js';
import { logger } from './logger.js';

const CHANNEL = 'manager-live';
const SOURCE = randomUUID();
const local = new EventEmitter();
local.setMaxListeners(50);

export type ManagerLiveEvent = {
  type: string;
  at?: number;
  requestId?: string;
  source?: string;
};

function parsePayload(payload: string) {
  try {
    return JSON.parse(payload) as ManagerLiveEvent;
  } catch {
    return null;
  }
}

export function publishManagerEvent(event: ManagerLiveEvent) {
  const payload = JSON.stringify({ ...event, at: event.at || Date.now(), source: SOURCE });
  local.emit('event', payload);
  const redis = getRedis();
  if (redis) {
    void redis.publish(CHANNEL, payload).catch((err: unknown) => {
      logger.warn({ err }, 'manager live publish failed');
    });
  }
}

export function subscribeManagerEvents(onEvent: (payload: string) => void) {
  const fromLocal = (payload: string) => onEvent(payload);
  local.on('event', fromLocal);

  const redis = getRedis();
  let sub: ReturnType<NonNullable<typeof redis>['duplicate']> | null = null;
  if (redis) {
    sub = redis.duplicate();
    sub.on('message', (_channel: string, message: string) => {
      const parsed = parsePayload(message);
      if (parsed?.source === SOURCE) return;
      onEvent(message);
    });
    void sub.subscribe(CHANNEL).catch((err: unknown) => {
      logger.warn({ err }, 'manager live subscribe failed');
    });
  }

  return () => {
    local.off('event', fromLocal);
    if (sub) {
      try {
        sub.disconnect();
      } catch {
        /* ignore */
      }
    }
  };
}
