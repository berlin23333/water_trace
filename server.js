// server.js
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001; // 注意：本地用 3001，避免和前端冲突

// 允许跨域（开发时需要）
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

app.use(express.json());

// 使用本地 SQLite 文件（开发时持久化）
const dbPath = path.join(__dirname, 'water.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('DB error:', err);
  else console.log('✅ Connected to local SQLite database');
});

// 创建表
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS water_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    date TEXT NOT NULL,
    count INTEGER DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_user_date ON water_log(user, date)`);
});

// 获取今日数据
app.get('/api/today', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  db.all(
    `SELECT user, COALESCE(SUM(count), 0) as total 
     FROM water_log 
     WHERE date = ? 
     GROUP BY user 
     ORDER BY total DESC`,
    [today],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// 喝水接口
app.post('/api/drink', (req, res) => {
  const { user } = req.body;
  if (!user || typeof user !== 'string' || user.length > 20 || user.trim() === '') {
    return res.status(400).json({ error: '用户名无效' });
  }
  const cleanUser = user.trim();
  const today = new Date().toISOString().split('T')[0];

  const sql = `
    INSERT INTO water_log (user, date, count)
    VALUES (?, ?, 1)
    ON CONFLICT(user, date) DO UPDATE SET
      count = count + 1,
      updated_at = CURRENT_TIMESTAMP
  `;

  db.run(sql, [cleanUser, today], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, user: cleanUser, date: today });
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 后端运行中 → http://localhost:${PORT}`);
});