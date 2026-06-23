/**
 * Client application entry point
 * 
 * This is the application that runs on the second PC.
 * It receives the video stream from the host via WebRTC,
 * captures local input events, and sends them to the host.
 */

import { InputHandler } from './InputHandler';
import { VideoStreamHandler } from './VideoStreamHandler';
import WebSocket from 'ws';

interface ClientOptions {
  hostUrl: string;
  signalingUrl: string;
  autoConnect: boolean;
}

export class DFClient {
  private inputHandler: InputHandler;
  private videoStream: VideoStreamHandler;
  private signalingWs: WebSocket | null = null;
  private options: ClientOptions;
  private clientId: string | null = null;

  constructor(options: Partial<ClientOptions> = {}) {
    this.options = {
      hostUrl: options.hostUrl ?? 'ws://localhost:8081',
      signalingUrl: options.signalingUrl ?? 'ws://localhost:8080',
      autoConnect: options.autoConnect ?? false,
    };

    this.inputHandler = new InputHandler(this.options.hostUrl);
    this.videoStream = new VideoStreamHandler(false); // Client is not initiator
  }

  /**
   * Connect to the host and start receiving video
   */
  async connect(): Promise<void> {
    console.log('Connecting to DF Host...');

    // Connect to input server
    await this.inputHandler.connect();
    console.log('Connected to input server');

    // Connect to signaling server for WebRTC
    await this.connectToSignaling();
    console.log('Connected to signaling server');

    // Start capturing local input
    this.inputHandler.captureKeyboard();
    this.inputHandler.captureMouse();
    console.log('Input capture started');

    console.log('DF Client is ready!');
  }

  /**
   * Connect to the signaling server and establish WebRTC connection
   */
  private async connectToSignaling(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.signalingWs = new WebSocket(this.options.signalingUrl);

        this.signalingWs.on('open', () => {
          console.log('Connected to signaling server');
          resolve();
        });

        this.signalingWs.on('message', (data) => {
          try {
            const message = JSON.parse(data.toString());
            this.handleSignalingMessage(message);
          } catch (error) {
            console.error('Error parsing signaling message:', error);
          }
        });

        this.signalingWs.on('close', () => {
          console.log('Disconnected from signaling server');
        });

        this.signalingWs.on('error', (error) => {
          console.error('Signaling error:', error);
          reject(error);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle incoming signaling messages
   */
  private handleSignalingMessage(message: any): void {
    switch (message.type) {
      case 'connected':
        this.clientId = message.clientId;
        console.log(`Assigned client ID: ${this.clientId}`);
        break;

      case 'peer-join':
        console.log(`Peer joined: ${message.clientId}`);
        break;

      case 'peer-leave':
        console.log(`Peer left: ${message.clientId}`);
        break;

      case 'offer':
        // Host sent an offer, we need to respond with an answer
        this.handleOffer(message.offer);
        break;

      case 'answer':
        // Not expected for client
        break;

      case 'ice-candidate':
        // Forward ICE candidate to WebRTC peer
        if (this.videoStream) {
          this.videoStream.sendSignal(message.candidate);
        }
        break;

      default:
        console.log('Unknown signaling message type:', message.type);
    }
  }

  /**
   * Handle WebRTC offer from host
   */
  private async handleOffer(offer: RTCSessionDescriptionInit): Promise<void> {
    try {
      await this.videoStream.initialize(
        this.options.signalingUrl,
        this.clientId || '',
        (data) => this.sendSignal({ type: 'answer', answer: data }),
        (stream) => this.handleVideoStream(stream)
      );

      // Send the offer to WebRTC peer
      this.videoStream.sendSignal(offer);
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }

  /**
   * Handle incoming video stream
   */
  private handleVideoStream(stream: MediaStream): void {
    console.log('Received video stream from host');
    
    // In a browser environment, attach to a video element
    if (typeof document !== 'undefined') {
      const videoElement = document.createElement('video');
      videoElement.srcObject = stream;
      videoElement.autoplay = true;
      videoElement.playsInline = true;
      
      // You would typically append this to the DOM
      // document.body.appendChild(videoElement);
      
      console.log('Video stream attached to element');
    }
  }

  /**
   * Send signaling message to server
   */
  private sendSignal(data: any): void {
    if (this.signalingWs && this.signalingWs.readyState === WebSocket.OPEN) {
      this.signalingWs.send(JSON.stringify(data));
    }
  }

  /**
   * Disconnect from the host
   */
  disconnect(): void {
    console.log('Disconnecting from DF Host...');

    this.inputHandler.disconnect();
    
    if (this.videoStream) {
      this.videoStream.close();
    }

    if (this.signalingWs) {
      this.signalingWs.close();
      this.signalingWs = null;
    }

    console.log('Disconnected');
  }
}

// Export individual components for advanced usage
export { InputHandler, VideoStreamHandler };
export type { ClientOptions };
