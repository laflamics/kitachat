package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins in development
	},
}

func setupRouter() *gin.Engine {
	router := gin.Default()

	// Set max upload size to 10MB
	router.MaxMultipartMemory = 10 << 20

	// CORS middleware
	router.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	})

	// Health check
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	// Auth routes (no auth required)
	auth := router.Group("/api/auth")
	{
		auth.POST("/register", registerUser)
		auth.POST("/login", loginUser)
		auth.POST("/logout", authMiddleware(), logoutUser)
	}

	// WebSocket (manual auth)
	router.GET("/api/ws", handleWSConnectionWithAuth)

	// Protected routes
	api := router.Group("/api")
	api.Use(authMiddleware())
	{
		// User routes
		api.GET("/users/me", getCurrentUser)
		api.GET("/users/:id", getUserHandler)
		api.PUT("/users/:id", updateUser)
		api.POST("/users/:id/avatar", uploadAvatarHandler)
		api.GET("/users/search", searchUsersHandler)
		
		// Code routes
		api.POST("/codes/generate", generateCodeHandler)
		api.POST("/codes/add-friend", addFriendByCodeHandler)
		
		// Message routes
		api.POST("/messages", sendMessageHandler)
		api.GET("/messages", getPendingMessagesHandler)
		
		// Friend routes
		api.GET("/friends", getFriendsHandler)
		
		// File upload
		api.POST("/upload", uploadFileHandler)
	}

	return router
}

func handleWSConnectionWithAuth(c *gin.Context) {
	// Get token from query parameter
	token := c.Query("token")
	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing token"})
		return
	}

	// Verify token
	userID, err := verifyJWT(token)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
		return
	}

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to upgrade connection"})
		return
	}

	handleWebSocket(userID, conn)
}

func handleWSConnection(c *gin.Context) {
	userID := c.GetString("user_id")

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to upgrade connection"})
		return
	}

	handleWebSocket(userID, conn)
}
