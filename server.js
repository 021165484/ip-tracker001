const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fetch = require('node-fetch');
const basicAuth = require('express-basic-auth');

const app = express();
const PORT = process.env.PORT || 3000;

// 環境變數設定 (Render 上設定)
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'password';
const IPINFO_TOKEN = process.env.IPINFO_TOKEN || '';

// 資料庫初始化
const db = new sqlite3.Database('./visitors.db');
db.run(`CREATE TABLE IF NOT EXISTS visitors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip TEXT,
    country TEXT,
    region TEXT,
    city TEXT,
    org TEXT,
    latitude REAL,
    longitude REAL,
    date TEXT
)`);

// 靜態檔案
app.use(express.static(path.join(__dirname, 'public')));

// 紀錄 IP 中介層
app.get('/track', async (req, res) => {
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    try {
        let country = '', region = '', city = '', org = '', latitude = 0, longitude = 0;
        if (IPINFO_TOKEN) {
            const geo = await fetch(`https://ipinfo.io/${ip}?token=${IPINFO_TOKEN}`);
            const data = await geo.json();
            country = data.country || '';
            region = data.region || '';
            city = data.city || '';
            org = data.org || '';
            if (data.loc) {
                const [lat, lon] = data.loc.split(',');
                latitude = parseFloat(lat);
                longitude = parseFloat(lon);
            }
        }
        db.run(`INSERT INTO visitors (ip, country, region, city, org, latitude, longitude, date) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
            [ip, country, region, city, org, latitude, longitude]);
    } catch (err) {
        console.error(err);
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 後台驗證
app.use('/admin', basicAuth({
    users: { [ADMIN_USER]: ADMIN_PASS },
    challenge: true
}));

// 後台資料 API
app.get('/admin/data', (req, res) => {
    db.all('SELECT * FROM visitors ORDER BY id DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
