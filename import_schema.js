const fs = require('fs');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function importSchema() {
    console.log('Connecting to equipment database...');
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_EQUIPMENT,
        multipleStatements: true
    });

    try {
        console.log('Reading schema.sql...');
        const sql = fs.readFileSync('schema.sql', 'utf8');
        console.log('Executing schema...');
        await conn.query(sql);
        console.log('Schema imported successfully!');
    } catch (err) {
        console.error('Error importing schema:', err);
    } finally {
        await conn.end();
        process.exit();
    }
}

importSchema();
