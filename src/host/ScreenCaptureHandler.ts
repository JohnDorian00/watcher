import Peer from 'simple-peer';

/**
 * Handles screen capture and WebRTC streaming for the host
 */
export class ScreenCaptureHandler {
  private peer: Peer.Instance | null = null;
  private stream: MediaStream | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private isCapturing: boolean = false;
  private captureInterval: NodeJS.Timeout | null = null;

  constructor() {}

  /**
   * Initialize screen capture using getDisplayMedia API
   * Note: This requires a browser environment or Electron
   */
  async initializeScreenCapture(): Promise<MediaStream> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      throw new Error('Screen capture requires a browser environment');
    }

    try {
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 60 },
        },
        audio: true,
      });

      return this.stream;
    } catch (error) {
      console.error('Failed to capture screen:', error);
      throw error;
    }
  }

  /**
   * Alternative: Capture from a specific window using canvas
   * This would require native integration for actual DF window capture
   */
  async initializeCanvasCapture(
    width: number,
    height: number,
    fps: number = 30
  ): Promise<void> {
    if (typeof document === 'undefined') {
      throw new Error('Canvas capture requires a browser environment');
    }

    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');

    if (!this.ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Create stream from canvas
    this.stream = this.canvas.captureStream(fps);
  }

  /**
   * Update canvas with new frame (for manual capture)
   */
  updateFrame(imageData: ImageData | HTMLImageElement): void {
    if (!this.ctx || !this.canvas) return;

    if (imageData instanceof ImageData) {
      this.ctx.putImageData(imageData, 0, 0);
    } else {
      this.ctx.drawImage(imageData, 0, 0, this.canvas.width, this.canvas.height);
    }
  }

  /**
   * Initialize WebRTC peer connection as initiator (host)
   */
  initializePeerConnection(
    onSignal: (data: any) => void,
    onClientConnected: () => void
  ): void {
    if (!this.stream) {
      throw new Error('Must initialize screen capture before peer connection');
    }

    this.peer = new Peer({
      initiator: true,
      stream: this.stream,
      trickle: true,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });

    this.peer.on('signal', (data) => {
      onSignal(data);
    });

    this.peer.on('connect', () => {
      console.log('Client connected to WebRTC stream');
      onClientConnected();
    });

    this.peer.on('error', (err) => {
      console.error('WebRTC error:', err);
    });

    this.peer.on('close', () => {
      console.log('WebRTC connection closed');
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
   * Start capturing at regular intervals (for canvas mode)
   */
  startCapturing(intervalMs: number = 33): void {
    if (this.isCapturing) return;

    this.isCapturing = true;
    
    // ~30 FPS by default
    this.captureInterval = setInterval(() => {
      // In a real implementation, this would capture the DF window
      // For now, this is a placeholder
      if (this.canvas && this.ctx) {
        // Frame captured via canvas
      }
    }, intervalMs);
  }

  /**
   * Stop capturing
   */
  stopCapturing(): void {
    if (this.captureInterval) {
      clearInterval(this.captureInterval);
      this.captureInterval = null;
    }
    this.isCapturing = false;
  }

  /**
   * Get the current media stream
   */
  getStream(): MediaStream | null {
    return this.stream;
  }

  /**
   * Close all resources
   */
  close(): void {
    this.stopCapturing();

    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    this.canvas = null;
    this.ctx = null;
  }
}
