/**
 * Input types that can be sent from clients to the host
 */
export interface InputEvent {
  type: 'keydown' | 'keyup' | 'mousemove' | 'mousedown' | 'mouseup' | 'click';
  key?: string;
  code?: string;
  x?: number;
  y?: number;
  button?: number;
  timestamp: number;
}

/**
 * Configuration for the host application
 */
export interface HostConfig {
  port: number;
  signalingPort: number;
  dfPath: string;
}

/**
 * Configuration for the client application
 */
export interface ClientConfig {
  hostUrl: string;
  signalingPort: number;
}

/**
 * Message types for WebSocket communication
 */
export type WSMessage = 
  | { type: 'input'; data: InputEvent }
  | { type: 'peer-join'; clientId: string }
  | { type: 'peer-leave'; clientId: string }
  | { type: 'offer'; clientId: string; offer: RTCSessionDescriptionInit }
  | { type: 'answer'; clientId: string; answer: RTCSessionDescriptionInit }
  | { type: 'ice-candidate'; clientId: string; candidate: RTCIceCandidateInit }
  | { type: 'video-stream'; streamId: string };
