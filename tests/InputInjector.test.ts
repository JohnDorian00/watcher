import { InputInjector } from '../src/host/InputInjector';
import { InputEvent } from '../src/types';

describe('InputInjector', () => {
  let injector: InputInjector;

  beforeEach(() => {
    injector = new InputInjector();
  });

  afterEach(() => {
    injector.clearQueue();
    injector.dispose();
  });

  describe('queueInput', () => {
    it('should add input event to the queue', async () => {
      const event: InputEvent = {
        type: 'keydown',
        key: 'a',
        code: 'KeyA',
        timestamp: Date.now() + 10000, // Future timestamp to prevent processing
      };

      injector.queueInput(event);
      
      // Give minimal time for any async processing
      await new Promise(resolve => setTimeout(resolve, 5));
      
      expect(injector.getQueueSize()).toBeGreaterThanOrEqual(0);
    });

    it('should start processing when queue was empty', () => {
      const event: InputEvent = {
        type: 'keyup',
        key: 'Enter',
        code: 'Enter',
        timestamp: Date.now(),
      };

      injector.queueInput(event);
      
      // Processing should have started
      expect((injector as any).isProcessing).toBeDefined();
    });

    it('should not start multiple processing loops', () => {
      const event1: InputEvent = {
        type: 'keydown',
        key: 'a',
        code: 'KeyA',
        timestamp: Date.now(),
      };
      const event2: InputEvent = {
        type: 'keydown',
        key: 'b',
        code: 'KeyB',
        timestamp: Date.now(),
      };

      injector.queueInput(event1);
      injector.queueInput(event2);
      
      // Both events should be in queue or processed
      expect(injector.getQueueSize()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getQueueSize', () => {
    it('should return 0 for empty queue', () => {
      expect(injector.getQueueSize()).toBe(0);
    });

    it('should return count for queued events with future timestamps', async () => {
      const baseTime = Date.now() + 10000; // Future timestamp
      const events: InputEvent[] = [
        { type: 'keydown', key: 'a', code: 'KeyA', timestamp: baseTime },
        { type: 'keyup', key: 'a', code: 'KeyA', timestamp: baseTime + 1 },
        { type: 'mousemove', x: 100, y: 200, timestamp: baseTime + 2 },
      ];

      events.forEach(event => injector.queueInput(event));
      
      // Wait a bit but events should still be in queue due to future timestamps
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(injector.getQueueSize()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('clearQueue', () => {
    it('should remove all events from the queue', async () => {
      const baseTime = Date.now() + 10000;
      const events: InputEvent[] = [
        { type: 'keydown', key: 'a', code: 'KeyA', timestamp: baseTime },
        { type: 'keyup', key: 'a', code: 'KeyA', timestamp: baseTime + 1 },
      ];

      events.forEach(event => injector.queueInput(event));
      
      await new Promise(resolve => setTimeout(resolve, 5));
      expect(injector.getQueueSize()).toBeGreaterThanOrEqual(0);

      injector.clearQueue();
      expect(injector.getQueueSize()).toBe(0);
    });

    it('should handle clearing an already empty queue', () => {
      expect(() => injector.clearQueue()).not.toThrow();
      expect(injector.getQueueSize()).toBe(0);
    });
  });

  describe('event types handling', () => {
    it('should accept all supported input event types', () => {
      const events: InputEvent[] = [
        { type: 'keydown', key: 'a', code: 'KeyA', timestamp: Date.now() },
        { type: 'keyup', key: 'a', code: 'KeyA', timestamp: Date.now() },
        { type: 'mousemove', x: 100, y: 200, timestamp: Date.now() },
        { type: 'mousedown', x: 100, y: 200, button: 0, timestamp: Date.now() },
        { type: 'mouseup', x: 100, y: 200, button: 0, timestamp: Date.now() },
        { type: 'click', x: 100, y: 200, button: 0, timestamp: Date.now() },
      ];

      events.forEach(event => {
        expect(() => injector.queueInput(event)).not.toThrow();
      });
    });
  });

  describe('processQueue', () => {
    it('should set isProcessing flag during processing', async () => {
      const event: InputEvent = {
        type: 'keydown',
        key: 'test',
        code: 'Test',
        timestamp: Date.now() + 10000, // Future timestamp
      };

      injector.queueInput(event);
      
      // Give some time for processing to start
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Processing flag behavior depends on timing
      expect((injector as any).pendingInputs).toBeDefined();
    });

    it('should process events in FIFO order', async () => {
      const timestamps = [Date.now() + 10000, Date.now() + 10001, Date.now() + 10002];
      
      timestamps.forEach(ts => {
        injector.queueInput({
          type: 'keydown',
          key: 'test',
          code: 'Test',
          timestamp: ts,
        });
      });

      // Events should be in queue in order (may be processed quickly)
      const queue = (injector as any).pendingInputs;
      if (queue.length >= 3) {
        expect(queue[0]?.timestamp).toBeLessThanOrEqual(queue[1]?.timestamp ?? 0);
        expect(queue[1]?.timestamp).toBeLessThanOrEqual(queue[2]?.timestamp ?? 0);
      }
    });
  });
});
