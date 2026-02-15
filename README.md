# Campus Digital Ecosystem

A unified web platform for campus life: role-based auth, grievance management, academic resources, course tracking, and internship/research opportunities. Built with **HTML, CSS, JavaScript** (frontend) and **Node.js** (backend), **MySQL** (database). Responsive UI with **realtime** updates via Socket.io.

## Prerequisites

- **Node.js** (v16 or newer) – [nodejs.org](https://nodejs.org)
- **MySQL** (e.g. MySQL 8 or MariaDB) – installed and running
- **VS Code** (or any editor) to run and edit the project

## Setup

### 1. Configure backend

Create `backend/.env` first (see step 2) so the init script can connect to MySQL.

### 2. Create the database and tables

**Option A – Using Node (recommended):** From the `backend` folder, run:

```bash
cd backend
npm run init-db
```

This creates the `campus_ecosystem` database and all tables (e.g. `users`). If you see "Table 'campus_ecosystem.users' doesn't exist", run this step.

**Option B – Using MySQL directly:** Run the schema file in MySQL:

```bash
mysql -u root -p < database/schema.sql
```

Or in MySQL shell: `source path/to/erp/database/schema.sql`

### 3. Configure backend (if not done)

1. In the project folder, go to `backend` and copy the example env file:

```bash
cd backend
copy .env.example .env
```

2. Edit `backend/.env` and set your MySQL password and optional settings:

```
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=campus_ecosystem
JWT_SECRET=your_super_secret_jwt_key_change_in_production
```

### 4. Install dependencies and seed admin

In the `backend` folder:

```bash
npm install
npm install
```

Default admin account after seeding:

- **Email:** `admin@campus.edu`
- **Password:** `admin123`

### 5. Run the application

From the `backend` folder:

```bash
npm start
```

Or from the project root:

```bash
cd backend && npm start
```

Server runs at **http://localhost:3000**.

- **Frontend:** Open http://localhost:3000 in a browser (login/register and app).
- **API:** Same origin (e.g. http://localhost:3000/api/...).
- **Realtime:** Socket.io connects automatically to the same server.

## Running in VS Code

1. Open the project folder in VS Code: `File → Open Folder` → select the `erp` folder.
2. Open a terminal in VS Code: `` Ctrl+` `` or `Terminal → New Terminal`.
3. Ensure MySQL is running and the database is created (step 1 above).
4. Configure `backend/.env` (step 2).
5. In the terminal:

```bash
cd backend
npm install
node seed.js
npm start
```

6. In the browser go to: **http://localhost:3000**

## Project structure

```
erp/
├── backend/
│   ├── config/db.js       # MySQL connection pool
│   ├── middleware/auth.js # JWT auth & role check
│   ├── routes/
│   │   ├── auth.js
│   │   ├── grievances.js
│   │   ├── academics.js
│   │   ├── opportunities.js
│   │   └── announcements.js
│   ├── server.js          # Express + Socket.io
│   ├── seed.js            # Create default admin
│   └── package.json
├── frontend/
│   ├── index.html         # Login / Register
│   ├── app.html           # Dashboard & all modules
│   ├── css/style.css      # Responsive styles
│   └── js/
│       ├── config.js      # API base URL & token
│       ├── auth.js        # Login/register
│       └── app.js         # Dashboard, grievances, academics, opportunities, announcements, realtime
├── database/
│   └── schema.sql         # MySQL schema
└── README.md
```

## Features

- **Role-based authentication:** Student, Faculty, Authority, Admin (register or use admin after seed).
- **Grievance management:** Submit grievances; Authority/Admin update status (Submitted → Under Review → In Progress → Resolved/Rejected) and add responses.
- **Academic module:** Courses, enrollments, and resources (notes, videos, assignments); Faculty/Admin add courses and resources.
- **Internship/Research portal:** List and filter opportunities; Faculty/Authority/Admin post new ones.
- **Announcements:** Campus-wide announcements; Faculty/Authority/Admin can create.
- **Realtime:** New/updated grievances, opportunities, announcements, courses, and resources appear without refresh (Socket.io).

## API overview

All API routes are under `/api`. Use header `Authorization: Bearer <token>` after login.

- `POST /api/auth/register` – Register
- `POST /api/auth/login` – Login
- `GET /api/auth/me` – Current user (with token)
- `GET/POST /api/grievances` – List / create
- `PATCH /api/grievances/:id/status` – Update status (Authority/Admin)
- `GET /api/academics/courses`, `POST /api/academics/courses`
- `GET/POST /api/academics/enrollments`
- `GET/POST /api/academics/resources`
- `GET/POST /api/opportunities`, `PATCH /api/opportunities/:id`
- `GET/POST /api/announcements`

Frontend and backend are connected by serving the frontend from the same Node server and using the same origin for API and Socket.io.
