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
        charset: 'utf8' // Older MySQL needs utf8, not utf8mb4
    });

    try {
        const conn1 = await pool.getConnection(); // grab connection safely
        await conn1.query("SET NAMES 'utf8'");
        await conn1.query("SET character_set_client = 'utf8'");
        await conn1.query("SET character_set_connection = 'utf8'");
        await conn1.query("SET character_set_results = 'utf8'");

        await conn1.query('TRUNCATE TABLE asset_users');
        await conn1.query(
            'INSERT INTO asset_users (username, password_hash, fullname, department, role) VALUES (?, ?, ?, ?, ?)',
            ['test_utf8', 'xxx', 'ภาษาไทยทดสอบ', 'ทดสอบแผนก', 'user']
        );
        const [eqUsers] = await conn1.query('SELECT username, fullname, department FROM asset_users');
        out.equip = eqUsers[0];

        fs.writeFileSync('e2e.json', JSON.stringify(out, null, 2));
        conn1.release();
    } catch (e) {
        console.error(e);
    }

    await pool.end();
    process.exit();
}
run();
