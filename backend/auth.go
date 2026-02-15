package main

import (
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

func registerUser(c *gin.Context) {
	var req RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Generate 5-digit private key
	privateKey := generateRandomCode()
	
	// Check if private key already exists (very unlikely but check anyway)
	for {
		existing, _ := getUserByPrivateKey(privateKey)
		if existing == nil {
			break
		}
		privateKey = generateRandomCode()
	}

	// Create user
	userID := uuid.New().String()
	now := time.Now()
	user := User{
		ID:         userID,
		Name:       req.Name,
		Avatar:     "",
		Status:     "Hey there! I'm using Kita Chat",
		Online:     true,
		LastSeen:   now,
		CreatedAt:  now,
		UpdatedAt:  now,
		PrivateKey: privateKey,
	}

	// Save user
	if err := saveUser(user); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
		return
	}

	// Save private key index
	savePrivateKeyIndex(privateKey, userID)

	// Generate JWT token
	token, err := generateJWT(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	// Save session
	saveSession(userID, token)

	// Return user with private key (only shown once during registration)
	c.JSON(http.StatusCreated, AuthResponse{
		Token: token,
		User:  user,
	})
}

func loginUser(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Find user by private key
	user, err := getUserByPrivateKey(req.PrivateKey)
	if err != nil || user == nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid private key"})
		return
	}

	// Update online status
	user.Online = true
	user.LastSeen = time.Now()
	user.UpdatedAt = time.Now()
	saveUser(*user)

	// Generate JWT token
	token, err := generateJWT(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	// Save session
	saveSession(user.ID, token)

	// Return user without private key (for security)
	user.PrivateKey = ""
	c.JSON(http.StatusOK, AuthResponse{
		Token: token,
		User:  *user,
	})
}

func logoutUser(c *gin.Context) {
	userID := c.GetString("user_id")

	// Update online status
	user, _ := getUser(userID)
	if user != nil {
		user.Online = false
		user.LastSeen = time.Now()
		user.UpdatedAt = time.Now()
		saveUser(*user)
	}

	// Remove session
	deleteSession(userID)

	c.JSON(http.StatusOK, gin.H{"message": "Logged out successfully"})
}

func generateJWT(userID string) (string, error) {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "your-secret-key-change-in-production"
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"user_id": userID,
		"exp":     time.Now().Add(24 * time.Hour).Unix(),
		"iat":     time.Now().Unix(),
	})

	return token.SignedString([]byte(secret))
}

func verifyJWT(tokenString string) (string, error) {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "your-secret-key-change-in-production"
	}

	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(secret), nil
	})

	if err != nil {
		return "", err
	}

	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		if userID, ok := claims["user_id"].(string); ok {
			return userID, nil
		}
	}

	return "", fmt.Errorf("invalid token")
}

func authMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing authorization header"})
			c.Abort()
			return
		}

		// Extract token from "Bearer <token>"
		var token string
		if len(authHeader) > 7 && authHeader[:7] == "Bearer " {
			token = authHeader[7:]
		} else {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid authorization header"})
			c.Abort()
			return
		}

		userID, err := verifyJWT(token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			c.Abort()
			return
		}

		c.Set("user_id", userID)
		c.Next()
	}
}
