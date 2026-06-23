import WebSocket from 'ws';
import { InputEvent } from '../types';

/**
 * Handles capturing and sending input events to the host
 */
export class InputHandler {
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private eventQueue: InputEvent[] = [];

  constructor(private hostUrl: string) {}

  /**
   * Connect to the host server
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.hostUrl);

        this.ws.on('open', () => {
          this.isConnected = true;
          console.log('Connected to host');
          
          // Send queued events if any
          while (this.eventQueue.length > 0) {
            const event = this.eventQueue.shift();
            if (event && this.ws) {
              this.ws.send(JSON.stringify(event));
            }
          }
          resolve();
        });

        this.ws.on('error', (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        });

        this.ws.on('close', () => {
          this.isConnected = false;
          console.log('Disconnected from host');
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send an input event to the host
   */
  sendInput(event: InputEvent): void {
    const message = JSON.stringify(event);

    if (this.isConnected && this.ws) {
      this.ws.send(message);
    } else {
      // Queue event if not connected
      this.eventQueue.push(event);
    }
  }

  /**
   * Capture keyboard events
   */
  captureKeyboard(): void {
    if (typeof globalThis === 'undefined' || !(globalThis as any).window) return;

    const win = (globalThis as any).window;
    win.addEventListener('keydown', (e: any) => {
      this.sendInput({
        type: 'keydown',
        key: e.key,
        code: e.code,
        timestamp: Date.now(),
      });
    });

    win.addEventListener('keyup', (e: any) => {
      this.sendInput({
        type: 'keyup',
        key: e.key,
        code: e.code,
        timestamp: Date.now(),
      });
    });
  }

  /**
   * Capture mouse events
   */
  captureMouse(): void {
    if (typeof globalThis === 'undefined' || !(globalThis as any).window) return;

    const win = (globalThis as any).window;
    win.addEventListener('mousemove', (e: any) => {
      this.sendInput({
        type: 'mousemove',
        x: e.clientX,
        y: e.clientY,
        timestamp: Date.now(),
      });
    });

    win.addEventListener('mousedown', (e: any) => {
      this.sendInput({
        type: 'mousedown',
        x: e.clientX,
        y: e.clientY,
        button: e.button,
        timestamp: Date.now(),
      });
    });

    win.addEventListener('mouseup', (e: any) => {
      this.sendInput({
        type: 'mouseup',
        x: e.clientX,
        y: e.clientY,
        button: e.button,
        timestamp: Date.now(),
      });
    });

    win.addEventListener('click', (e: any) => {
      this.sendInput({
        type: 'click',
        x: e.clientX,
        y: e.clientY,
        button: e.button,
        timestamp: Date.now(),
      });
    });
  }

  /**
   * Disconnect from the host
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }
}
