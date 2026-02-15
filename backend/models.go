package main

import "time"

type User struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Avatar       string    `json:"avatar"`
	Status       string    `json:"status"`        // Status text (e.g., "Hey there! I'm using Kita Chat")
	Online       bool      `json:"online"`
	LastSeen     time.Time `json:"last_seen"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
	PrivateKey   string    `json:"private_key,omitempty"` // 5-digit code for login
}

type RegisterRequest struct {
	Name string `json:"name" binding:"required"`
}

type LoginRequest struct {
	PrivateKey string `json:"private_key" binding:"required"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type UpdateUserRequest struct {
	Name   string `json:"name"`
	Avatar string `json:"avatar"`
	Status string `json:"status"`
}

type SearchUsersResponse struct {
	Users []User `json:"users"`
}

type GenerateCodeResponse struct {
	Code string `json:"code"`
}

type Message struct {
	ID        string    `json:"id"`
	FromID    string    `json:"from_id"`
	ToID      string    `json:"to_id"`
	Text      string    `json:"text"`
	Type      string    `json:"type"`
	FileUrl   string    `json:"file_url,omitempty"`
	FileName  string    `json:"file_name,omitempty"`
	Reactions []string  `json:"reactions,omitempty"`
	Timestamp time.Time `json:"timestamp"`
}
