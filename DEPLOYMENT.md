# Triển khai Lwent Chat

## 1. Chuẩn bị môi trường
- Node.js 20+, npm 10+
- Docker & Docker Compose (tuỳ chọn nhưng khuyến nghị)
- Biến môi trường quan trọng
  - Backend: `PORT`, `MONGODB_CONNECTIONSTRING`, `CLIENT_URL`, `ACCESS_TOKEN_SECRET`, `NODE_ENV`
  - Frontend (Vite): `VITE_SOCKET_URL`

## 2. Chạy cục bộ
```bash
# Backend
dpn npm ci
npm run dev

# Frontend
cd frontend
npm ci
npm run dev
```

## 3. Build production
```bash
# Frontend
dpn frontend
npm run build

# Backend (Node server ESM)
cd backend
npm ci --omit=dev
NODE_ENV=production node src/server.js
```

## 4. Docker hoá
```bash
# backend
cd backend
docker build -t lwent-backend .

# frontend
cd ../frontend
docker build -t lwent-frontend .
```

## 5. Docker Compose
```bash
cd ..
docker compose up -d --build
```
- Mặc định: frontend 5173 → nginx (port 80 container), backend 5001
- Socket.io & API reverse proxy qua nginx (`frontend/nginx.conf`)

## 6. Deploy Cloud (ví dụ)
### Railway/Render/Heroku kiểu Node backend
1. Tạo project mới, trỏ tới thư mục `backend/`
2. Thiết lập biến môi trường như mục 1
3. Command: `npm ci --omit=dev && npm start`
4. Cấu hình CORS `CLIENT_URL` về domain frontend deploy

### Vercel/Netlify cho frontend
1. Import repo, build command `npm install && npm run build`
2. Output directory `dist`
3. Thiết lập `VITE_SOCKET_URL` tới backend URL (https)

## 7. Lưu ý bảo mật
- `ACCESS_TOKEN_SECRET` cần đủ mạnh (>=32 ký tự ngẫu nhiên)
- Refresh token đang hash bằng SHA-512 trong MongoDB
- Bật HTTPS cho cả backend & frontend khi deploy
- Kiểm tra CORS và cookie `secure` khi NODE_ENV=production

## 8. Kiểm tra sau deploy
- Đăng ký/đăng nhập, refresh, logout
- Gửi tin giữa hai tài khoản khác nhau (2 tab trình duyệt)
- Tải lại trang chat để xác nhận refresh token hoạt động
```
