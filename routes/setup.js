const express = require('express');
const router = express.Router();
const { equipPool } = require('../db');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const requireAuth = require('../middleware/auth');

function requireAdmin(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
    }
    if (req.session.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
}

// GET /api/setup/init - create all tables (run once)
router.get('/init', requireAuth, requireAdmin, async (req, res) => {
    try {
        const sql = fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8');
        // Split by semicolon and run each statement
        const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith('--') && !s.startsWith('SET'));
        const results = [];
        for (const stmt of statements) {
            try {
                await equipPool.query(stmt);
                results.push({ ok: true, stmt: stmt.substring(0, 60) });
            } catch (e) {
                results.push({ ok: false, stmt: stmt.substring(0, 60), error: e.message });
            }
        }
        res.json({ success: true, results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Setup multer for logo upload
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../public'));
    },
    filename: function (req, file, cb) {
        cb(null, 'logo.png'); // Overwrite the existing logo.png
    }
});
const upload = multer({ storage: storage });

// Helper to read and parse .env
function readEnv() {
    const envPath = path.join(__dirname, '../.env');
    if (!fs.existsSync(envPath)) return {};
    const content = fs.readFileSync(envPath, 'utf8');
    const config = {};
    content.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
            config[match[1].trim()] = match[2].trim();
        }
    });
    return config;
}

// Helper to write to .env
function writeEnv(newConfig) {
    const envPath = path.join(__dirname, '../.env');
    const currentConfig = readEnv();
    const finalConfig = { ...currentConfig, ...newConfig };

    let content = '';
    for (const [key, value] of Object.entries(finalConfig)) {
        content += `${key}=${value}\n`;
    }
    fs.writeFileSync(envPath, content, 'utf8');
}

// GET /api/setup/config - Read current settings
router.get('/config', requireAuth, requireAdmin, (req, res) => {
    try {
        const config = readEnv();
        res.json({
            success: true,
            config: {
                DB_HOST: config.DB_HOST || '',
                DB_USER: config.DB_USER || '',
                DB_HOS: config.DB_HOS || '',
                DB_EQUIPMENT: config.DB_EQUIPMENT || '',
                LOGO_WIDTH: config.LOGO_WIDTH || '250'
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/setup/config - Update settings
router.post('/config', requireAuth, requireAdmin, (req, res) => {
    try {
        const updates = req.body;

        // Only allow updating specific keys
        const allowedKeys = ['DB_HOST', 'DB_USER', 'DB_PASS', 'DB_HOS', 'DB_EQUIPMENT', 'LOGO_WIDTH'];
        const newConfig = {};

        for (const key of allowedKeys) {
            if (updates[key] !== undefined) {
                newConfig[key] = updates[key];
            }
        }

        writeEnv(newConfig);

        res.json({ success: true, message: 'Settings updated gracefully.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/setup/logo - Upload new logo
router.post('/logo', requireAuth, requireAdmin, upload.single('logo'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded.' });
        }
        res.json({ success: true, message: 'Logo updated successfully!', timestamp: Date.now() });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
