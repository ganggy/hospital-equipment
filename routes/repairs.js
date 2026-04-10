const express = require('express');
const router = express.Router();
const { equipPool } = require('../db');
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

// GET /api/repairs/equipment/:id
router.get('/equipment/:id', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(
            'SELECT * FROM asset_repairs WHERE equipment_id = ? ORDER BY repair_date DESC',
            [req.params.id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/repairs/equipment/:id
router.post('/equipment/:id', requireAuth, async (req, res) => {
    try {
        const {
            repair_date, problem_desc, fix_desc, parts_replaced,
            cost, technician, vendor, next_maintenance_date
        } = req.body;

        if (!repair_date) return res.status(400).json({ error: 'กรุณาระบุวันที่ซ่อม' });

        const [result] = await equipPool.query(`
      INSERT INTO asset_repairs
        (equipment_id, repair_date, problem_desc, fix_desc, parts_replaced, cost, technician, vendor, next_maintenance_date, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
            req.params.id, repair_date, problem_desc, fix_desc, parts_replaced,
            cost || 0, technician, vendor, next_maintenance_date || null, req.session.user.username
        ]);

        // If broken, update status
        if (req.body.mark_broken) {
            await equipPool.query('UPDATE asset_equipment SET status="broken" WHERE id=?', [req.params.id]);
        }

        res.json({ success: true, id: result.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/repairs/:id
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        await equipPool.query('DELETE FROM asset_repairs WHERE id=?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
