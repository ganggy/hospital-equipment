const { equipPool, hosPool } = require('./db');

async function syncDepartments() {
    try {
        console.log('Fetching clinics from HOSxP...');
        const [clinics] = await hosPool.query(
            'SELECT clinic AS dept_code, name AS dept_name FROM clinic ORDER BY name LIMIT 200'
        );
        console.log(`Found ${clinics.length} clinics. First is:`, clinics[0]);

        let imported = 0;
        for (const c of clinics) {
            const [existing] = await equipPool.query(
                'SELECT id FROM asset_departments WHERE dept_code = ?', [c.dept_code]
            );
            if (!existing.length) {
                try {
                    await equipPool.query(
                        'INSERT INTO asset_departments (dept_code, dept_name) VALUES (?, ?)',
                        [c.dept_code, c.dept_name]
                    );
                    imported++;
                } catch (e) {
                    console.error("Error inserting", c, e);
                    break;
                }
            } else {
                console.log("Already existing:", c.dept_code);
            }
        }
        console.log(`Imported ${imported} out of ${clinics.length}`);
    } catch (err) {
        console.error("Critical:", err);
    }
    process.exit();
}
syncDepartments();
