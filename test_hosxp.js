const { hosPool } = require('./db');

async function testHOS() {
    try {
        console.log('Querying clinic table from HOSxP...');
        const [rows] = await hosPool.query('SELECT clinic AS dept_code, name AS dept_name FROM clinic ORDER BY name LIMIT 5');
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    }
    process.exit();
}

testHOS();
