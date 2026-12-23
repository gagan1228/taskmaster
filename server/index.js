const express = require('express');
const cors = require('cors');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'tasks.db');

app.use(cors());
app.use(express.json());

let db;

function save() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function query(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  db.run(sql, params);
  save();
}

function getOne(sql, params = []) {
  return query(sql, params)[0] ?? null;
}

function lastId() {
  return db.exec('SELECT last_insert_rowid()')[0].values[0][0];
}

// --- Routes ---

// Get all tasks
app.get('/api/tasks', (req, res) => {
  const { filter } = req.query;
  const now = new Date().toISOString();
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

  let sql = 'SELECT * FROM tasks';
  const params = [];

  if (filter === 'today') {
    sql += ' WHERE completed = 0 AND start_time >= ? AND start_time <= ?';
    params.push(todayStart.toISOString(), todayEnd.toISOString());
  } else if (filter === 'upcoming') {
    sql += ' WHERE completed = 0 AND start_time > ?';
    params.push(todayEnd.toISOString());
  } else if (filter === 'completed') {
    sql += ' WHERE completed = 1';
  } else if (filter === 'overdue') {
    sql += ' WHERE completed = 0 AND end_time < ?';
    params.push(now);
  }

  sql += ' ORDER BY start_time ASC, created_at DESC';
  res.json(query(sql, params));
});

// Due-now check for browser notifications (fires at start_time)
app.get('/api/tasks/due-now', (req, res) => {
  const now = new Date();
  const twoMinAgo = new Date(now.getTime() - 2 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();

  const due = query(
    'SELECT * FROM tasks WHERE completed = 0 AND notified = 0 AND start_time >= ? AND start_time <= ?',
    [twoMinAgo, nowIso]
  );

  if (due.length > 0) {
    due.forEach(t => run('UPDATE tasks SET notified = 1 WHERE id = ?', [t.id]));
  }

  res.json(due);
});

// Create task
app.post('/api/tasks', (req, res) => {
  const { title, description = '', start_time, end_time, priority = 'medium' } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });

  run(
    'INSERT INTO tasks (title, description, start_time, end_time, priority) VALUES (?, ?, ?, ?, ?)',
    [title.trim(), description.trim(), start_time || null, end_time || null, priority]
  );

  res.status(201).json(getOne('SELECT * FROM tasks WHERE id = ?', [lastId()]));
});

// Update task
app.put('/api/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const task = getOne('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const { title, description, start_time, end_time, priority, completed } = req.body;

  const startChanged = start_time !== undefined && start_time !== task.start_time;

  run(
    `UPDATE tasks SET
      title = ?,
      description = ?,
      start_time = ?,
      end_time = ?,
      priority = ?,
      completed = ?,
      notified = ?
     WHERE id = ?`,
    [
      title ?? task.title,
      description ?? task.description,
      start_time !== undefined ? start_time : task.start_time,
      end_time !== undefined ? end_time : task.end_time,
      priority ?? task.priority,
      completed !== undefined ? (completed ? 1 : 0) : task.completed,
      startChanged ? 0 : task.notified,
      id,
    ]
  );

  res.json(getOne('SELECT * FROM tasks WHERE id = ?', [id]));
});

// Delete task
app.delete('/api/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (!getOne('SELECT id FROM tasks WHERE id = ?', [id]))
    return res.status(404).json({ error: 'Task not found' });
  run('DELETE FROM tasks WHERE id = ?', [id]);
  res.json({ success: true });
});

// Serve React build in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// --- Boot ---
initSqlJs().then(SQL => {
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT    NOT NULL,
      description TEXT    DEFAULT '',
      start_time  TEXT,
      end_time    TEXT,
      priority    TEXT    DEFAULT 'medium',
      completed   INTEGER DEFAULT 0,
      notified    INTEGER DEFAULT 0,
      created_at  TEXT    DEFAULT (datetime('now'))
    )
  `);
  save();

  app.listen(PORT, '0.0.0.0', () =>
    console.log(`TaskMaster server → http://localhost:${PORT}`)
  );
});
