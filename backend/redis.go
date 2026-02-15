package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

var rdb *redis.Client

func initRedis() error {
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		return fmt.Errorf("REDIS_URL not set")
	}

	opt, err := redis.ParseURL(redisURL)
	if err != nil {
		return err
	}

	// Enable TLS for Upstash
	opt.TLSConfig = &tls.Config{
		MinVersion: tls.VersionTLS12,
	}

	rdb = redis.NewClient(opt)

	// Test connection with timeout
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	
	if err := rdb.Ping(ctx).Err(); err != nil {
		return fmt.Errorf("Redis connection failed: %v", err)
	}

	fmt.Println("Connected to Redis")
	return nil
}

func closeRedis() error {
	if rdb != nil {
		return rdb.Close()
	}
	return nil
}

// User operations
func saveUser(user User) error {
	ctx := context.Background()
	key := "user:" + user.ID
	
	data, err := json.Marshal(user)
	if err != nil {
		return err
	}

	// Save user with 30 day expiry
	return rdb.Set(ctx, key, data, 30*24*time.Hour).Err()
}

func saveUserAvatar(userID, avatarURL string) error {
	ctx := context.Background()
	key := "avatar:" + userID
	
	// Save avatar URL with 10 minute TTL
	return rdb.Set(ctx, key, avatarURL, 10*time.Minute).Err()
}

func getUserAvatar(userID string) (string, error) {
	ctx := context.Background()
	key := "avatar:" + userID
	
	return rdb.Get(ctx, key).Result()
}

func getUser(userID string) (*User, error) {
	ctx := context.Background()
	key := "user:" + userID
	
	val, err := rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return nil, nil
	} else if err != nil {
		return nil, err
	}

	var user User
	if err := json.Unmarshal([]byte(val), &user); err != nil {
		return nil, err
	}

	return &user, nil
}

func getUserByEmail(email string) (*User, error) {
	ctx := context.Background()
	key := "email:" + email
	
	userID, err := rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return nil, nil
	} else if err != nil {
		return nil, err
	}

	return getUser(userID)
}

func getUserByPhone(phone string) (*User, error) {
	ctx := context.Background()
	key := "phone:" + phone
	
	userID, err := rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return nil, nil
	} else if err != nil {
		return nil, err
	}

	return getUser(userID)
}

func getUserByPrivateKey(privateKey string) (*User, error) {
	ctx := context.Background()
	key := "privatekey:" + privateKey
	
	userID, err := rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return nil, nil
	} else if err != nil {
		return nil, err
	}

	return getUser(userID)
}

func saveEmailIndex(email, userID string) error {
	ctx := context.Background()
	return rdb.Set(ctx, "email:"+email, userID, 30*24*time.Hour).Err()
}

func savePhoneIndex(phone, userID string) error {
	ctx := context.Background()
	return rdb.Set(ctx, "phone:"+phone, userID, 30*24*time.Hour).Err()
}

func savePrivateKeyIndex(privateKey, userID string) error {
	ctx := context.Background()
	return rdb.Set(ctx, "privatekey:"+privateKey, userID, 30*24*time.Hour).Err()
}

func saveSession(userID, token string) error {
	ctx := context.Background()
	key := "session:" + userID
	return rdb.Set(ctx, key, token, 1*time.Minute).Err()
}

func getSession(userID string) (string, error) {
	ctx := context.Background()
	key := "session:" + userID
	return rdb.Get(ctx, key).Result()
}

func deleteSession(userID string) error {
	ctx := context.Background()
	key := "session:" + userID
	return rdb.Del(ctx, key).Err()
}

func searchUsers(query string) ([]User, error) {
	ctx := context.Background()
	
	// Search by pattern (simple implementation)
	// In production, use Redis Search module
	keys, err := rdb.Keys(ctx, "user:*").Result()
	if err != nil {
		return nil, err
	}

	var users []User
	for _, key := range keys {
		val, err := rdb.Get(ctx, key).Result()
		if err != nil {
			continue
		}

		var user User
		if err := json.Unmarshal([]byte(val), &user); err != nil {
			continue
		}

		// Simple string matching
		if matchesQuery(user, query) {
			users = append(users, user)
		}
	}

	return users, nil
}

func matchesQuery(user User, query string) bool {
	// Simple case-insensitive matching by name only
	return contains(user.Name, query)
}

func contains(s, substr string) bool {
	for i := 0; i < len(s)-len(substr)+1; i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}

// Code operations
func saveUserCode(userID, code string) error {
	ctx := context.Background()
	key := "code:" + code
	// Save with 30 day expiry (long lived invite code)
	return rdb.Set(ctx, key, userID, 30*24*time.Hour).Err()
}

func getUserIDFromCode(code string) (string, error) {
	ctx := context.Background()
	key := "code:" + code
	
	userID, err := rdb.Get(ctx, key).Result()
	if err == redis.Nil {
		return "", nil
	} else if err != nil {
		return "", err
	}

	return userID, nil
}

// Message queue operations (1 minute TTL)
func saveMessageToQueue(toUserID string, message Message) error {
	ctx := context.Background()
	key := "queue:" + toUserID
	
	data, err := json.Marshal(message)
	if err != nil {
		return err
	}

	// Push to list and set TTL
	if err := rdb.RPush(ctx, key, data).Err(); err != nil {
		return err
	}

	// Set expiry to 1 minute
	return rdb.Expire(ctx, key, 1*time.Minute).Err()
}

func getPendingMessages(userID string) ([]Message, error) {
	ctx := context.Background()
	key := "queue:" + userID
	
	// Get all messages from queue
	vals, err := rdb.LRange(ctx, key, 0, -1).Result()
	if err != nil {
		return nil, err
	}

	var messages []Message
	for _, val := range vals {
		var msg Message
		if err := json.Unmarshal([]byte(val), &msg); err != nil {
			continue
		}
		messages = append(messages, msg)
	}

	return messages, nil
}

func clearMessageQueue(userID string) error {
	ctx := context.Background()
	key := "queue:" + userID
	return rdb.Del(ctx, key).Err()
}

// Friend operations
func addFriend(userID, friendID string) error {
	ctx := context.Background()
	key := "friends:" + userID
	
	// Add friend to set (no duplicates)
	if err := rdb.SAdd(ctx, key, friendID).Err(); err != nil {
		return err
	}
	
	// Set expiry to 30 days
	return rdb.Expire(ctx, key, 30*24*time.Hour).Err()
}

func getFriends(userID string) ([]string, error) {
	ctx := context.Background()
	key := "friends:" + userID
	
	return rdb.SMembers(ctx, key).Result()
}

func isFriend(userID, friendID string) (bool, error) {
	ctx := context.Background()
	key := "friends:" + userID
	
	return rdb.SIsMember(ctx, key, friendID).Result()
}
