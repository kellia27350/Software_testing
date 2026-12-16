const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { AppError } = require('./errors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'campus-lost-found-api' });
});

app.use('/api', routes);

// Unknown route
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  // PostgreSQL unique violation (for example, a race on duplicate email)
  if (err && err.code === '23505') {
    return res.status(409).json({ error: 'This record already exists.' });
  }
  console.error('Unexpected error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

module.exports = app;
