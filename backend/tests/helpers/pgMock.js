// In-memory PostgreSQL used by the integration tests.
// It is loaded through jest.mock('pg', ...) so the app runs against an
// isolated test database and never touches the Neon database.
const { newDb } = require('pg-mem');

const mem = newDb({ autoCreateForeignKeyIndices: true });
const adapter = mem.adapters.createPg();

module.exports = { Pool: adapter.Pool, Client: adapter.Client, __mem: mem };
