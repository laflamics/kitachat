export interface WebSocketMessage {
  type: 'message' | 'typing' | 'online_status' | 'read_receipt' | 'reaction' | 'call_offer' | 'call_answer' | 'ice_candidate' | 'call_end';
  from_id: string;
  to_id?: string;
  text?: string;
  message_id?: string;
  timestamp: string;
  msg_type?: 'text' | 'image' | 'file' | 'system' | 'voice';
  file_url?: string;
  file_name?: string;
  reaction?: string;
  // WebRTC fields
  sdp?: string;
  candidate?: string;
  call_type?: 'voice' | 'video';
}

class WebSocketService {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 3000;
  private messageHandlers: ((msg: WebSocketMessage) => void)[] = [];
  private statusHandlers: ((status: 'connected' | 'disconnected') => void)[] = [];

  constructor() {
    const apiUrl = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8080/api';
    this.url = apiUrl.replace('http', 'ws') + '/ws';
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const token = localStorage.getItem('auth_token');
        if (!token) {
          reject(new Error('No auth token'));
          return;
        }

        this.ws = new WebSocket(this.url + '?token=' + token);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.notifyStatusHandlers('connected');
          
          // Fetch pending messages from queue
          this.fetchPendingMessages();
          
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data) as WebSocketMessage;
            this.notifyMessageHandlers(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.notifyStatusHandlers('disconnected');
          this.attemptReconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  sendMessage(toUserId: string, text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return;
    }

    const message: WebSocketMessage = {
      type: 'message',
      from_id: '', // Will be set by server
      to_id: toUserId,
      text,
      timestamp: new Date().toISOString(),
    };

    this.ws.send(JSON.stringify(message));
  }

  sendTypingIndicator(toUserId: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    const message: WebSocketMessage = {
      type: 'typing',
      from_id: '',
      to_id: toUserId,
      timestamp: new Date().toISOString(),
    };

    this.ws.send(JSON.stringify(message));
  }

  sendReadReceipt(messageId: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    const message: WebSocketMessage = {
      type: 'read_receipt',
      from_id: '',
      message_id: messageId,
      timestamp: new Date().toISOString(),
    };

    this.ws.send(JSON.stringify(message));
  }

  onMessage(handler: (msg: WebSocketMessage) => void): () => void {
    this.messageHandlers.push(handler);
    return () => {
      this.messageHandlers = this.messageHandlers.filter((h) => h !== handler);
    };
  }

  onStatusChange(handler: (status: 'connected' | 'disconnected') => void): () => void {
    this.statusHandlers.push(handler);
    return () => {
      this.statusHandlers = this.statusHandlers.filter((h) => h !== handler);
    };
  }

  private notifyMessageHandlers(message: WebSocketMessage): void {
    this.messageHandlers.forEach((handler) => {
      try {
        handler(message);
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    });
  }

  private notifyStatusHandlers(status: 'connected' | 'disconnected'): void {
    this.statusHandlers.forEach((handler) => {
      try {
        handler(status);
      } catch (error) {
        console.error('Error in status handler:', error);
      }
    });
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      setTimeout(() => {
        this.connect().catch((error) => {
          console.error('Reconnection failed:', error);
        });
      }, this.reconnectDelay);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  sendCallSignaling(data: Partial<WebSocketMessage>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return;
    }

    const message: WebSocketMessage = {
      ...data,
      from_id: data.from_id || '',
      timestamp: new Date().toISOString(),
    } as WebSocketMessage;

    this.ws.send(JSON.stringify(message));
    console.log('Call signaling sent:', message.type);
  }

  private async fetchPendingMessages(): Promise<void> {
    try {
      const apiUrl = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8080/api';
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${apiUrl}/messages`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.error('Failed to fetch pending messages');
        return;
      }

      const data = await response.json();
      const messages = data.messages || [];

      // Deliver pending messages to handlers
      messages.forEach((msg: any) => {
        const wsMsg: WebSocketMessage = {
          type: 'message',
          from_id: msg.from_id,
          to_id: msg.to_id,
          text: msg.text,
          message_id: msg.id,
          timestamp: msg.timestamp,
          msg_type: msg.type || 'text',
          file_url: msg.file_url,
          file_name: msg.file_name,
        };
        this.notifyMessageHandlers(wsMsg);
      });

      console.log(`Fetched ${messages.length} pending messages`);
    } catch (error) {
      console.error('Error fetching pending messages:', error);
    }
  }
}

export default new WebSocketService();
