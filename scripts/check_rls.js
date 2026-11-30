const { Client } = require('pg');
const client = new Client({
  host: 'db.eshnotriiafkpyqwqfbj.supabase.co',
  user: 'postgres',
  password: '@081rolanD$2025',
  database: 'postgres',
  port: 5432,
  ssl: { rejectUnauthorized: false }
});

client.connect()
  .then(() => {
    console.log('Connected successfully.');
    return client.query("SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
  })
  .then(r => {
    console.log('RLS status per table:');
    console.log(JSON.stringify(r.rows, null, 2));
    return client.end();
  })
  .catch(e => {
    console.error('ERROR:', e.message);
    process.exit(1);
  });
