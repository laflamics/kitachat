# 🚀 Deploy Backend ke Render (5 Menit)

## Kenapa Render?
- ✅ **Gratis selamanya** (free tier)
- ✅ HTTPS otomatis
- ✅ Auto-deploy dari GitHub
- ✅ Support Go
- ✅ Support WebSocket
- ✅ Ga perlu credit card

## Step-by-Step

### 1. Push Code ke GitHub (Kalau Belum)

```bash
# Init git (kalau belum)
git init
git add .
git commit -m "Initial commit"

# Create repo di GitHub, lalu:
git remote add origin https://github.com/USERNAME/kitachat.git
git branch -M main
git push -u origin main
```

### 2. Sign Up Render

1. Buka: https://render.com/
2. Sign up dengan GitHub
3. Authorize Render

### 3. Create Web Service

1. Dashboard > **New +** > **Web Service**
2. Connect repository: Pilih repo `kitachat`
3. Configure:

```
Name: kitachat-backend
Region: Singapore (terdekat)
Branch: main
Root Directory: backend
Runtime: Go
Build Command: go build -o main .
Start Command: ./main
Instance Type: Free
```

### 4. Add Environment Variables

Klik **Advanced** > **Add Environment Variable**:

```env
REDIS_URL=redis://default:AdfsAAIncDJkNDg1YWQwODllNDk0NGY4YTQ5OTBmZjNjOGRlMmI1MnAyNTUyNzY@pleasant-sloth-55276.upstash.io:6379

JWT_SECRET=your-secret-key-change-this-in-production

CLOUDINARY_CLOUD_NAME=dyndhtecn
CLOUDINARY_API_KEY=421339153971924
CLOUDINARY_API_SECRET=l6YMEiqM5FGXKb-A7p3OckYrW6E

PORT=8080
ENV=production
```

**IMPORTANT:** Ganti `REDIS_URL` dengan Upstash Redis URL yang baru kalau yang lama udah expired!

### 5. Deploy!

Klik **Create Web Service**

Render akan:
- Clone repo
- Build backend Go
- Deploy
- Kasih URL (contoh: `https://kitachat-backend.onrender.com`)

**Wait 2-3 menit** untuk build pertama kali.

### 6. Copy Backend URL

Setelah deploy sukses, copy URL-nya. Contoh:
```
https://kitachat-backend.onrender.com
```

### 7. Update Frontend `.env.local`

```env
VITE_API_URL=https://kitachat-backend.onrender.com/api
```

### 8. Rebuild APK

```bash
npm run build
npx cap sync android
./build-android.sh
```

### 9. Install APK Baru & Test!

Copy APK ke HP, install, test create account!

---

## Troubleshooting

### Build Failed

**Error: "go.mod not found"**

Pastikan `Root Directory` di-set ke `backend`

**Error: "Redis connection failed"**

1. Check Upstash Redis URL masih valid
2. Login ke https://console.upstash.com/
3. Copy Redis URL yang baru
4. Update environment variable di Render

### Deploy Sukses Tapi App Error

**Check Logs:**
1. Render Dashboard > Service > **Logs**
2. Lihat error message
3. Fix di code, push ke GitHub
4. Auto-deploy lagi

**Common Issues:**
- Redis URL salah/expired
- Environment variables kurang
- Port salah (harus 8080)

### Cold Start (15-30 detik)

Free tier Render sleep setelah 15 menit idle. Solusi:

**Option 1: Upgrade ke Paid ($7/bulan)**
- No cold start
- Always on

**Option 2: Keep-Alive Ping**
- Buat cron job ping tiap 10 menit
- Pakai cron-job.org atau UptimeRobot

**Option 3: Accept Cold Start**
- User pertama tunggu 15-30 detik
- User berikutnya instant

---

## Update Upstash Redis (Kalau Expired)

### 1. Login Upstash

https://console.upstash.com/

### 2. Create/Open Database

- Kalau belum ada: **Create Database**
- Name: `kitachat`
- Region: Pilih terdekat (Singapore/Tokyo)
- Type: Regional (gratis)

### 3. Copy Redis URL

Format:
```
redis://default:PASSWORD@HOST:6379
```

Contoh:
```
redis://default:AbC123XyZ@amazing-cat-12345.upstash.io:6379
```

### 4. Update di Render

1. Render Dashboard > Service
2. Environment > Edit
3. Update `REDIS_URL`
4. Save > Auto-redeploy

### 5. Update di Local `.env`

```env
REDIS_URL=redis://default:AbC123XyZ@amazing-cat-12345.upstash.io:6379
```

---

## Auto-Deploy Setup

Setiap kali push ke GitHub, Render auto-deploy!

```bash
# Make changes
git add .
git commit -m "Update feature"
git push

# Render auto-deploy dalam 2-3 menit
```

---

## Alternative: Railway (Kalau Render Ga Bisa)

Railway lebih cepat tapi butuh credit card (gratis $5/bulan):

```bash
# Install CLI
npm install -g @railway/cli

# Login
railway login

# Deploy
cd backend
railway init
railway up

# Add domain
railway domain

# Set env vars
railway variables set REDIS_URL=redis://...
railway variables set JWT_SECRET=...
# etc
```

---

## Monitoring

### Check Backend Health

```bash
curl https://kitachat-backend.onrender.com/health
```

Should return: `{"status":"ok"}`

### Check Logs

Render Dashboard > Logs (real-time)

### Check Redis

```bash
# Install redis-cli
sudo apt install redis-tools

# Connect to Upstash
redis-cli -u redis://default:PASSWORD@HOST:6379

# Test
PING
# Should return: PONG

# Check keys
KEYS *
```

---

## Cost

**Render Free Tier:**
- ✅ 750 hours/month (cukup untuk 1 app 24/7)
- ✅ HTTPS included
- ✅ Auto-deploy
- ⚠️ Cold start after 15 min idle
- ⚠️ 512 MB RAM

**Upstash Free Tier:**
- ✅ 10,000 commands/day
- ✅ 256 MB storage
- ✅ TLS included

**Total: $0/month** untuk testing & small scale!

---

## Production Checklist

- [ ] Backend deployed ke Render
- [ ] Upstash Redis configured
- [ ] Environment variables set
- [ ] HTTPS working
- [ ] WebSocket working
- [ ] Logs monitored
- [ ] Health check endpoint working
- [ ] Frontend `.env.local` updated
- [ ] APK rebuilt & tested

---

## Next Steps

1. Deploy backend ke Render (5 menit)
2. Update `.env.local` dengan Render URL
3. Rebuild APK
4. Test di HP
5. Share APK dengan teman untuk test multi-user!

GASPOLL! 🚀
