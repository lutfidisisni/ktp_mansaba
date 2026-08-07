
require('dotenv').config(); // Load environment variables from .env file

const express = require('express');
const cors = require('cors');
const path = require('path');
const { sequelize } = require('./models'); // Import sequelize instance

// Import Rute
const authRoutes = require('./routes/authRoutes');
const classRoutes = require('./routes/classRoutes');
const studentRoutes = require('./routes/studentRoutes');
const photoRoutes = require('./routes/photoRoutes');
const cardSettingsRoutes = require('./routes/cardSettingsRoutes');
const backupRoutes = require('./routes/backupRoutes');

const app = express();
const PORT = process.env.PORT || 3006;

// Middleware
// Konfigurasi CORS yang lebih spesifik jika diperlukan, misal:
// app.use(cors({ origin: 'http://localhost:3000' })); // Ganti dengan URL frontend Anda
app.use(cors()); 
app.use(express.json({ limit: '50mb' })); // Untuk parsing application/json, ditambah limit untuk restore backup besar
app.use(express.urlencoded({ extended: true, limit: '50mb' })); // Untuk parsing application/x-www-form-urlencoded

// Menyajikan file statis dari folder 'uploads' (jika gambar disimpan di server)
// Pastikan folder 'uploads' ada di root direktori backend
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rute API
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/classes', classRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/photos', photoRoutes);
app.use('/api/v1/card-settings', cardSettingsRoutes);
app.use('/api/v1/backup', backupRoutes);

// Basic route
app.get('/', (req, res) => {
  res.send('KTS Backend API is running!');
});

// Error Handling Middleware (Sederhana)
app.use((err, req, res, next) => {
  console.error("Global Error Handler:", err);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({ 
    status: 'error',
    statusCode: statusCode,
    message: err.message || 'Terjadi kesalahan pada server!',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }) // Show stack in dev
  });
});

const { autoSeedDatabase } = require('./autoSeed');

// Sinkronisasi database dan jalankan server dengan retry mechanism
async function startServer(maxRetries = 12, retryDelayMs = 3000) {
  let retries = maxRetries;
  while (retries > 0) {
    try {
      await sequelize.authenticate();
      console.log('Koneksi ke database berhasil.');
      
      // Otomatis seeding jika database baru pertama kali dijalankan / kosong
      await autoSeedDatabase();

      app.listen(PORT, () => {
        console.log(`Server KTS Backend berjalan di http://localhost:${PORT}`);
      });
      return;
    } catch (error) {
      console.error(`[DB-Init] Menunggu koneksi database (${retries}x percobaan lagi):`, error.message);
      retries -= 1;
      if (retries === 0) {
        console.error('[DB-Init] Gagal terhubung ke database setelah beberapa kali percobaan.');
        process.exit(1);
      }
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
}

startServer();
