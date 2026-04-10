const mysql = require('mysql2/promise');
const iconv = require('iconv-lite');
require('dotenv').config();

async function runTests() {
    try {
        console.log('--- Test 1: charset latin1 (no typecast) ---');
        let c1 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'latin1'
        });
        let [r1] = await c1.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        if (r1.length > 0) {
            console.log('latin1 raw:', r1[0].name);
            const buf1 = Buffer.from(r1[0].name, 'latin1');
            console.log('decoded tis620 from latin1:', iconv.decode(buf1, 'tis620'));
        }
        await c1.end();

        console.log('\n--- Test 2: charset tis620 ---');
        let c2 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'tis620'
        });
        let [r2] = await c2.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        if (r2.length > 0) {
            console.log('tis620 raw:', r2[0].name);
        }
        await c2.end();

        console.log('\n--- Test 3: charset utf8mb4 ---');
        let c3 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'utf8mb4'
        });
        let [r3] = await c3.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        if (r3.length > 0) {
            console.log('utf8mb4 raw:', r3[0].name);
        }
        await c3.end();

        console.log('\n--- Test 4: Buffer Typecast (tis620 parameter) ---');
        let c4 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'tis620',
            typeCast: function (field, next) {
                if (field.name === 'name') {
                    const buf = field.buffer();
                    if (!buf) return null;
                    return iconv.decode(buf, 'tis620');
                }
                return next();
            }
        });
        let [r4] = await c4.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        if (r4.length > 0) {
            console.log('Typecast tis620 char raw:', r4[0].name);
        }
        await c4.end();

        console.log('\n--- Test 5: Buffer Typecast (latin1 parameter) ---');
        let c5 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'latin1',
            typeCast: function (field, next) {
                if (field.name === 'name') {
                    const buf = field.buffer();
                    if (!buf) return null;
                    return iconv.decode(buf, 'tis620');
                }
                return next();
            }
        });
        let [r5] = await c5.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        if (r5.length > 0) {
            console.log('Typecast latin1 raw:', r5[0].name);
        }
        await c5.end();


    } catch (e) {
        console.error(e);
    }
    process.exit();
}

runTests();
