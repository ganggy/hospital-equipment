const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const { equipPool } = require('../db');
const requireAuth = require('../middleware/auth');

function buildCategoryToken(categoryName, categoryId) {
    const asciiToken = (categoryName || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (asciiToken) return asciiToken;
    if (categoryId) return `CAT${categoryId}`;
    return 'GEN';
}

async function getCategoryInfo(categoryId) {
    if (!categoryId) {
        return { id: null, name: 'ไม่ระบุหมวดหมู่', token: 'GEN' };
    }
    const [rows] = await equipPool.query('SELECT id, name FROM asset_categories WHERE id = ? LIMIT 1', [categoryId]);
    if (!rows.length) {
        return { id: categoryId, name: 'ไม่พบหมวดหมู่', token: `CAT${categoryId}` };
    }
    return {
        id: rows[0].id,
        name: rows[0].name,
        token: buildCategoryToken(rows[0].name, rows[0].id)
    };
}

async function generateAutoAssetNo(categoryId) {
    const category = await getCategoryInfo(categoryId);
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const base = `AUTO-${category.token}-${yy}${mm}`;

    const [rows] = await equipPool.query(
        'SELECT asset_no FROM asset_equipment WHERE asset_no LIKE ? ORDER BY id DESC LIMIT 1',
        [`${base}-%`]
    );

    let next = 1;
    if (rows.length && rows[0].asset_no) {
        const parts = String(rows[0].asset_no).split('-');
        const last = parseInt(parts[parts.length - 1], 10);
        if (!Number.isNaN(last)) next = last + 1;
    }

    return {
        assetNo: `${base}-${String(next).padStart(4, '0')}`,
        categoryName: category.name
    };
}

// GET /api/equipment/generate-asset-no?category_id=
router.get('/generate-asset-no', requireAuth, async (req, res) => {
    try {
        const categoryId = req.query.category_id || null;
        const generated = await generateAutoAssetNo(categoryId);
        res.json({
            asset_no: generated.assetNo,
            warning: `เลขนี้ถูกสร้างอัตโนมัติ เนื่องจากไม่มีเลขครุภัณฑ์จริง (หมวดหมู่: ${generated.categoryName})`
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/equipment/by-asset-no?asset_no=
router.get('/by-asset-no', requireAuth, async (req, res) => {
    try {
        const assetNo = (req.query.asset_no || '').trim();
        if (!assetNo) {
            return res.status(400).json({ error: 'กรุณาระบุเลขครุภัณฑ์' });
        }
        const [rows] = await equipPool.query(
            'SELECT id, asset_no, asset_name FROM asset_equipment WHERE asset_no = ? LIMIT 1',
            [assetNo]
        );
        if (!rows.length) {
            return res.status(404).json({ error: 'ไม่พบเลขครุภัณฑ์นี้ในระบบ' });
        }
        return res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/equipment - list with search & filter
router.get('/', requireAuth, async (req, res) => {
    try {
        const { search, category_id, dept_id, status, page = 1, limit = 50 } = req.query;
        let where = [];
        let params = [];

        if (search) {
            where.push('(e.asset_no LIKE ? OR e.asset_name LIKE ? OR e.brand LIKE ? OR e.serial_no LIKE ? OR e.model LIKE ?)');
            const s = `%${search}%`;
            params.push(s, s, s, s, s);
        }
        if (category_id) { where.push('e.category_id = ?'); params.push(category_id); }
        if (dept_id) { where.push('e.current_dept_id = ?'); params.push(dept_id); }
        if (status) { where.push('e.status = ?'); params.push(status); }

        const whereStr = where.length ? 'WHERE ' + where.join(' AND ') : '';
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const [rows] = await equipPool.query(`
      SELECT e.*, c.name AS category_name,
        hd.dept_name AS home_dept_name,
        cd.dept_name AS current_dept_name
      FROM asset_equipment e
      LEFT JOIN asset_categories c ON e.category_id = c.id
      LEFT JOIN asset_departments hd ON e.home_dept_id = hd.id
      LEFT JOIN asset_departments cd ON e.current_dept_id = cd.id
      ${whereStr}
      ORDER BY e.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), offset]);

        const [[{ total }]] = await equipPool.query(
            `SELECT COUNT(*) AS total FROM asset_equipment e ${whereStr}`, params
        );

        res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/equipment/:id
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query(`
      SELECT e.*, c.name AS category_name,
        hd.dept_name AS home_dept_name,
        cd.dept_name AS current_dept_name
      FROM asset_equipment e
      LEFT JOIN asset_categories c ON e.category_id = c.id
      LEFT JOIN asset_departments hd ON e.home_dept_id = hd.id
      LEFT JOIN asset_departments cd ON e.current_dept_id = cd.id
      WHERE e.id = ?
    `, [req.params.id]);
        if (!rows.length) return res.status(404).json({ error: 'ไม่พบข้อมูล' });

        // Get repair history
        const [repairs] = await equipPool.query(
            'SELECT * FROM asset_repairs WHERE equipment_id = ? ORDER BY repair_date DESC', [req.params.id]
        );
        // Get loan history
        const [loans] = await equipPool.query(`
      SELECT l.*, fd.dept_name AS from_dept, td.dept_name AS to_dept
      FROM asset_loans l
      LEFT JOIN asset_departments fd ON l.from_dept_id = fd.id
      LEFT JOIN asset_departments td ON l.to_dept_id = td.id
      WHERE l.equipment_id = ? ORDER BY l.loan_date DESC
    `, [req.params.id]);

        res.json({ ...rows[0], repairs, loans });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/equipment
router.post('/', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์ในการเพิ่มข้อมูลครุภัณฑ์' });
        }
        const {
            asset_no, asset_name, category_id, brand, model, serial_no,
            spec, purchase_date, purchase_price, warranty_expire,
            home_dept_id, current_dept_id, status, notes
        } = req.body;

        if (!asset_name) {
            return res.status(400).json({ error: 'กรุณากรอกชื่อครุภัณฑ์' });
        }

        const manualAssetNo = (asset_no || '').trim();
        const isAutoGenerated = manualAssetNo.length === 0;
        let attempts = 0;
        const maxAttempts = 5;
        let result;
        let finalAssetNo = manualAssetNo;
        let finalNotes = notes;
        let autoWarning = null;

        while (attempts < maxAttempts) {
            attempts += 1;
            if (isAutoGenerated) {
                const generated = await generateAutoAssetNo(category_id || null);
                finalAssetNo = generated.assetNo;
                autoWarning = `เลขนี้ถูกสร้างอัตโนมัติ เนื่องจากไม่มีเลขครุภัณฑ์จริง (หมวดหมู่: ${generated.categoryName})`;
                const autoNote = `[AUTO-ASSET-NO] ${autoWarning}`;
                finalNotes = notes ? `${autoNote}\n${notes}` : autoNote;
            }

            try {
                [result] = await equipPool.query(`
                  INSERT INTO asset_equipment
                    (asset_no, asset_name, category_id, brand, model, serial_no, spec,
                     purchase_date, purchase_price, warranty_expire, home_dept_id, current_dept_id, status, notes, created_by)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    finalAssetNo, asset_name, category_id || null, brand, model, serial_no, spec,
                    purchase_date || null, purchase_price || 0, warranty_expire || null,
                    home_dept_id || null, current_dept_id || null, status || 'active', finalNotes,
                    req.session.user.username
                ]);
                break;
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY' && isAutoGenerated) {
                    continue;
                }
                throw err;
            }
        }

        if (!result) {
            return res.status(500).json({ error: 'ไม่สามารถสร้างเลขครุภัณฑ์อัตโนมัติได้ กรุณาลองใหม่อีกครั้ง' });
        }

        res.json({
            success: true,
            id: result.insertId,
            asset_no: finalAssetNo,
            auto_generated: isAutoGenerated,
            warning: autoWarning
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'เลขครุภัณฑ์นี้มีในระบบแล้ว' });
        }
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/equipment/:id
router.put('/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์ในการแก้ไขข้อมูลครุภัณฑ์' });
        }
        const {
            asset_no, asset_name, category_id, brand, model, serial_no,
            spec, purchase_date, purchase_price, warranty_expire,
            home_dept_id, current_dept_id, status, notes
        } = req.body;

        if (!asset_no || !String(asset_no).trim() || !asset_name || !String(asset_name).trim()) {
            return res.status(400).json({ error: 'กรุณาระบุเลขครุภัณฑ์และชื่อครุภัณฑ์ให้ครบถ้วน' });
        }

        await equipPool.query(`
      UPDATE asset_equipment SET
        asset_no=?, asset_name=?, category_id=?, brand=?, model=?, serial_no=?, spec=?,
        purchase_date=?, purchase_price=?, warranty_expire=?,
        home_dept_id=?, current_dept_id=?, status=?, notes=?
      WHERE id=?
    `, [
            asset_no, asset_name, category_id || null, brand, model, serial_no, spec,
            purchase_date || null, purchase_price || 0, warranty_expire || null,
            home_dept_id || null, current_dept_id || null, status, notes,
            req.params.id
        ]);

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/equipment/:id
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') {
            return res.status(403).json({ error: 'ไม่มีสิทธิ์ในการลบข้อมูลครุภัณฑ์' });
        }
        await equipPool.query('DELETE FROM asset_equipment WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/equipment/:id/qr - generate QR code as base64 PNG
router.get('/:id/qr', requireAuth, async (req, res) => {
    try {
        const [rows] = await equipPool.query('SELECT id, asset_no, asset_name FROM asset_equipment WHERE id = ?', [req.params.id]);
        if (!rows.length) return res.status(404).json({ error: 'ไม่พบข้อมูล' });

        const eq = rows[0];
        const qrData = JSON.stringify({ id: eq.id, asset_no: eq.asset_no });
        const qrBase64 = await QRCode.toDataURL(qrData, {
            width: 300,
            margin: 2,
            color: { dark: '#005c5c', light: '#ffffff' }
        });

        res.json({ qr: qrBase64, asset_no: eq.asset_no, asset_name: eq.asset_name });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
