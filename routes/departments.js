const express = require('express');
const router = express.Router();
const { equipPool, hosPool } = require('../db');
const requireAuth = require('../middleware/auth');

// GET /api/departments
router.get('/', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(
            'SELECT * FROM asset_departments WHERE is_active=1 ORDER BY dept_name'
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/departments
router.post('/', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { dept_code, dept_name, location, contact_person, phone } = req.body;
        if (!dept_name) return res.status(400).json({ error: 'กรุณากรอกชื่อแผนก' });
        const [result] = await equipPool.query(
            'INSERT INTO asset_departments (dept_code, dept_name, location, contact_person, phone) VALUES (?, ?, ?, ?, ?)',
            [dept_code, dept_name, location, contact_person, phone]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/departments/:id
router.put('/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { dept_code, dept_name, location, contact_person, phone, is_active } = req.body;
        await equipPool.query(
            'UPDATE asset_departments SET dept_code=?, dept_name=?, location=?, contact_person=?, phone=?, is_active=? WHERE id=?',
            [dept_code, dept_name, location, contact_person, phone, is_active ?? 1, req.params.id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/departments/:id
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        await equipPool.query('UPDATE asset_departments SET is_active=0 WHERE id=?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/departments/sync - pull from HosXP clinic table
router.get('/sync-hosxp', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const [clinics] = await hosPool.query(
            'SELECT clinic AS dept_code, name AS dept_name FROM clinic ORDER BY name LIMIT 200'
        );
        // Upsert
        let imported = 0;
        let updated = 0;
        for (const c of clinics) {
            const [existing] = await equipPool.query(
                'SELECT id FROM asset_departments WHERE dept_code = ?', [c.dept_code]
            );
            if (!existing.length) {
                await equipPool.query(
                    'INSERT INTO asset_departments (dept_code, dept_name, is_active) VALUES (?, ?, 1)',
                    [c.dept_code, c.dept_name]
                );
                imported++;
            } else {
                // Update name to fix any previous encoding issues and ensure it's active
                await equipPool.query(
                    'UPDATE asset_departments SET dept_name = ?, is_active = 1 WHERE id = ?',
                    [c.dept_name, existing[0].id]
                );
                updated++;
            }
        }
        res.json({ success: true, imported, updated, total: clinics.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
