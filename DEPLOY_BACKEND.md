# Deploy Backend untuk Mobile Testing

## Problem
HP Android ga bisa akses `localhost:8080` karena localhost itu di HP-nya sendiri, bukan di komputer.

## Solution Options

### Option 1: Ngrok (Tercepat untuk Testing)

1. **Install ngrok:**
   ```bash
   # Download dari: https://ngrok.com/download
   # Atau pakai snap:
   sudo snap install ngrok
   ```

2. **Start backend:**
   ```bash
   cd backend
   go run .
   ```

3. **Expose dengan ngrok (terminal baru):**
   ```bash
   ngrok http 8080
   ```

4. **Copy HTTPS URL** yang muncul, contoh:
   ```
   https://xxxx-xx-xx-xx-xx.ngrok-free.app
   ```

5. **Update `.env.local`:**
   ```env
   VITE_API_URL=https://xxxx-xx-xx-xx-xx.ngrok-free.app/api
   ```

6. **Rebuild & sync:**
   ```bash
   npm run build
   npx cap sync android
   ./build-android.sh
   ```

7. **Install APK baru di HP**

**Pros:** Gratis, cepat, HTTPS otomatis
**Cons:** URL berubah tiap restart ngrok (free tier)

---

### Option 2: Deploy ke Render (Gratis, Production-Ready)

1. **Push code ke GitHub**

2. **Buka Render.com:**
   - Sign up: https://render.com/
   - New > Web Service
   - Connect GitHub repo

3. **Configure:**
   ```
   Name: kitachat-backend
   Environment: Go
   Build Command: cd backend && go build -o main .
   Start Command: cd backend && ./main
   ```

4. **Add Environment Variables:**
   ```
   REDIS_URL=redis://default:xxx@xxx.upstash.io:6379
   JWT_SECRET=your-secret-key
   CLOUDINARY_CLOUD_NAME=dyndhtecn
   CLOUDINARY_API_KEY=421339153971924
   CLOUDINARY_API_SECRET=l6YMEiqM5FGXKb-A7p3OckYrW6E
   PORT=8080
   ENV=production
   ```

5. **Deploy!**

6. **Copy URL** (contoh: `https://kitachat-backend.onrender.com`)

7. **Update `.env.local`:**
   ```env
   VITE_API_URL=https://kitachat-backend.onrender.com/api
   ```

8. **Rebuild APK**

**Pros:** Gratis, permanent URL, production-ready
**Cons:** Cold start (15-30 detik pertama kali)

---

### Option 3: Railway (Gratis $5/bulan credit)

1. **Install Railway CLI:**
   ```bash
   npm install -g @railway/cli
   ```

2. **Login:**
   ```bash
   railway login
   ```

3. **Deploy:**
   ```bash
   cd backend
   railway init
   railway up
   ```

4. **Add domain:**
   ```bash
   railway domain
   ```

5. **Set env vars:**
   ```bash
   railway variables set REDIS_URL=redis://...
   railway variables set JWT_SECRET=...
   # etc
   ```

**Pros:** Fast, easy CLI, good free tier
**Cons:** Butuh credit card (tapi gratis $5/bulan)

---

### Option 4: Fly.io (Gratis 3 apps)

1. **Install flyctl:**
   ```bash
   curl -L https://fly.io/install.sh | sh
   ```

2. **Login:**
   ```bash
   flyctl auth login
   ```

3. **Create fly.toml:**
   ```toml
   app = "kitachat-backend"
   
   [build]
     dockerfile = "Dockerfile"
   
   [[services]]
     internal_port = 8080
     protocol = "tcp"
   
     [[services.ports]]
       handlers = ["http"]
       port = 80
   
     [[services.ports]]
       handlers = ["tls", "http"]
       port = 443
   ```

4. **Deploy:**
   ```bash
   cd backend
   flyctl launch
   flyctl deploy
   ```

**Pros:** Fast, global CDN, WebSocket support
**Cons:** Sedikit lebih complex setup

---

## Recommended: Ngrok untuk Testing, Render untuk Production

### Quick Start (Ngrok):

```bash
# Terminal 1: Start backend
cd backend && go run .

# Terminal 2: Expose dengan ngrok
ngrok http 8080

# Copy HTTPS URL, update .env.local, rebuild APK
```

### Production (Render):

1. Push ke GitHub
2. Deploy di Render.com
3. Update .env.local dengan Render URL
4. Build release APK

---

## Update Upstash Redis (Kalau Perlu)

Kalau Upstash Redis URL expired:

1. Login ke https://console.upstash.com/
2. Buka database kamu
3. Copy Redis URL (format: `redis://default:xxx@xxx.upstash.io:6379`)
4. Update `backend/.env`:
   ```env
   REDIS_URL=redis://default:xxx@xxx.upstash.io:6379
   ```

---

## Testing

1. Backend deployed/exposed
2. Update `.env.local` dengan URL baru
3. Rebuild: `npm run build && npx cap sync android && ./build-android.sh`
4. Install APK baru
5. Test create account!

---

## Troubleshooting

### "Network Error" di app
- Backend belum running
- Backend URL salah di `.env.local`
- Firewall blocking

### "Redis connection failed"
- Upstash URL salah/expired
- TLS issue (pastikan TLS enabled di redis.go)

### "CORS Error"
- Tambah CORS middleware di backend
- Allow origin dari mobile app

---

**Recommended Flow:**
1. Development: Ngrok
2. Testing: Ngrok atau Render
3. Production: Render/Railway/Fly.io

GASPOLL! 🚀
