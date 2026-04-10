const mysql = require('mysql2/promise');
const iconv = require('iconv-lite');
require('dotenv').config();

async function testIconv() {
    // 1. Try with charset tis620
    console.log('--- Test 1: charset tis620 ---');
    const pool1 = mysql.createPool({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'tis620'
    });
    try {
        const [rows1] = await pool1.query('SELECT loginname, name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        console.log('Result 1 (no typecast):', rows1[0]);
    } catch (e) { console.error(e); }

    // 2. Try with typecast and buffers
    console.log('\n--- Test 2: charset tis620 + typecast ---');
    const pool2 = mysql.createPool({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'tis620',
        typeCast: function (field, next) {
            if (field.name === 'name') {
                const buf = field.buffer();
                console.log('Buffer bytes:', buf);
                if (!buf) return null;
                return iconv.decode(buf, 'tis620');
            }
            return next();
        }
    });
    try {
        const [rows2] = await pool2.query('SELECT loginname, name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        console.log('Result 2 (typecast raw bytes):', rows2[0]);
    } catch (e) { console.error(e); }

    // 3. Try with charset utf8 + typecast (sometimes MySQL connector converts things if not careful)
    console.log('\n--- Test 3: charset latin1 + typecast ---');
    const pool3 = mysql.createPool({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'latin1'
    });
    try {
        const [rows3] = await pool3.query('SELECT loginname, name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        console.log('Result 3 (latin1 raw):', rows3[0]);
        // simulate iconv decoding from latin1 string
        const buf = Buffer.from(rows3[0].name, 'latin1');
        console.log('Result 3 decoded:', iconv.decode(buf, 'tis620'));
    } catch (e) { console.error(e); }

    await pool1.end();
    await pool2.end();
    await pool3.end();
    process.exit();
}
testIconv();
