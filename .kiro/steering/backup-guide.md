---
inclusion: manual
---

# Chat Backup & Export Guide

## Overview

Kita Chat now supports local storage with backup and export functionality. All chats are stored on your device and can be backed up or exported at any time.

## Features

### 1. Automatic Local Storage
- Every message is automatically saved to your browser's localStorage
- Chat history persists even after closing the app
- No internet connection required

### 2. Backup All Chats
**Location:** Settings → Backup All Chats

- Downloads a JSON file containing all chat history from all contacts
- Filename format: `kitachat_backup_YYYY-MM-DD.json`
- Can be stored anywhere on your device

### 3. Restore from Backup
**Location:** Settings → Restore from Backup

- Upload a previously exported JSON backup file
- All chats will be imported and merged with existing chats
- App will refresh to show imported chats

### 4. Export Individual Chats
**Location:** Open a chat → Menu (⋮) → Export as JSON/CSV

**JSON Export:**
- Exports chat as structured JSON
- Filename: `ContactName_chat_YYYY-MM-DD.json`
- Useful for archiving or sharing

**CSV Export:**
- Exports chat as comma-separated values
- Filename: `ContactName_chat_YYYY-MM-DD.csv`
- Columns: Timestamp, Sender, Message Type, Content
- Easy to open in Excel or Google Sheets

## Storage Details

- **Storage Type:** Browser localStorage
- **Storage Limit:** Usually 5-10MB per domain (varies by browser)
- **Persistence:** Data persists until manually cleared or browser cache is cleared
- **Privacy:** All data stays on your device, never sent to servers

## Best Practices

1. **Regular Backups:** Download backups periodically to external storage
2. **Multiple Formats:** Use JSON for full backup, CSV for spreadsheet analysis
3. **Safe Storage:** Keep backup files in a secure location
4. **Version Control:** Include dates in backup filenames for easy tracking

## Troubleshooting

**Backup file won't import:**
- Ensure the file is valid JSON format
- Check that the file hasn't been modified
- Try exporting a fresh backup and compare

**Storage full:**
- Clear old chats using the "Clear Chat" option
- Export and delete old conversations
- Check browser storage settings

**Lost chats after clearing browser data:**
- Browser cache clearing also clears localStorage
- Always keep external backups
- Consider exporting chats regularly
