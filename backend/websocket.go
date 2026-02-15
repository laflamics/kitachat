package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

type WebSocketMessage struct {
	Type      string    `json:"type"` // "message", "typing", "online", "reaction", "call_offer", "call_answer", "ice_candidate", "call_end"
	FromID    string    `json:"from_id"`
	ToID      string    `json:"to_id"`
	Text      string    `json:"text"`
	MessageID string    `json:"message_id"`
	Timestamp time.Time `json:"timestamp"`
	MsgType   string    `json:"msg_type,omitempty"` // "text", "file", "image", etc
	FileUrl   string    `json:"file_url,omitempty"`
	FileName  string    `json:"file_name,omitempty"`
	Reaction  string    `json:"reaction,omitempty"` // emoji for reaction
	
	// WebRTC signaling fields
	SDP       string `json:"sdp,omitempty"`       // Session Description Protocol
	Candidate string `json:"candidate,omitempty"` // ICE candidate
	CallType  string `json:"call_type,omitempty"` // "voice" or "video"
}

type Client struct {
	UserID   string
	Conn     *websocket.Conn
	Send     chan *WebSocketMessage
	mu       sync.Mutex
	isClosed bool
}

type Hub struct {
	clients    map[string]*Client
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
}

var hub *Hub

func initWebSocket() {
	hub = &Hub{
		clients:    make(map[string]*Client),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
	go hub.run()
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client.UserID] = client
			h.mu.Unlock()
			log.Printf("User %s connected. Total: %d", client.UserID, len(h.clients))

			// Notify others that user is online
			h.broadcastOnlineStatus(client.UserID, true)
			
			// Deliver pending messages from Redis queue
			go deliverPendingMessages(client)

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.UserID]; ok {
				delete(h.clients, client.UserID)
				close(client.Send)
				h.mu.Unlock()
				log.Printf("User %s disconnected. Total: %d", client.UserID, len(h.clients))

				// Notify others that user is offline
				h.broadcastOnlineStatus(client.UserID, false)
			} else {
				h.mu.Unlock()
			}
		}
	}
}

// Deliver pending messages from Redis queue to connected client
func deliverPendingMessages(client *Client) {
	messages, err := getPendingMessages(client.UserID)
	if err != nil {
		log.Printf("Failed to get pending messages: %v", err)
		return
	}

	for _, msg := range messages {
		wsMsg := &WebSocketMessage{
			Type:      "message",
			FromID:    msg.FromID,
			ToID:      msg.ToID,
			Text:      msg.Text,
			MessageID: msg.ID,
			Timestamp: msg.Timestamp,
			MsgType:   msg.Type,
			FileUrl:   msg.FileUrl,
			FileName:  msg.FileName,
		}

		log.Printf("Delivering pending message to %s from %s", client.UserID, msg.FromID)

		select {
		case client.Send <- wsMsg:
			log.Printf("Pending message delivered to %s", client.UserID)
		default:
			log.Printf("Channel full for %s, message not delivered", client.UserID)
		}
	}

	// Clear the queue after delivery
	if err := clearMessageQueue(client.UserID); err != nil {
		log.Printf("Failed to clear message queue: %v", err)
	}
}

func (h *Hub) broadcastOnlineStatus(userID string, online bool) {
	// Get user from Redis
	user, err := getUser(userID)
	if err != nil || user == nil {
		return
	}

	user.Online = online
	user.LastSeen = time.Now()
	saveUser(*user)

	// Broadcast to all connected clients
	h.mu.RLock()
	defer h.mu.RUnlock()

	for _, client := range h.clients {
		msg := &WebSocketMessage{
			Type:      "online_status",
			FromID:    userID,
			Timestamp: time.Now(),
		}
		if online {
			msg.Text = "online"
		} else {
			msg.Text = "offline"
		}

		select {
		case client.Send <- msg:
		default:
		}
	}
}

func (c *Client) readPump() {
	defer func() {
		hub.unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		var msg WebSocketMessage
		err := c.Conn.ReadJSON(&msg)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		msg.FromID = c.UserID
		msg.Timestamp = time.Now()

		// Generate message ID if not provided
		if msg.MessageID == "" {
			msg.MessageID = uuid.New().String()
		}

		if msg.Type == "message" {
			log.Printf("Message received: from=%s, to=%s, text=%s", msg.FromID, msg.ToID, msg.Text)
			
			// Convert WebSocketMessage to Message type for queue
			msgType := msg.MsgType
			if msgType == "" {
				msgType = "text"
			}
			
			queueMsg := Message{
				ID:        msg.MessageID,
				FromID:    msg.FromID,
				ToID:      msg.ToID,
				Text:      msg.Text,
				Timestamp: msg.Timestamp,
				Type:      msgType,
				FileUrl:   msg.FileUrl,
				FileName:  msg.FileName,
			}
			
			// Save message to Redis queue with 1 min TTL
			if err := saveMessageToQueue(msg.ToID, queueMsg); err != nil {
				log.Printf("Failed to save message to queue: %v", err)
				continue
			}
			
			log.Printf("Message queued for %s", msg.ToID)
			
			// If recipient is online, deliver immediately
			hub.mu.RLock()
			if recipient, ok := hub.clients[msg.ToID]; ok {
				hub.mu.RUnlock()
				log.Printf("Recipient %s is online, delivering immediately", msg.ToID)
				select {
				case recipient.Send <- &msg:
					log.Printf("Message delivered to %s", msg.ToID)
				default:
					log.Printf("Channel full for %s, message stays in queue", msg.ToID)
				}
			} else {
				hub.mu.RUnlock()
				log.Printf("Recipient %s is offline, message in queue", msg.ToID)
			}
		} else if msg.Type == "reaction" {
			log.Printf("Reaction received: from=%s, to=%s, messageID=%s, reaction=%s", msg.FromID, msg.ToID, msg.MessageID, msg.Reaction)
			
			// Broadcast reaction to both sender and recipient
			hub.mu.RLock()
			recipient, recipientOnline := hub.clients[msg.ToID]
			sender, senderOnline := hub.clients[msg.FromID]
			hub.mu.RUnlock()

			if recipientOnline {
				select {
				case recipient.Send <- &msg:
					log.Printf("Reaction delivered to recipient %s", msg.ToID)
				default:
					log.Printf("Channel full for recipient %s", msg.ToID)
				}
			}

			if senderOnline {
				select {
				case sender.Send <- &msg:
					log.Printf("Reaction delivered to sender %s", msg.FromID)
				default:
					log.Printf("Channel full for sender %s", msg.FromID)
				}
			}
		} else if msg.Type == "call_offer" || msg.Type == "call_answer" || msg.Type == "ice_candidate" || msg.Type == "call_end" {
			// WebRTC signaling - relay to recipient
			log.Printf("Call signaling: type=%s, from=%s, to=%s", msg.Type, msg.FromID, msg.ToID)
			
			hub.mu.RLock()
			recipient, recipientOnline := hub.clients[msg.ToID]
			hub.mu.RUnlock()

			if recipientOnline {
				select {
				case recipient.Send <- &msg:
					log.Printf("Call signaling delivered to %s", msg.ToID)
				default:
					log.Printf("Channel full for %s", msg.ToID)
				}
			} else {
				log.Printf("Recipient %s is offline, call signaling dropped", msg.ToID)
			}
		}
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.Conn.WriteJSON(message); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func handleWebSocket(userID string, conn *websocket.Conn) {
	client := &Client{
		UserID: userID,
		Conn:   conn,
		Send:   make(chan *WebSocketMessage, 256),
	}

	hub.register <- client

	go client.writePump()
	go client.readPump()
}

// Save message to Redis for offline delivery
func saveMessageToRedis(msg WebSocketMessage) error {
	ctx := context.Background()
	key := fmt.Sprintf("messages:%s:%s", msg.FromID, msg.ToID)

	data, err := json.Marshal(msg)
	if err != nil {
		return err
	}

	// Save with 7 day expiry
	return rdb.LPush(ctx, key, data).Err()
}

// Get offline messages for user
func getOfflineMessages(userID string) ([]WebSocketMessage, error) {
	ctx := context.Background()

	// Get all message keys for this user
	pattern := fmt.Sprintf("messages:*:%s", userID)
	keys, err := rdb.Keys(ctx, pattern).Result()
	if err != nil {
		return nil, err
	}

	var messages []WebSocketMessage

	for _, key := range keys {
		// Get all messages from this conversation
		vals, err := rdb.LRange(ctx, key, 0, -1).Result()
		if err != nil {
			continue
		}

		for _, val := range vals {
			var msg WebSocketMessage
			if err := json.Unmarshal([]byte(val), &msg); err != nil {
				continue
			}
			messages = append(messages, msg)
		}
	}

	return messages, nil
}

// Clear offline messages after delivery
func clearOfflineMessages(fromID, toID string) error {
	ctx := context.Background()
	key := fmt.Sprintf("messages:%s:%s", fromID, toID)
	return rdb.Del(ctx, key).Err()
}
