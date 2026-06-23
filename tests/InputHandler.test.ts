import { InputHandler } from '../src/client/InputHandler';
import { InputEvent } from '../src/types';

// Mock WebSocket for testing
class MockWebSocket {
  public onopen: (() => void) | null = null;
  public onclose: (() => void) | null = null;
  public onerror: ((error: any) => void) | null = null;
  public onmessage: ((event: any) => void) | null = null;
  public readyState: number = 1; // OPEN
  
  constructor(public url: string) {}
  
  send(data: string): void {
    // Mock send
  }
  
  close(): void {
    this.readyState = 3; // CLOSED
    if (this.onclose) {
      this.onclose();
    }
  }
}

describe('InputHandler', () => {
  let inputHandler: InputHandler;
  const testUrl = 'ws://localhost:8080';

  beforeEach(() => {
    // Mock WebSocket globally
    (global as any).WebSocket = MockWebSocket;
    inputHandler = new InputHandler(testUrl);
  });

  afterEach(() => {
    inputHandler.disconnect();
  });

  describe('constructor', () => {
    it('should create an instance with the given URL', () => {
      expect(inputHandler).toBeDefined();
    });
  });

  describe('sendInput', () => {
    it('should queue input events when not connected', () => {
      const event: InputEvent = {
        type: 'keydown',
        key: 'a',
        code: 'KeyA',
        timestamp: Date.now(),
      };

      inputHandler.sendInput(event);
      
      // Event should be queued since not connected
      expect((inputHandler as any).eventQueue.length).toBe(1);
    });

    it('should send input events when connected', (done) => {
      const event: InputEvent = {
        type: 'keydown',
        key: 'Enter',
        code: 'Enter',
        timestamp: Date.now(),
      };

      // Simulate connection
      (inputHandler as any).isConnected = true;
      (inputHandler as any).ws = new MockWebSocket(testUrl);
      
      // Should not throw
      expect(() => inputHandler.sendInput(event)).not.toThrow();
      done();
    });

    it('should handle different input event types', () => {
      const events: InputEvent[] = [
        { type: 'keydown', key: 'a', code: 'KeyA', timestamp: Date.now() },
        { type: 'keyup', key: 'a', code: 'KeyA', timestamp: Date.now() },
        { type: 'mousemove', x: 100, y: 200, timestamp: Date.now() },
        { type: 'mousedown', x: 100, y: 200, button: 0, timestamp: Date.now() },
        { type: 'mouseup', x: 100, y: 200, button: 0, timestamp: Date.now() },
        { type: 'click', x: 100, y: 200, button: 0, timestamp: Date.now() },
      ];

      events.forEach(event => {
        expect(() => inputHandler.sendInput(event)).not.toThrow();
      });
    });
  });

  describe('disconnect', () => {
    it('should close the WebSocket connection', () => {
      (inputHandler as any).isConnected = true;
      (inputHandler as any).ws = new MockWebSocket(testUrl);
      
      inputHandler.disconnect();
      
      expect((inputHandler as any).ws).toBeNull();
      expect((inputHandler as any).isConnected).toBe(false);
    });

    it('should handle disconnect when not connected', () => {
      expect(() => inputHandler.disconnect()).not.toThrow();
    });
  });

  describe('event queue management', () => {
    it('should maintain FIFO order for queued events', () => {
      const event1: InputEvent = {
        type: 'keydown',
        key: 'a',
        code: 'KeyA',
        timestamp: 1000,
      };
      const event2: InputEvent = {
        type: 'keydown',
        key: 'b',
        code: 'KeyB',
        timestamp: 2000,
      };

      inputHandler.sendInput(event1);
      inputHandler.sendInput(event2);
      
      const queue = (inputHandler as any).eventQueue;
      expect(queue[0].timestamp).toBe(1000);
      expect(queue[1].timestamp).toBe(2000);
    });
  });
});
