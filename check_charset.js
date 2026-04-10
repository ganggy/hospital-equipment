const { hosPool, equipPool } = require('./db.js');

async function check() {
    try {
        console.log("---- HOSxP CHARSET ----");
        const [hosRows] = await hosPool.query('SHOW VARIABLES LIKE "char%"');
        console.table(hosRows);

        console.log("---- EQUIPMENT CHARSET ----");
        const [equipRows] = await equipPool.query('SHOW VARIABLES LIKE "char%"');
        console.table(equipRows);

        console.log("---- EQUIPMENT DATA ----");
        const [eqData] = await equipPool.query('SELECT id, asset_no, asset_name FROM asset_equipment LIMIT 3');
        console.log(eqData);
    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
}
check();
