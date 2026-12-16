import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  throw new Error('Не задан DATABASE_URL.');
}

const pool = new Pool({ connectionString });
try {
  const exists = await pool.query("SELECT to_regclass('public.tasks') AS name");
  if (exists.rows[0]?.name) {
    console.log('Схема уже подготовлена.');
  } else {
    const schema = await readFile(new URL('../sql/01_schema.sql', import.meta.url), 'utf8');
    const seed = await readFile(new URL('../sql/02_seed.sql', import.meta.url), 'utf8');
    await pool.query(schema);
    await pool.query(seed);
    console.log('Схема и исходный набор применены.');
  }
} finally {
  await pool.end();
}