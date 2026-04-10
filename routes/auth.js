const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { hosPool, equipPool } = require('../db');
const requireAuth = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'กรุณากรอก username และ password' });
    }
    try {
        // 1. Check local equipment database first
        const [localUsers] = await equipPool.query('SELECT * FROM asset_users WHERE username = ?', [username]);

        if (localUsers.length > 0) {
            // User exists locally
            const user = localUsers[0];
            const isMatch = await bcrypt.compare(password, user.password_hash);

            if (!isMatch) {
                return res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง (Equipment System)' });
            }

            // Login successful
            req.session.user = {
                id: user.id,
                username: user.username,
                fullname: user.fullname,
                department: user.department || '',
                role: user.role || 'user'
            };

            return res.json({ success: true, user: req.session.user });
        }

        // 2. Not found locally, it might be their first time logging in.
        // Let's verify if the username exists in HosXP.
        const [hosUsers] = await hosPool.query(
            'SELECT loginname, name, department FROM opduser WHERE loginname = ? LIMIT 1',
            [username]
        );

        if (hosUsers.length === 0) {
            return res.status(401).json({ error: 'ไม่พบผู้ใช้นี้ในระบบ HOSxP หรืองานครุภัณฑ์' });
        }

        // Username exists in HosXP, prompt for first-time password setup
        return res.json({
            requireSetup: true,
            message: 'นี่คือการเข้าใช้งานครั้งแรกของระบบครุภัณฑ์ กรุณาตั้งรหัสผ่านใหม่',
            username: hosUsers[0].loginname,
            fullname: hosUsers[0].name || hosUsers[0].loginname,
            department: hosUsers[0].department || ''
        });

    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ error: 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้' });
    }
});

// POST /api/auth/setup-password
router.post('/setup-password', async (req, res) => {
    const { username, newPassword } = req.body;
    if (!username || !newPassword) {
        return res.status(400).json({ error: 'ข้อมูลไม่ครบถ้วน' });
    }

    try {
        // Double check not already set up
        const [localUsers] = await equipPool.query('SELECT id FROM asset_users WHERE username = ?', [username]);
        if (localUsers.length > 0) {
            return res.status(400).json({ error: 'ผู้ใช้นี้มีการตั้งรหัสผ่านไปแล้ว กรุณาเข้าสู่ระบบตามปกติ หรือติดต่อ Admin' });
        }

        // Get details from HosXP
        const [hosUsers] = await hosPool.query(
            'SELECT loginname, name, department FROM opduser WHERE loginname = ? LIMIT 1',
            [username]
        );

        if (hosUsers.length === 0) {
            return res.status(400).json({ error: 'ไม่พบผู้ใช้ในระบบ HOSxP' });
        }

        const hosUser = hosUsers[0];

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        // Determine if first user in db (make them admin)
        const [totalCount] = await equipPool.query('SELECT COUNT(*) as count FROM asset_users');
        const role = totalCount[0].count === 0 ? 'admin' : 'user';

        // Insert to local DB
        await equipPool.query(
            'INSERT INTO asset_users (username, password_hash, fullname, department, role) VALUES (?, ?, ?, ?, ?)',
            [username, hash, hosUser.name || username, hosUser.department || '', role]
        );

        return res.json({ success: true, message: 'ตั้งรหัสผ่านเรียบร้อยแล้ว กรุณาเข้าสู่ระบบ' });
    } catch (err) {
        console.error('Setup password error:', err);
        return res.status(500).json({ error: 'เกิดข้อผิดพลาดในการตั้งรหัสผ่าน' });
    }
});

// POST /api/auth/change-password (For logged-in users)
router.post('/change-password', requireAuth, async (req, res) => {
    const { oldPassword, newPassword } = req.body;
    const username = req.session.user.username;

    if (!oldPassword || !newPassword) {
        return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
    }

    try {
        const [localUsers] = await equipPool.query('SELECT * FROM asset_users WHERE username = ?', [username]);
        if (localUsers.length === 0) return res.status(404).json({ error: 'ไม่พบข้อมูลผู้ใช้' });

        const user = localUsers[0];
        const isMatch = await bcrypt.compare(oldPassword, user.password_hash);

        if (!isMatch) {
            return res.status(400).json({ error: 'รหัสผ่านเดิมไม่ถูกต้อง' });
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        await equipPool.query('UPDATE asset_users SET password_hash = ? WHERE username = ?', [hash, username]);

        return res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('Change password error:', err);
        return res.status(500).json({ error: 'เกิดข้อผิดพลาดของเซิร์ฟเวอร์' });
    }
});

// GET /api/auth/users (For Admin user management)
router.get('/users', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลนี้' });
        const [users] = await equipPool.query('SELECT id, username, fullname, department, role, created_at FROM asset_users ORDER BY fullname');
        res.json(users);
    } catch (err) {
        console.error('Get users error:', err);
        res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลผู้ใช้ได้' });
    }
});

// POST /api/auth/admin-reset-password (For Admin to reset someone's password)
router.post('/admin-reset-password', requireAuth, async (req, res) => {
    if (req.session.user.role !== 'admin') {
        return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ในการรีเซ็ตรหัสผ่านผู้ใช้อื่น' });
    }
    const { targetUsername, newPassword } = req.body;

    if (!targetUsername || !newPassword) {
        return res.status(400).json({ error: 'ข้อมูลไม่ครบถ้วน' });
    }

    try {
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        const [result] = await equipPool.query('UPDATE asset_users SET password_hash = ? WHERE username = ?', [hash, targetUsername]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'ไม่พบผู้ใช้งานนี้' });
        }

        res.json({ success: true, message: 'รีเซ็ตรหัสผ่านเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('Admin reset pass error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true });
    });
});

// GET /api/auth/me
router.get('/me', (req, res) => {
    if (req.session && req.session.user) {
        return res.json({ user: req.session.user });
    }
    return res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
});

module.exports = router;
