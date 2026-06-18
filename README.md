# Re3aya Center – Backend

![Node](https://img.shields.io/badge/Backend-Node.js-green)
![Express](https://img.shields.io/badge/Framework-Express_5-yellow)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-brightgreen)
![JWT](https://img.shields.io/badge/Auth-JWT-orange)
![Cloudinary](https://img.shields.io/badge/Storage-Cloudinary-blueviolet)
![Vercel](https://img.shields.io/badge/Deployment-Vercel-black)

Re3aya Backend is a RESTful API for hospital appointment management, supporting role-based access, JWT authentication, Google OAuth, and secure image uploads.

---

## 🚀 Live API

Backend API: https://re3aya-backend.vercel.app/api  

---

## 🛠 Tech Stack

- Node.js
- Express 5
- Mongoose
- JWT Authentication
- bcryptjs
- Multer + Cloudinary (Image Upload)
- express-rate-limit + hpp
- CORS allowlist

---

## 📂 Project Structure

```
back/
├── config/       # DB + Cloudinary config
├── controllers/  # Business logic per domain
├── middleware/   # Auth, RBAC, upload
├── models/       # MongoDB schemas
├── routes/       # REST API routes
├── server.js     # App bootstrap
└── vercel.json   # Deployment config
```

---

## ⚙️ Installation & Setup

```bash
git clone https://github.com/KareemHossny/Re3aya-Backend.git
cd back
npm install
npm run dev
```

Backend `.env` variables:

```
PORT=5000
NODE_ENV=development
MONGO_URI=<your_mongo_uri>
JWT_SECRET=<your_jwt_secret>
JWT_EXPIRE=7d
GOOGLE_CLIENT_ID=<your_google_client_id>
CLOUDINARY_CLOUD_NAME=<your_cloud_name>
CLOUDINARY_API_KEY=<your_api_key>
CLOUDINARY_API_SECRET=<your_api_secret>
ADMIN_EMAIL=<admin_email>
ADMIN_PASSWORD=<admin_password>
```

---

## 👨‍💻 Author

Kareem Hossny – Full Stack MERN Developer
