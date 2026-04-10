const { equipPool } = require('./db.js');

async function fixCharset() {
    try {
        console.log("Truncating asset_users & asset_equipment...");

        // Disable foreign key checks temporarily
        await equipPool.query('SET FOREIGN_KEY_CHECKS = 0');

        // Truncate tables to remove garbled data
        await equipPool.query('TRUNCATE TABLE asset_users');
        await equipPool.query('TRUNCATE TABLE asset_repairs');
        await equipPool.query('TRUNCATE TABLE asset_loans');
        await equipPool.query('TRUNCATE TABLE asset_equipment');
        await equipPool.query('TRUNCATE TABLE asset_departments');
        await equipPool.query('TRUNCATE TABLE asset_categories');

        // Also alter the database and ALL tables to be proper UTF-8
        await equipPool.query('ALTER DATABASE equipment CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');

        const tables = ['asset_categories', 'asset_departments', 'asset_equipment', 'asset_loans', 'asset_repairs', 'asset_users'];
        for (const t of tables) {
            await equipPool.query(`ALTER TABLE ${t} CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
            console.log(`Converted ${t} to utf8mb4`);
        }

        await equipPool.query('SET FOREIGN_KEY_CHECKS = 1');

        console.log("Database reset completed.");
    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
}
fixCharset();
