#!/usr/bin/env node
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PG = {
  host: '127.0.0.1',
  port: 5433,
  user: 'postgres',
  database: 'factory_erp_dev',
  password: 'FactoryErpLocal2026',
};

function pgClient() {
  return {
    host: PG.host,
    port: PG.port,
    user: PG.user,
    database: PG.database,
    password: PG.password,
    ssl: false,
  };
}

function runPg(sql, { label } = {}) {
  const { Client } = require('pg');
  const c = new Client(pgClient());
  return new Promise((resolve, reject) => {
    c.connect((err) => {
      if (err) return reject(err);
      c.query(sql, (err, res) => {
        try { c.end(); } catch (_) {}
        if (err) return reject(err);
        resolve(res);
      });
    });
  });
}

function now() {
  return new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '');
}

async function main() {
  console.log('=== B1: apply DB edition to migrate to B1 schema ===');

  const NEW_COLUMNS = {
    companies: ['status', 'name', 'taxId'],
    user_accounts: ['password_hash'],
    roles: ['name'],
    user_role_assignments: ['created_by', 'created_at'],
  };

  for (const [tbl, cols] of Object.entries(NEW_COLUMNS)) {
    for (const col of cols) {
      const sql = `alter table "${tbl}" add column "${col}" text;`;
      console.log(`alter table ${tbl} add column "${col}";`);
      try {
        await runPg(sql);
        console.log(`  -> added ${tbl}.${col}`);
      } catch (err) {
        if (err && err.code === '42704' && /column.*already exists/i.test(err.message)) {
          console.log(`  -> ${col} already exists, skipping`);
        } else {
          throw err;
        }
      }
    }
  }

  console.log('=== B1 migration applied (no data changes) ===');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
