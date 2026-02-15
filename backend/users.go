package main

import (
	"context"
	"fmt"
	"math/rand"
	"net/http"
	"os"
	"time"

	"github.com/cloudinary/cloudinary-go/v2"
	"github.com/cloudinary/cloudinary-go/v2/api/uploader"
	"github.com/gin-gonic/gin"
)

func getUserHandler(c *gin.Context) {
	userID := c.Param("id")

	user, err := getUser(userID)
	if err != nil || user == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

func getCurrentUser(c *gin.Context) {
	userID := c.GetString("user_id")

	user, err := getUser(userID)
	if err != nil || user == nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

func updateUser(c *gin.Context) {
	userID := c.GetString("user_id")

	var req UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := getUser(userID)
	if err != nil || user == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Update fields
	if req.Name != "" {
		user.Name = req.Name
	}
	if req.Avatar != "" {
		user.Avatar = req.Avatar
	}
	if req.Status != "" {
		user.Status = req.Status
	}
	user.UpdatedAt = time.Now()

	// Save user
	if err := saveUser(*user); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

func uploadAvatarHandler(c *gin.Context) {
	userID := c.GetString("user_id")
	
	// Get file from request
	file, err := c.FormFile("avatar")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No file provided"})
		return
	}

	// Validate file size (max 5MB)
	if file.Size > 5*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File too large (max 5MB)"})
		return
	}

	// Open file
	src, err := file.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read file"})
		return
	}
	defer src.Close()

	// Initialize Cloudinary with individual credentials
	cloudName := os.Getenv("CLOUDINARY_CLOUD_NAME")
	apiKey := os.Getenv("CLOUDINARY_API_KEY")
	apiSecret := os.Getenv("CLOUDINARY_API_SECRET")
	
	if cloudName == "" || apiKey == "" || apiSecret == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Cloudinary not configured"})
		return
	}

	cld, err := cloudinary.NewFromParams(cloudName, apiKey, apiSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to initialize Cloudinary"})
		return
	}

	// Upload to Cloudinary
	ctx := context.Background()
	result, err := cld.Upload.Upload(ctx, src, uploader.UploadParams{
		Folder:       "kitachat/avatars",
		PublicID:     userID,
		ResourceType: "auto",
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to upload to Cloudinary"})
		return
	}

	// Save avatar URL to Redis with 10 minute TTL (temporary)
	if err := saveUserAvatar(userID, result.SecureURL); err != nil {
		// Don't fail the request, just log the error
	}

	// Get user for response
	user, err := getUser(userID)
	if err != nil || user == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Return user with temporary avatar URL
	user.Avatar = result.SecureURL
	c.JSON(http.StatusOK, gin.H{"user": user})
}

func searchUsersHandler(c *gin.Context) {
	query := c.Query("q")
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Search query required"})
		return
	}

	users, err := searchUsers(query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Search failed"})
		return
	}

	// Fetch temporary avatar URLs
	for i := range users {
		// Try to get temporary avatar URL from Redis
		if avatarURL, err := getUserAvatar(users[i].ID); err == nil {
			users[i].Avatar = avatarURL
		}
	}

	c.JSON(http.StatusOK, gin.H{"users": users})
}

func generateCodeHandler(c *gin.Context) {
	userID := c.GetString("user_id")

	// Generate 5-digit code (same format as private key for consistency)
	code := generateRandomCode()
	
	// Check if code already exists, regenerate if needed
	for {
		existingUserID, _ := getUserIDFromCode(code)
		if existingUserID == "" || existingUserID == userID {
			break
		}
		code = generateRandomCode()
	}

	// Save code to Redis with user ID (expires in 30 days - long lived)
	if err := saveUserCode(userID, code); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate code"})
		return
	}

	c.JSON(http.StatusOK, GenerateCodeResponse{
		Code: code,
	})
}

func addFriendByCodeHandler(c *gin.Context) {
	userID := c.GetString("user_id")
	
	var req struct {
		Code string `json:"code" binding:"required"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Get user ID from code
	friendID, err := getUserIDFromCode(req.Code)
	if err != nil || friendID == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "Invalid or expired code"})
		return
	}

	// Can't add yourself
	if friendID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot add yourself as friend"})
		return
	}

	// Get friend user
	friend, err := getUser(friendID)
	if err != nil || friend == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Add friendship (bidirectional)
	if err := addFriend(userID, friendID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add friend"})
		return
	}
	
	if err := addFriend(friendID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add friend"})
		return
	}

	// Try to get temporary avatar URL from Redis
	if avatarURL, err := getUserAvatar(friendID); err == nil {
		friend.Avatar = avatarURL
	}

	c.JSON(http.StatusOK, gin.H{"user": friend})
}

func getFriendsHandler(c *gin.Context) {
	userID := c.GetString("user_id")

	// Get friend IDs
	friendIDs, err := getFriends(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get friends"})
		return
	}

	// Get friend details
	var friends []User
	for _, friendID := range friendIDs {
		friend, err := getUser(friendID)
		if err != nil || friend == nil {
			continue
		}

		// Try to get temporary avatar URL
		if avatarURL, err := getUserAvatar(friendID); err == nil {
			friend.Avatar = avatarURL
		}

		friends = append(friends, *friend)
	}

	c.JSON(http.StatusOK, gin.H{"friends": friends})
}


func generateRandomCode() string {
	rand.Seed(time.Now().UnixNano())
	code := fmt.Sprintf("%05d", rand.Intn(100000))
	return code
}

func uploadFileHandler(c *gin.Context) {
	// Get file from request
	file, err := c.FormFile("file")
	if err != nil {
		fmt.Printf("Error getting file: %v\n", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": "No file provided"})
		return
	}

	fmt.Printf("Received file: %s, size: %d bytes\n", file.Filename, file.Size)

	// Validate file size (max 50MB)
	if file.Size > 50*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File too large (max 50MB)"})
		return
	}

	// Open file
	src, err := file.Open()
	if err != nil {
		fmt.Printf("Error opening file: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read file"})
		return
	}
	defer src.Close()

	// Initialize Cloudinary with individual credentials
	cloudName := os.Getenv("CLOUDINARY_CLOUD_NAME")
	apiKey := os.Getenv("CLOUDINARY_API_KEY")
	apiSecret := os.Getenv("CLOUDINARY_API_SECRET")
	
	if cloudName == "" || apiKey == "" || apiSecret == "" {
		fmt.Printf("Cloudinary not configured: cloud=%s, key=%s, secret=%s\n", cloudName, apiKey, apiSecret)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Cloudinary not configured"})
		return
	}

	cld, err := cloudinary.NewFromParams(cloudName, apiKey, apiSecret)
	if err != nil {
		fmt.Printf("Failed to initialize Cloudinary: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to initialize Cloudinary"})
		return
	}

	// Upload to Cloudinary
	ctx := context.Background()
	result, err := cld.Upload.Upload(ctx, src, uploader.UploadParams{
		Folder:       "kitachat/files",
		ResourceType: "auto",
	})

	if err != nil {
		fmt.Printf("Failed to upload to Cloudinary: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to upload to Cloudinary"})
		return
	}

	fmt.Printf("File uploaded to Cloudinary: %s (URL: %s)\n", file.Filename, result.SecureURL)
	
	c.JSON(http.StatusOK, gin.H{
		"url": result.SecureURL,
		"filename": file.Filename,
		"size": file.Size,
	})
}

func sendMessageHandler(c *gin.Context) {
	userID := c.GetString("user_id")
	
	var req struct {
		ToID     string `json:"to_id" binding:"required"`
		Text     string `json:"text" binding:"required"`
		Type     string `json:"type"`
		FileUrl  string `json:"file_url"`
		FileName string `json:"file_name"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Default to text type if not specified
	msgType := req.Type
	if msgType == "" {
		msgType = "text"
	}

	fmt.Printf("sendMessageHandler: type=%s, fileUrl=%s, fileName=%s\n", msgType, req.FileUrl, req.FileName)

	message := Message{
		ID:        fmt.Sprintf("%d", time.Now().UnixNano()),
		FromID:    userID,
		ToID:      req.ToID,
		Text:      req.Text,
		Type:      msgType,
		FileUrl:   req.FileUrl,
		FileName:  req.FileName,
		Timestamp: time.Now(),
	}

	// Save to queue
	if err := saveMessageToQueue(req.ToID, message); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save message"})
		return
	}

	// Create WebSocket message
	wsMsg := &WebSocketMessage{
		Type:      "message",
		FromID:    userID,
		ToID:      req.ToID,
		Text:      req.Text,
		MessageID: message.ID,
		Timestamp: message.Timestamp,
		MsgType:   msgType,
		FileUrl:   req.FileUrl,
		FileName:  req.FileName,
	}

	// Send to recipient if online
	hub.mu.RLock()
	recipient, recipientOnline := hub.clients[req.ToID]
	sender, senderOnline := hub.clients[userID]
	hub.mu.RUnlock()

	if recipientOnline {
		select {
		case recipient.Send <- wsMsg:
			// Message delivered to recipient
		default:
			// Channel full, message stays in queue
		}
	}

	// Also send back to sender for confirmation
	if senderOnline {
		select {
		case sender.Send <- wsMsg:
			// Message delivered to sender
		default:
			// Channel full
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": message})
}

func getPendingMessagesHandler(c *gin.Context) {
	userID := c.GetString("user_id")

	// Get pending messages from Redis queue
	messages, err := getPendingMessages(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch messages"})
		return
	}

	// Clear the queue after fetching
	if err := clearMessageQueue(userID); err != nil {
		fmt.Printf("Failed to clear message queue: %v\n", err)
	}

	c.JSON(http.StatusOK, gin.H{"messages": messages})
}


