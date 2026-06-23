import { SignalingServer } from '../src/signaling/SignalingServer';

describe('SignalingServer', () => {
  let server: SignalingServer;
  let testPort = 8765;

  beforeEach(() => {
    // Use random port to avoid conflicts
    testPort = Math.floor(Math.random() * 10000) + 10000;
    server = new SignalingServer(testPort);
  });

  afterEach(async () => {
    try {
      await server.stop();
    } catch (e) {
      // Ignore errors during cleanup
    }
  });

  describe('constructor', () => {
    it('should create an instance with default port', () => {
      const defaultServer = new SignalingServer();
      expect(defaultServer).toBeDefined();
    });

    it('should create an instance with custom port', () => {
      expect(server).toBeDefined();
    });
  });

  describe('start', () => {
    it('should start the server successfully', async () => {
      await expect(server.start()).resolves.not.toThrow();
    });

    it('should log server start message', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await server.start();
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining(`Signaling server started on port ${testPort}`)
      );
      
      consoleSpy.mockRestore();
    });
  });

  describe('stop', () => {
    it('should stop the server gracefully', async () => {
      await server.start();
      await expect(server.stop()).resolves.not.toThrow();
    });

    it('should handle stopping a server that was never started', async () => {
      await expect(server.stop()).resolves.not.toThrow();
    });

    it('should clear all clients on stop', async () => {
      await server.start();
      
      // Manually add a client for testing
      (server as any).clients.set('test-client', {
        id: 'test-client',
        ws: { close: jest.fn(), readyState: 1 },
        connectedAt: new Date(),
      });
      
      await server.stop();
      
      expect(server.getConnectedClients().length).toBe(0);
    });
  });

  describe('client management', () => {
    it('should track connected clients count', async () => {
      await server.start();
      
      expect(server.getClientCount()).toBe(0);
      
      // Simulate client connection
      (server as any).clients.set('client1', {
        id: 'client1',
        ws: { readyState: 1 },
        connectedAt: new Date(),
      });
      
      expect(server.getClientCount()).toBe(1);
    });

    it('should return list of connected client IDs', async () => {
      await server.start();
      
      (server as any).clients.set('client1', {
        id: 'client1',
        ws: { readyState: 1 },
        connectedAt: new Date(),
      });
      (server as any).clients.set('client2', {
        id: 'client2',
        ws: { readyState: 1 },
        connectedAt: new Date(),
      });
      
      const clients = server.getConnectedClients();
      expect(clients).toContain('client1');
      expect(clients).toContain('client2');
      expect(clients.length).toBe(2);
    });
  });

  describe('message broadcasting', () => {
    it('should broadcast to all clients except sender', async () => {
      await server.start();
      
      const mockSend1 = jest.fn();
      const mockSend2 = jest.fn();
      const mockSend3 = jest.fn();
      
      (server as any).clients.set('client1', {
        id: 'client1',
        ws: { send: mockSend1, readyState: 1 },
        connectedAt: new Date(),
      });
      (server as any).clients.set('client2', {
        id: 'client2',
        ws: { send: mockSend2, readyState: 1 },
        connectedAt: new Date(),
      });
      (server as any).clients.set('client3', {
        id: 'client3',
        ws: { send: mockSend3, readyState: 1 },
        connectedAt: new Date(),
      });
      
      const testMessage = { type: 'test', data: 'hello' };
      (server as any).broadcast(testMessage, 'client2');
      
      expect(mockSend1).toHaveBeenCalled();
      expect(mockSend3).toHaveBeenCalled();
      expect(mockSend2).not.toHaveBeenCalled();
    });

    it('should not send to clients with closed connections', async () => {
      await server.start();
      
      const mockSendOpen = jest.fn();
      const mockSendClosed = jest.fn();
      
      (server as any).clients.set('client-open', {
        id: 'client-open',
        ws: { send: mockSendOpen, readyState: 1 },
        connectedAt: new Date(),
      });
      (server as any).clients.set('client-closed', {
        id: 'client-closed',
        ws: { send: mockSendClosed, readyState: 3 }, // CLOSED
        connectedAt: new Date(),
      });
      
      (server as any).broadcast({ type: 'test' });
      
      expect(mockSendOpen).toHaveBeenCalled();
      expect(mockSendClosed).not.toHaveBeenCalled();
    });
  });

  describe('sendToClient', () => {
    it('should send message to specific client', async () => {
      await server.start();
      
      const mockSend = jest.fn();
      (server as any).clients.set('target-client', {
        id: 'target-client',
        ws: { send: mockSend, readyState: 1 },
        connectedAt: new Date(),
      });
      
      (server as any).sendToClient('target-client', { type: 'test' });
      
      expect(mockSend).toHaveBeenCalled();
    });

    it('should not throw when sending to non-existent client', async () => {
      await server.start();
      
      expect(() => {
        (server as any).sendToClient('non-existent', { type: 'test' });
      }).not.toThrow();
    });
  });

  describe('generateClientId', () => {
    it('should generate unique client IDs', () => {
      const ids = new Set<string>();
      
      for (let i = 0; i < 100; i++) {
        const id = (server as any).generateClientId();
        ids.add(id);
      }
      
      expect(ids.size).toBe(100);
    });

    it('should generate IDs with correct prefix', () => {
      const id = (server as any).generateClientId();
      expect(id).toMatch(/^client_[a-z0-9]+$/);
    });
  });
});
