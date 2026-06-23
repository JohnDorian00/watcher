/**
 * Host application entry point
 * 
 * This is the main application that runs on the PC hosting Dwarf Fortress.
 * It captures the game screen, streams it to clients via WebRTC,
 * and receives input events from remote clients.
 */

import { SignalingServer } from '../signaling/SignalingServer';
import { InputInjector } from './InputInjector';
import { ScreenCaptureHandler } from './ScreenCaptureHandler';
import WebSocket from 'ws';

interface HostOptions {
  signalingPort: number;
  inputPort: number;
  videoWidth: number;
  videoHeight: number;
  fps: number;
}

export class DFHost {
  private signalingServer: SignalingServer;
  private inputInjector: InputInjector;
  private screenCapture: ScreenCaptureHandler;
  private inputServer: WebSocket.Server | null = null;
  private options: HostOptions;

  constructor(options: Partial<HostOptions> = {}) {
    this.options = {
      signalingPort: options.signalingPort ?? 8080,
      inputPort: options.inputPort ?? 8081,
      videoWidth: options.videoWidth ?? 1920,
      videoHeight: options.videoHeight ?? 1080,
      fps: options.fps ?? 30,
    };

    this.signalingServer = new SignalingServer(this.options.signalingPort);
    this.inputInjector = new InputInjector();
    this.screenCapture = new ScreenCaptureHandler();
  }

  /**
   * Start the host application
   */
  async start(): Promise<void> {
    console.log('Starting DF Host...');

    // Start signaling server for WebRTC
    await this.signalingServer.start();
    console.log(`Signaling server started on port ${this.options.signalingPort}`);

    // Start input server
    await this.startInputServer();
    console.log(`Input server started on port ${this.options.inputPort}`);

    // Initialize screen capture (requires browser/Electron environment)
    try {
      await this.screenCapture.initializeCanvasCapture(
        this.options.videoWidth,
        this.options.videoHeight,
        this.options.fps
      );
      
      this.screenCapture.initializePeerConnection(
        (data) => this.handleSignalData(data),
        () => console.log('Client connected to video stream')
      );

      this.screenCapture.startCapturing(Math.floor(1000 / this.options.fps));
      console.log('Screen capture initialized');
    } catch (error) {
      console.warn('Screen capture initialization failed (expected in Node.js without Electron):', error);
      console.log('Note: For actual screen capture, run this in an Electron environment');
    }

    console.log('DF Host is ready! Clients can connect.');
  }

  /**
   * Start the WebSocket server for receiving input events
   */
  private async startInputServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.inputServer = new WebSocket.Server({ port: this.options.inputPort });

        this.inputServer.on('listening', () => {
          resolve();
        });

        this.inputServer.on('error', (error) => {
          reject(error);
        });

        this.inputServer.on('connection', (ws) => {
          console.log('Client connected for input');

          ws.on('message', (data) => {
            try {
              const event = JSON.parse(data.toString());
              this.inputInjector.queueInput(event);
            } catch (error) {
              console.error('Error parsing input event:', error);
            }
          });

          ws.on('close', () => {
            console.log('Client disconnected from input');
          });

          ws.on('error', (error) => {
            console.error('Input client error:', error);
          });
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle WebRTC signaling data
   */
  private handleSignalData(data: any): void {
    // In a real implementation, this would send data through the signaling server
    console.log('Signal data:', data);
  }

  /**
   * Stop the host application
   */
  async stop(): Promise<void> {
    console.log('Stopping DF Host...');

    this.screenCapture.stopCapturing();
    this.screenCapture.close();

    if (this.inputServer) {
      await new Promise<void>((resolve) => {
        this.inputServer!.close(() => resolve());
      });
    }

    await this.signalingServer.stop();

    console.log('DF Host stopped');
  }
}

// Export individual components for advanced usage
export { SignalingServer, InputInjector, ScreenCaptureHandler };
export type { HostOptions };
