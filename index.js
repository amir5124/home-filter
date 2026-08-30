const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ===== KONFIGURASI DATABASE =====
const dbConfig = {
  host: process.env.DB_HOST || 'ogook08kkwo48gs8w40480wo',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'LAdtQ2BtdCci13JlMPFeBMTkjlYw7kOrPc7atg3m55cpRodkdsw1TYD2mBsp8I7A',
  database: process.env.DB_NAME || 'filter',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool;

// ===== INISIALISASI DATABASE =====
async function initDatabase() {
  try {
    // Buat koneksi pool
    pool = mysql.createPool(dbConfig);
    console.log('✅ MySQL connected successfully');
    
    // Buat tabel jika belum ada
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS user_cities (
        id INT PRIMARY KEY AUTO_INCREMENT,
        username VARCHAR(100) UNIQUE NOT NULL,
        city_name VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_username (username)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `;
    
    await pool.query(createTableQuery);
    console.log('✅ Table user_cities created/verified');
    
    return pool;
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    process.exit(1);
  }
}

// ===== API ENDPOINTS =====

// 1. GET - Ambil data user
app.get('/api/user/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    const [rows] = await pool.query(
      'SELECT * FROM user_cities WHERE username = ?',
      [username]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'User tidak ditemukan' 
      });
    }
    
    res.json({ 
      success: true, 
      data: rows[0] 
    });
    
  } catch (error) {
    console.error('Error GET /api/user:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 2. POST - Simpan atau update data user
app.post('/api/user', async (req, res) => {
  try {
    const { username, city_name } = req.body;
    
    if (!username || !city_name) {
      return res.status(400).json({ 
        success: false, 
        error: 'Username dan city_name wajib diisi' 
      });
    }

    // Cek apakah user sudah ada
    const [existing] = await pool.query(
      'SELECT * FROM user_cities WHERE username = ?',
      [username]
    );

    if (existing.length > 0) {
      // Update jika sudah ada
      await pool.query(
        'UPDATE user_cities SET city_name = ? WHERE username = ?',
        [city_name, username]
      );
      
      res.json({ 
        success: true, 
        message: 'Data berhasil diupdate',
        data: { username, city_name }
      });
    } else {
      // Insert baru
      const [result] = await pool.query(
        'INSERT INTO user_cities (username, city_name) VALUES (?, ?)',
        [username, city_name]
      );
      
      res.json({ 
        success: true, 
        message: 'Data berhasil disimpan',
        data: { id: result.insertId, username, city_name }
      });
    }
    
  } catch (error) {
    console.error('Error POST /api/user:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 3. DELETE - Hapus data user
app.delete('/api/user/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    const [result] = await pool.query(
      'DELETE FROM user_cities WHERE username = ?',
      [username]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'User tidak ditemukan' 
      });
    }
    
    res.json({ 
      success: true, 
      message: 'Data berhasil dihapus' 
    });
    
  } catch (error) {
    console.error('Error DELETE /api/user:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 4. GET - Ambil semua data (untuk admin)
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM user_cities ORDER BY created_at DESC'
    );
    
    res.json({ 
      success: true, 
      data: rows 
    });
    
  } catch (error) {
    console.error('Error GET /api/users:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 5. GET - Check health
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ 
      status: 'ok', 
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      database: 'disconnected',
      error: error.message
    });
  }
});

// ===== START SERVER =====
async function startServer() {
  await initDatabase();
  
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📡 API endpoints:`);
    console.log(`   GET    /api/user/:username`);
    console.log(`   POST   /api/user`);
    console.log(`   DELETE /api/user/:username`);
    console.log(`   GET    /api/users`);
    console.log(`   GET    /api/health`);
  });
}

startServer().catch(console.error);

// ===== GRACEFUL SHUTDOWN =====
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (pool) {
    await pool.end();
    console.log('✅ Database pool closed');
  }
  process.exit(0);
});