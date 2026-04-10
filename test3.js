const mysql = require('mysql2/promise');
const iconv = require('iconv-lite');
const fs = require('fs');
require('dotenv').config();

async function run() {
    let results = {};

    let c1 = await mysql.createConnection({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'utf8mb4',
        typeCast: function (field, next) {
            if (field.name === 'name') {
                const b = field.buffer();
                results.utf8mb4 = b ? b.toString('hex') : null;
                return b;
            }
            return next();
        }
    });
    await c1.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
    await c1.end();

    let c2 = await mysql.createConnection({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'tis620',
        typeCast: function (field, next) {
            if (field.name === 'name') {
                const b = field.buffer();
                results.tis620 = b ? b.toString('hex') : null;
                return b;
            }
            return next();
        }
    });
    await c2.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
    await c2.end();

    let c3 = await mysql.createConnection({
        host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
        charset: 'latin1',
        typeCast: function (field, next) {
            if (field.name === 'name') {
                const b = field.buffer();
                results.latin1 = b ? b.toString('hex') : null;
                return b;
            }
            return next();
        }
    });
    await c3.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
    await c3.end();

    fs.writeFileSync('test3_output.json', JSON.stringify(results, null, 2));
}
run();
