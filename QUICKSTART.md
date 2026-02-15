# Kita Chat Quick Start

## 5 Menit Setup

### Prerequisites
- Node.js 16+
- Go 1.21+
- Upstash Redis (free account)

### 1. Get Redis URL

1. Go ke https://upstash.com
2. Sign up (free)
3. Create Redis database
4. Copy connection URL

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
```

Edit `.env` dan paste Redis URL:
```
REDIS_URL=redis://default:password@host:port
JWT_SECRET=my-secret-key
PORT=8080
```

Run:
```bash
go mod download
go run .
```

### 3. Frontend Setup

```bash
npm install
npm run dev
```

### 4. Open Browser

```
http://localhost:5173
```

### 5. Test

1. Register: `test@example.com` / `password123`
2. Login
3. Search user
4. Send message (stored locally)

## API Testing

### Register
```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "name": "John",
    "password": "pass123"
  }'
```

### Login
```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "pass123"
  }'
```

### Get Current User
```bash
curl -X GET http://localhost:8080/api/users/me \
  -H "Authorization: Bearer <token>"
```

### Search Users
```bash
curl -X GET "http://localhost:8080/api/users/search?q=john" \
  -H "Authorization: Bearer <token>"
```

## Troubleshooting

### Redis connection error
```bash
# Test connection
redis-cli -u redis://default:password@host:port ping
```

### Port 8080 in use
```bash
# Change PORT in .env
PORT=3000
```

### Frontend can't connect
```bash
# Check backend
curl http://localhost:8080/health
```

## Production Deploy

### Backend (Heroku/Railway/Render)

1. Build:
```bash
cd backend
go build -o kitachat-backend
```

2. Set env vars:
```
REDIS_URL=redis://...
JWT_SECRET=your-secret
PORT=8080
```

3. Deploy binary

### Frontend (Vercel/Netlify)

1. Build:
```bash
npm run build
```

2. Deploy `dist` folder

3. Set env var:
```
REACT_APP_API_URL=https://your-backend-url/api
```

## Next Steps

- Read [README.md](README.md) untuk overview
- Read [backend/README.md](backend/README.md) untuk API docs
- Read [ARCHITECTURE.md](ARCHITECTURE.md) untuk system design
