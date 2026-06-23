import Peer from 'simple-peer';

/**
 * Handles WebRTC video streaming from host to client
 */
export class VideoStreamHandler {
  private peer: Peer.Instance | null = null;
  private videoElement: HTMLVideoElement | null = null;

  constructor(private isInitiator: boolean = false) {}

  /**
   * Initialize the WebRTC connection
   */
  async initialize(
    signalServerUrl: string,
    clientId: string,
    onSignal: (data: any) => void,
    onStream: (stream: MediaStream) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.peer = new Peer({
          initiator: this.isInitiator,
          stream: this.isInitiator ? undefined : undefined,
          trickle: true,
          config: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
            ],
          },
        });

        // Handle incoming stream (client side)
        if (!this.isInitiator) {
          this.peer.on('stream', (stream) => {
            console.log('Received video stream');
            onStream(stream);
            resolve();
          });
        } else {
          // Host is ready
          resolve();
        }

        // Handle signaling data
        this.peer.on('signal', (data) => {
          onSignal(data);
        });

        this.peer.on('error', (err) => {
          console.error('WebRTC error:', err);
          reject(err);
        });

        this.peer.on('close', () => {
          console.log('WebRTC connection closed');
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send signaling data to peer
   */
  sendSignal(data: any): void {
    if (this.peer) {
      this.peer.signal(data);
    }
  }

  /**
   * Set local media stream (for host)
   */
  setLocalStream(stream: MediaStream): void {
    if (this.peer && this.isInitiator) {
      this.peer.addStream(stream);
    }
  }

  /**
   * Attach video element for display (for client)
   */
  attachVideoElement(videoElement: HTMLVideoElement): void {
    this.videoElement = videoElement;
    videoElement.autoplay = true;
    videoElement.playsInline = true;
  }

  /**
   * Close the WebRTC connection
   */
  close(): void {
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }
}
