const express = require('express');
const router = express.Router();
const { equipPool } = require('../db');
const requireAuth = require('../middleware/auth');

// GET /api/reports/summary - overall stats
router.get('/summary', requireAuth, async (req, res) => {
    try {
        const [[totalEq]] = await equipPool.query('SELECT COUNT(*) AS total FROM asset_equipment');
        const [[activeEq]] = await equipPool.query('SELECT COUNT(*) AS total FROM asset_equipment WHERE status="active"');
        const [[brokenEq]] = await equipPool.query('SELECT COUNT(*) AS total FROM asset_equipment WHERE status="broken"');
        const [[retiredEq]] = await equipPool.query('SELECT COUNT(*) AS total FROM asset_equipment WHERE status="retired"');
        const [[onLoan]] = await equipPool.query('SELECT COUNT(*) AS total FROM asset_loans WHERE status="active"');
        const [[repairCost]] = await equipPool.query('SELECT COALESCE(SUM(cost),0) AS total FROM asset_repairs');
        const [[repairThisYear]] = await equipPool.query(
            'SELECT COUNT(*) AS total FROM asset_repairs WHERE YEAR(repair_date)=YEAR(NOW())'
        );

        res.json({
            total: totalEq.total,
            active: activeEq.total,
            broken: brokenEq.total,
            retired: retiredEq.total,
            on_loan: onLoan.total,
            repair_cost_total: repairCost.total,
            repairs_this_year: repairThisYear.total
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/reports/by-department
router.get('/by-department', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(`
      SELECT d.dept_name, d.id AS dept_id,
        COUNT(e.id) AS equipment_count,
        SUM(e.status='active') AS active_count,
        SUM(e.status='broken') AS broken_count,
        COALESCE(SUM(e.purchase_price),0) AS total_value
      FROM asset_departments d
      LEFT JOIN asset_equipment e ON e.current_dept_id = d.id
      GROUP BY d.id, d.dept_name
      ORDER BY equipment_count DESC
    `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/reports/by-category
router.get('/by-category', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(`
      SELECT c.name AS category_name, c.id,
        COUNT(e.id) AS equipment_count,
        COALESCE(SUM(e.purchase_price),0) AS total_value
      FROM asset_categories c
      LEFT JOIN asset_equipment e ON e.category_id = c.id
      GROUP BY c.id, c.name
      ORDER BY equipment_count DESC
    `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/reports/loans?month=&year=
router.get('/loans', requireAuth, async (req, res) => {
    try {
        const year = req.query.year || new Date().getFullYear();
        const [monthly] = await equipPool.query(`
      SELECT MONTH(loan_date) AS month, COUNT(*) AS loan_count,
        SUM(status='returned') AS returned_count
      FROM asset_loans
      WHERE YEAR(loan_date) = ?
      GROUP BY MONTH(loan_date)
      ORDER BY month
    `, [year]);

        const [byDept] = await equipPool.query(`
      SELECT d.dept_name, COUNT(l.id) AS loan_count
      FROM asset_loans l
      LEFT JOIN asset_departments d ON l.to_dept_id = d.id
      WHERE YEAR(l.loan_date) = ?
      GROUP BY l.to_dept_id ORDER BY loan_count DESC LIMIT 10
    `, [year]);

        res.json({ monthly, by_dept: byDept });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/reports/repairs?year=
router.get('/repairs', requireAuth, async (req, res) => {
    try {
        const year = req.query.year || new Date().getFullYear();
        const [monthly] = await equipPool.query(`
      SELECT MONTH(repair_date) AS month, COUNT(*) AS count, SUM(cost) AS total_cost
      FROM asset_repairs WHERE YEAR(repair_date) = ?
      GROUP BY MONTH(repair_date) ORDER BY month
    `, [year]);

        const [topRepaired] = await equipPool.query(`
      SELECT e.asset_no, e.asset_name, COUNT(r.id) AS repair_count, SUM(r.cost) AS total_cost
      FROM asset_repairs r
      LEFT JOIN asset_equipment e ON r.equipment_id = e.id
      WHERE YEAR(r.repair_date) = ?
      GROUP BY r.equipment_id ORDER BY repair_count DESC LIMIT 10
    `, [year]);

        res.json({ monthly, top_repaired: topRepaired });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/reports/warranty - equipment with expiring warranty
router.get('/warranty', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(`
      SELECT e.id, e.asset_no, e.asset_name, e.brand, e.model, e.warranty_expire,
        d.dept_name AS current_dept,
        DATEDIFF(e.warranty_expire, NOW()) AS days_remaining
      FROM asset_equipment e
      LEFT JOIN asset_departments d ON e.current_dept_id = d.id
      WHERE e.warranty_expire IS NOT NULL AND e.warranty_expire >= NOW()
      ORDER BY e.warranty_expire ASC LIMIT 50
    `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
