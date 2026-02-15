require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');

const db = require('./config/db');
const authRoutes = require('./routes/auth');
const grievancesRoutes = require('./routes/grievances');
const academicsRoutes = require('./routes/academics');
const opportunitiesRoutes = require('./routes/opportunities');
const announcementsRoutes = require('./routes/announcements');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*' }
});
app.set('io', io);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
app.use('/api/grievances', grievancesRoutes);
app.use('/api/academics', academicsRoutes);
app.use('/api/opportunities', opportunitiesRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  console.log('-------------------------------------------');
  console.log(`  Campus Ecosystem server running`);
  console.log(`  http://localhost:${PORT}`);
  console.log('-------------------------------------------');
  try {
    const [rows] = await db.query('SELECT 1');
    console.log(`  [OK] Database connected (${process.env.DB_NAME || 'campus_ecosystem'})`);
  } catch (err) {
    console.log(`  [FAIL] Database connection error: ${err.message}`);
  }
  console.log('-------------------------------------------');
});
