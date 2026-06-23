import WebSocket, { WebSocketServer } from 'ws';
import { IncomingMessage } from 'http';
import { InputEvent } from '../types';

interface Client {
  id: string;
  ws: WebSocket;
  connectedAt: Date;
}

/**
 * Signaling server for WebRTC connection establishment
 * This is a simple server that helps peers connect to each other
 */
export class SignalingServer {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Client> = new Map();
  private port: number;

  constructor(port: number = 8080) {
    this.port = port;
  }

  /**
   * Start the signaling server
   */
  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wss = new WebSocketServer({ port: this.port });

        this.wss.on('listening', () => {
          console.log(`Signaling server started on port ${this.port}`);
          resolve();
        });

        this.wss.on('error', (error) => {
          console.error('Signaling server error:', error);
          reject(error);
        });

        this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
          this.handleConnection(ws, request);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle new WebSocket connections
   */
  private handleConnection(ws: WebSocket, request: IncomingMessage): void {
    // Generate client ID from URL query or random
    const url = new URL(request.url || '', `http://localhost:${this.port}`);
    const clientId = url.searchParams.get('id') || this.generateClientId();

    const client: Client = {
      id: clientId,
      ws,
      connectedAt: new Date(),
    };

    this.clients.set(clientId, client);
    console.log(`Client connected: ${clientId}`);

    // Send client their ID
    ws.send(JSON.stringify({ type: 'connected', clientId }));

    // Notify other clients
    this.broadcast({
      type: 'peer-join',
      clientId,
    }, clientId);

    // Handle messages
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(clientId, message);
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    });

    // Handle disconnection
    ws.on('close', () => {
      this.handleDisconnection(clientId);
    });

    ws.on('error', (error) => {
      console.error(`Client ${clientId} error:`, error);
    });
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(clientId: string, message: any): void {
    console.log(`Message from ${clientId}:`, message.type);

    switch (message.type) {
      case 'offer':
      case 'answer':
      case 'ice-candidate':
        // Forward signaling messages to target client
        if (message.targetClientId) {
          this.sendToClient(message.targetClientId, message);
        } else {
          // Broadcast to all other clients
          this.broadcast(message, clientId);
        }
        break;

      default:
        console.log('Unknown message type:', message.type);
    }
  }

  /**
   * Handle client disconnection
   */
  private handleDisconnection(clientId: string): void {
    this.clients.delete(clientId);
    console.log(`Client disconnected: ${clientId}`);

    // Notify other clients
    this.broadcast({
      type: 'peer-leave',
      clientId,
    });
  }

  /**
   * Send message to a specific client
   */
  private sendToClient(clientId: string, message: any): void {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Broadcast message to all clients except sender
   */
  private broadcast(message: any, excludeClientId?: string): void {
    const messageStr = JSON.stringify(message);
    
    this.clients.forEach((client) => {
      if (client.id !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageStr);
      }
    });
  }

  /**
   * Generate a random client ID
   */
  private generateClientId(): string {
    return `client_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Get list of connected clients
   */
  getConnectedClients(): string[] {
    return Array.from(this.clients.keys());
  }

  /**
   * Get client count
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Stop the signaling server
   */
  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.wss) {
        resolve();
        return;
      }

      // Close all client connections
      this.clients.forEach((client) => {
        client.ws.close();
      });
      this.clients.clear();

      this.wss.close((err) => {
        if (err) {
          reject(err);
        } else {
          console.log('Signaling server stopped');
          resolve();
        }
      });
    });
  }
}
