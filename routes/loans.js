const express = require('express');
const router = express.Router();
const { equipPool } = require('../db');
const requireAuth = require('../middleware/auth');

// GET /api/loans - list with filters
router.get('/', requireAuth, async (req, res) => {
    try {
        const { status, dept_id, equipment_id } = req.query;
        let where = [];
        let params = [];
        if (status) { where.push('l.status = ?'); params.push(status); }
        if (dept_id) { where.push('(l.from_dept_id = ? OR l.to_dept_id = ?)'); params.push(dept_id, dept_id); }
        if (equipment_id) { where.push('l.equipment_id = ?'); params.push(equipment_id); }

        const whereStr = where.length ? 'WHERE ' + where.join(' AND ') : '';
        const [rows] = await equipPool.query(`
      SELECT l.*,
        e.asset_no, e.asset_name, e.brand, e.model,
        fd.dept_name AS from_dept_name,
        td.dept_name AS to_dept_name
      FROM asset_loans l
      LEFT JOIN asset_equipment e ON l.equipment_id = e.id
      LEFT JOIN asset_departments fd ON l.from_dept_id = fd.id
      LEFT JOIN asset_departments td ON l.to_dept_id = td.id
      ${whereStr}
      ORDER BY l.loan_date DESC
      LIMIT 200
    `, params);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/loans - borrow
router.post('/', requireAuth, async (req, res) => {
    try {
        const { equipment_id, to_dept_id, expected_return_date, purpose, notes } = req.body;
        if (!equipment_id || !to_dept_id) {
            return res.status(400).json({ error: 'กรุณาระบุครุภัณฑ์และแผนกปลายทาง' });
        }

        // Check if equipment already on loan
        const [active] = await equipPool.query(
            'SELECT id FROM asset_loans WHERE equipment_id = ? AND status = "active" LIMIT 1', [equipment_id]
        );
        if (active.length) {
            return res.status(400).json({ error: 'ครุภัณฑ์นี้ถูกยืมอยู่แล้ว' });
        }

        // Get current dept
        const [eq] = await equipPool.query('SELECT current_dept_id FROM asset_equipment WHERE id = ?', [equipment_id]);
        const from_dept_id = eq.length ? eq[0].current_dept_id : null;

        const [result] = await equipPool.query(`
      INSERT INTO asset_loans (equipment_id, from_dept_id, to_dept_id, loan_date, expected_return_date, loan_by, purpose, notes)
      VALUES (?, ?, ?, NOW(), ?, ?, ?, ?)
    `, [equipment_id, from_dept_id, to_dept_id, expected_return_date || null, req.session.user.username, purpose, notes]);

        // Update equipment current dept
        await equipPool.query('UPDATE asset_equipment SET current_dept_id = ? WHERE id = ?', [to_dept_id, equipment_id]);

        res.json({ success: true, id: result.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/loans/:id/return
router.put('/:id/return', requireAuth, async (req, res) => {
    try {
        const [loan] = await equipPool.query('SELECT * FROM asset_loans WHERE id = ?', [req.params.id]);
        if (!loan.length) return res.status(404).json({ error: 'ไม่พบรายการ' });
        if (loan[0].status === 'returned') return res.status(400).json({ error: 'คืนแล้ว' });

        await equipPool.query(
            'UPDATE asset_loans SET status="returned", actual_return_date=NOW(), return_by=? WHERE id=?',
            [req.session.user.username, req.params.id]
        );

        // Restore equipment to home dept
        const [eq] = await equipPool.query('SELECT home_dept_id FROM asset_equipment WHERE id = ?', [loan[0].equipment_id]);
        const restoreDept = eq.length ? eq[0].home_dept_id : loan[0].from_dept_id;
        await equipPool.query('UPDATE asset_equipment SET current_dept_id = ? WHERE id = ?', [restoreDept, loan[0].equipment_id]);

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/loans/available?dept_id=&date= - available equipment for a dept on a date
router.get('/available', requireAuth, async (req, res) => {
    try {
        const { dept_id, date } = req.query;
        const searchDate = date || new Date().toISOString().split('T')[0];
        const deptFilter = dept_id ? ' AND e.current_dept_id = ?' : '';
        const queryParams = dept_id ? [searchDate, searchDate, dept_id] : [searchDate, searchDate];

        const [rows] = await equipPool.query(`
      SELECT e.id, e.asset_no, e.asset_name, e.brand, e.model, e.status,
        d.dept_name AS current_dept_name
      FROM asset_equipment e
      LEFT JOIN asset_departments d ON e.current_dept_id = d.id
      WHERE e.status = 'active'
        AND e.id NOT IN (
          SELECT equipment_id FROM asset_loans
          WHERE status = 'active'
          AND DATE(loan_date) <= ? AND (expected_return_date IS NULL OR expected_return_date >= ?)
        )
        ${deptFilter}
      ORDER BY e.asset_name
    `, queryParams);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
