const { hosPool, equipPool } = require('./db.js');
async function test() {
    try {
        const username = 'war12oc';
        console.log('Querying equipPool...');
        const [localUsers] = await equipPool.query('SELECT * FROM asset_users WHERE username = ?', [username]);
        console.log('Local users:', localUsers);

        console.log('Querying hosPool...');
        const [hosUsers] = await hosPool.query(
            'SELECT loginname, name, department FROM opduser WHERE loginname = ? LIMIT 1',
            [username]
        );
        console.log('Hos users:', hosUsers);
        console.log('SUCCESS');
    } catch (err) {
        console.error('ERROR:', err);
    } finally {
        process.exit();
    }
}
test();
