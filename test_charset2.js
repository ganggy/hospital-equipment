const mysql = require('mysql2/promise');
const iconv = require('iconv-lite');
require('dotenv').config();

async function runTests() {
    try {
        let c1 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'latin1'
        });
        let [r1] = await c1.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        console.log('Approach 1:', iconv.decode(Buffer.from(r1[0].name, 'latin1'), 'tis620'));
        await c1.end();

        let c2 = await mysql.createConnection({
            host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_HOS,
            charset: 'latin1',
            typeCast: function (field, next) {
                if (field.type === 'VAR_STRING' || field.type === 'STRING' || field.type === 'BLOB') {
                    // Get the string as it normally would be (latin1 decoded to JS string)
                    const str = field.string();
                    if (!str) return str;
                    // Now encode to latin1 buffer, then decode as tis620
                    const buf = Buffer.from(str, 'latin1');
                    return iconv.decode(buf, 'tis620');
                }
                return next();
            }
        });
        let [r2] = await c2.query('SELECT name FROM opduser WHERE loginname="war12oc" LIMIT 1');
        console.log('Approach 2 (typeCast):', r2[0].name);
        await c2.end();

    } catch (e) {
        console.error(e);
    }
    process.exit();
}

runTests();
