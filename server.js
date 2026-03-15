const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');

const app = express();
const db = new Database('workouts.db');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize database schema
db.exec(`
  CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    date TEXT NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    weight REAL,
    unit TEXT DEFAULT 'lbs',
    FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE
  );
`);

// ── Workouts ──────────────────────────────────────────────────────────────────

app.get('/api/workouts', (req, res) => {
  const workouts = db.prepare(`
    SELECT w.*, COUNT(e.id) as exercise_count
    FROM workouts w
    LEFT JOIN exercises e ON e.workout_id = w.id
    GROUP BY w.id
    ORDER BY w.date DESC, w.created_at DESC
  `).all();
  res.json(workouts);
});

app.get('/api/workouts/:id', (req, res) => {
  const workout = db.prepare('SELECT * FROM workouts WHERE id = ?').get(req.params.id);
  if (!workout) return res.status(404).json({ error: 'Workout not found' });
  const exercises = db.prepare('SELECT * FROM exercises WHERE workout_id = ?').all(req.params.id);
  res.json({ ...workout, exercises });
});

app.post('/api/workouts', (req, res) => {
  const { name, date, notes, exercises = [] } = req.body;
  if (!name || !date) return res.status(400).json({ error: 'name and date are required' });

  const insertWorkout = db.prepare('INSERT INTO workouts (name, date, notes) VALUES (?, ?, ?)');
  const insertExercise = db.prepare(
    'INSERT INTO exercises (workout_id, name, sets, reps, weight, unit) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const result = db.transaction(() => {
    const { lastInsertRowid: workoutId } = insertWorkout.run(name, date, notes || null);
    for (const ex of exercises) {
      insertExercise.run(workoutId, ex.name, ex.sets, ex.reps, ex.weight ?? null, ex.unit || 'lbs');
    }
    return workoutId;
  })();

  const workout = db.prepare('SELECT * FROM workouts WHERE id = ?').get(result);
  const exList = db.prepare('SELECT * FROM exercises WHERE workout_id = ?').all(result);
  res.status(201).json({ ...workout, exercises: exList });
});

app.put('/api/workouts/:id', (req, res) => {
  const { name, date, notes, exercises = [] } = req.body;
  const existing = db.prepare('SELECT id FROM workouts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Workout not found' });

  const updateWorkout = db.prepare('UPDATE workouts SET name = ?, date = ?, notes = ? WHERE id = ?');
  const deleteExercises = db.prepare('DELETE FROM exercises WHERE workout_id = ?');
  const insertExercise = db.prepare(
    'INSERT INTO exercises (workout_id, name, sets, reps, weight, unit) VALUES (?, ?, ?, ?, ?, ?)'
  );

  db.transaction(() => {
    updateWorkout.run(name, date, notes || null, req.params.id);
    deleteExercises.run(req.params.id);
    for (const ex of exercises) {
      insertExercise.run(req.params.id, ex.name, ex.sets, ex.reps, ex.weight ?? null, ex.unit || 'lbs');
    }
  })();

  const workout = db.prepare('SELECT * FROM workouts WHERE id = ?').get(req.params.id);
  const exList = db.prepare('SELECT * FROM exercises WHERE workout_id = ?').all(req.params.id);
  res.json({ ...workout, exercises: exList });
});

app.delete('/api/workouts/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM workouts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Workout not found' });
  db.prepare('DELETE FROM workouts WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ── Stats ─────────────────────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  const totalWorkouts = db.prepare('SELECT COUNT(*) as count FROM workouts').get().count;
  const totalExercises = db.prepare('SELECT COUNT(*) as count FROM exercises').get().count;
  const totalVolume = db.prepare(
    'SELECT COALESCE(SUM(sets * reps * COALESCE(weight, 0)), 0) as volume FROM exercises'
  ).get().volume;
  const recentWorkouts = db.prepare(
    'SELECT date, name FROM workouts ORDER BY date DESC LIMIT 5'
  ).all();
  const topExercises = db.prepare(`
    SELECT name, COUNT(*) as count
    FROM exercises
    GROUP BY name
    ORDER BY count DESC
    LIMIT 5
  `).all();
  res.json({ totalWorkouts, totalExercises, totalVolume, recentWorkouts, topExercises });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Workout Tracker running at http://localhost:${PORT}`));
