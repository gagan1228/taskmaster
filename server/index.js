const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false,
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id          SERIAL PRIMARY KEY,
      title       TEXT         NOT NULL,
      description TEXT         DEFAULT '',
      start_time  TIMESTAMPTZ,
      end_time    TIMESTAMPTZ,
      priority    TEXT         DEFAULT 'medium',
      completed   BOOLEAN      DEFAULT FALSE,
      notified    BOOLEAN      DEFAULT FALSE,
      created_at  TIMESTAMPTZ  DEFAULT NOW()
    )
  `);
}

// Get tasks
app.get('/api/tasks', async (req, res) => {
  try {
    const { filter } = req.query;
    let sql = 'SELECT * FROM tasks';

    if (filter === 'today') {
      sql += ` WHERE completed = false AND start_time >= CURRENT_DATE AND start_time < CURRENT_DATE + INTERVAL '1 day'`;
    } else if (filter === 'upcoming') {
      sql += ` WHERE completed = false AND start_time >= CURRENT_DATE + INTERVAL '1 day'`;
    } else if (filter === 'completed') {
      sql += ' WHERE completed = true';
    } else if (filter === 'overdue') {
      sql += ' WHERE completed = false AND end_time < NOW()';
    }

    sql += ' ORDER BY start_time ASC NULLS LAST, created_at DESC';
    const { rows } = await pool.query(sql);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Due-now for browser notifications
app.get('/api/tasks/due-now', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM tasks
       WHERE completed = false AND notified = false
         AND start_time >= NOW() - INTERVAL '2 minutes'
         AND start_time <= NOW()`
    );

    if (rows.length > 0) {
      const ids = rows.map(r => r.id);
      await pool.query('UPDATE tasks SET notified = true WHERE id = ANY($1)', [ids]);
    }

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Create task
app.post('/api/tasks', async (req, res) => {
  try {
    const { title, description = '', start_time, end_time, priority = 'medium' } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });

    const { rows } = await pool.query(
      `INSERT INTO tasks (title, description, start_time, end_time, priority)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [title.trim(), description.trim(), start_time || null, end_time || null, priority]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Update task
app.put('/api/tasks/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { rows: existing } = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (!existing.length) return res.status(404).json({ error: 'Task not found' });

    const task = existing[0];
    const { title, description, start_time, end_time, priority, completed } = req.body;

    const startChanged = start_time !== undefined && start_time !== task.start_time;

    const { rows } = await pool.query(
      `UPDATE tasks SET
        title       = $1,
        description = $2,
        start_time  = $3,
        end_time    = $4,
        priority    = $5,
        completed   = $6,
        notified    = $7
       WHERE id = $8 RETURNING *`,
      [
        title       ?? task.title,
        description ?? task.description,
        start_time  !== undefined ? start_time  : task.start_time,
        end_time    !== undefined ? end_time    : task.end_time,
        priority    ?? task.priority,
        completed   !== undefined ? completed   : task.completed,
        startChanged ? false : task.notified,
        id,
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Delete task
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    if (!rowCount) return res.status(404).json({ error: 'Task not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Serve React build in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

initDB()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () =>
      console.log(`TaskMaster server → http://localhost:${PORT}`)
    );
  })
  .catch(err => {
    console.error('Failed to init database:', err.message);
    process.exit(1);
  });
