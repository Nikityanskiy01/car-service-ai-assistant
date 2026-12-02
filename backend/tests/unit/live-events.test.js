import { publishManagerEvent, subscribeManagerEvents } from '../../src/lib/liveEvents.js';

describe('manager live events', () => {
  it('delivers a published event to local subscribers', async () => {
    const received = [];
    const stop = subscribeManagerEvents((payload) => received.push(payload));
    publishManagerEvent({ type: 'request.updated', requestId: 'abc' });
    await new Promise((resolve) => setImmediate(resolve));
    stop();
    expect(received.length).toBe(1);
    const parsed = JSON.parse(received[0]);
    expect(parsed.type).toBe('request.updated');
    expect(parsed.requestId).toBe('abc');
    expect(parsed.at).toBeGreaterThan(0);
  });
});
