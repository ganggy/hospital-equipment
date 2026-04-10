const express = require('express');
const router = express.Router();
const { equipPool } = require('../db');
const requireAuth = require('../middleware/auth');

const DEFAULT_CATEGORIES = [
    ['คอมพิวเตอร์ตั้งโต๊ะ', 'Desktop PC'],
    ['โน้ตบุ๊ก', 'Notebook / Laptop'],
    ['เครื่องพิมพ์', 'Printer'],
    ['สแกนเนอร์', 'Scanner'],
    ['จอมอนิเตอร์', 'Monitor / Display'],
    ['UPS', 'เครื่องสำรองไฟ'],
    ['เครือข่าย', 'Switch, Router, Access Point'],
    ['โปรเจคเตอร์', 'Projector'],
    ['สมาร์ทโฟน/แท็บเล็ต', 'Mobile Device'],
    ['อื่นๆ', 'อุปกรณ์อื่นๆ']
];

async function ensureDefaultCategories() {
    const [[{ total }]] = await equipPool.query(
        "SELECT COUNT(*) AS total FROM asset_categories WHERE TRIM(COALESCE(name, '')) <> ''"
    );
    if (total > 0) return;

    for (const [name, description] of DEFAULT_CATEGORIES) {
        await equipPool.query(
            'INSERT INTO asset_categories (name, description) VALUES (?, ?)',
            [name, description]
        );
    }
}

router.get('/', requireAuth, async (req, res) => {
    try {
        await ensureDefaultCategories();
        const [rows] = await equipPool.query(
            "SELECT * FROM asset_categories WHERE TRIM(COALESCE(name, '')) <> '' ORDER BY name"
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { name, description } = req.body;
        if (!name || !String(name).trim()) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อหมวดหมู่' });
        }
        const [result] = await equipPool.query(
            'INSERT INTO asset_categories (name, description) VALUES (?, ?)', [String(name).trim(), description]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
