const { hosPool, equipPool } = require('./db.js');
const fs = require('fs');

async function testE2E() {
    let out = {};
    try {
        const [hosUsers] = await hosPool.query('SELECT loginname, name, department FROM opduser WHERE loginname = "war12oc" LIMIT 1');
        out.hosxp = hosUsers[0];

        const [clinics] = await hosPool.query('SELECT clinic, name FROM clinic LIMIT 2');
        out.clinics = clinics;

        await equipPool.query('TRUNCATE TABLE asset_users');
        await equipPool.query(
            'INSERT INTO asset_users (username, password_hash, fullname, department, role) VALUES (?, ?, ?, ?, ?)',
            ['test_utf8', 'xxx', 'ภาษาไทยทดสอบ', 'ทดสอบแผนก', 'user']
        );
        const [eqUsers] = await equipPool.query('SELECT username, fullname, department FROM asset_users');
        out.equip = eqUsers[0];

        fs.writeFileSync('e2e.json', JSON.stringify(out, null, 2));
    } catch (e) {
        console.error(e);
    }
    process.exit();
}
testE2E();
