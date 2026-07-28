# Re3aya Center – Backend

![Node](https://img.shields.io/badge/Backend-Node.js-green)
![Express](https://img.shields.io/badge/Framework-Express_5-yellow)
![Supabase](https://img.shields.io/badge/Database-Supabase_PostgreSQL-3ECF8E)
![JWT](https://img.shields.io/badge/Auth-JWT-orange)
![Cloudinary](https://img.shields.io/badge/Storage-Cloudinary-blueviolet)
![Vercel](https://img.shields.io/badge/Deployment-Vercel-black)

Re3aya Backend is a RESTful API for hospital appointment management, supporting role-based access, JWT authentication, Google OAuth, and secure image uploads.

---

## 🚀 Live API

Backend API: https://reaaya-back.vercel.app/api  

---

## 🛠 Tech Stack

- Node.js
- Express 5 (serverless on Vercel via `@vercel/node`)
- Supabase PostgreSQL (service_role key, custom JWT auth, no RLS)
- JWT Authentication + bcryptjs
- Google OAuth
- Multer + Cloudinary (Image Upload)
- express-rate-limit + hpp
- CORS allowlist

---

## 📂 Project Structure

```
back/
├── config/       # Supabase + Cloudinary config
├── controllers/  # Business logic per domain
├── middleware/    # Auth, RBAC, upload
├── routes/       # REST API routes
├── server.js     # App bootstrap (guarded for serverless)
└── vercel.json   # Deployment config
```

> No models directory — raw SQL queries are used via the Supabase JS client.

---

## ⚙️ Installation & Setup

```bash
git clone https://github.com/KareemHossny/reaaya-back.git
cd reaaya-back
npm install
npm run dev
```

Before running, apply the schema to your Supabase project:

```bash
psql -U your_user -d your_db -f supabase-schema.sql
```

Seed mock data (optional, password `Password123` for all mock users):

```bash
psql -U your_user -d your_db -f supabase-mock-data.sql
```

Backend `.env` variables:

```
PORT=5000
NODE_ENV=development
SUPABASE_URL=<your_supabase_url>
SUPABASE_SERVICE_KEY=<your_service_role_key>
JWT_SECRET=<your_jwt_secret>
JWT_EXPIRE=7d
GOOGLE_CLIENT_ID=<your_google_client_id>
CLOUDINARY_CLOUD_NAME=<your_cloud_name>
CLOUDINARY_API_KEY=<your_api_key>
CLOUDINARY_API_SECRET=<your_api_secret>
ADMIN_EMAIL=admin@re3aya.com
ADMIN_PASSWORD=<your_admin_password>
```

> The admin user is seeded automatically on first server start.

---

## 👨‍💻 Author

Kareem Hossny – Full Stack Developer
