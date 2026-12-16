const fs = require('fs');
const path = require('path');

const SCHEMA_PATH = path.join(__dirname, '..', 'db', 'schema.sql');

// Splits a SQL file into single statements so it runs on any pg client.
function readSchemaStatements() {
  const sql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  return sql
    .split(';')
    .map((statement) =>
      statement
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((statement) => statement.length > 0);
}

async function runSchema(targetPool) {
  for (const statement of readSchemaStatements()) {
    await targetPool.query(statement);
  }
}

module.exports = { SCHEMA_PATH, readSchemaStatements, runSchema };
