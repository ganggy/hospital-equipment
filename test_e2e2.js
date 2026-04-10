const mysql = require('mysql2/promise');
const fs = require('fs');
require('dotenv').config();

async function run() {
    let out = {};
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_EQUIPMENT,
        waitForConnections: true,
        connectionLimit: 10,
        charset: 'utf8mb4'
    });

    // Force SET NAMES on every new connection
    pool.on('connection', function (connection) {
        connection.query('SET NAMES utf8mb4');
    });

    try {
        await pool.query('TRUNCATE TABLE asset_users');
        await pool.query(
            'INSERT INTO asset_users (username, password_hash, fullname, department, role) VALUES (?, ?, ?, ?, ?)',
            ['test_utf8', 'xxx', 'ภาษาไทยทดสอบ', 'ทดสอบแผนก', 'user']
        );
        const [eqUsers] = await pool.query('SELECT username, fullname, department FROM asset_users');
        out.equip = eqUsers[0];

        fs.writeFileSync('e2e.json', JSON.stringify(out, null, 2));
    } catch (e) {
        console.error(e);
    }

    await pool.end();
    process.exit();
}
run();
