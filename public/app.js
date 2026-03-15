/* ── Workout Tracker — Frontend App ───────────────────────────────────────── */

const API = '/api';

const App = (() => {
  // ── Navigation ─────────────────────────────────────────────────────────────
  function showPage(name) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    const page = document.getElementById(`page-${name}`);
    const link = document.querySelector(`[data-page="${name}"]`);
    if (page) page.classList.add('active');
    if (link) link.classList.add('active');

    if (name === 'dashboard') loadDashboard();
    if (name === 'workouts') loadWorkouts();
    if (name === 'log') resetLogForm();
  }

  // ── Dashboard ──────────────────────────────────────────────────────────────
  async function loadDashboard() {
    const stats = await apiFetch('/stats');
    if (!stats) return;

    document.getElementById('stat-total-workouts').textContent = stats.totalWorkouts;
    document.getElementById('stat-total-exercises').textContent = stats.totalExercises;
    document.getElementById('stat-total-volume').textContent = formatVolume(stats.totalVolume);

    const recentList = document.getElementById('recent-workouts');
    recentList.innerHTML = stats.recentWorkouts.length
      ? stats.recentWorkouts.map(w => `
          <li>
            <span class="label">${esc(w.name)}</span>
            <span class="meta">${formatDate(w.date)}</span>
          </li>`).join('')
      : emptyState('No workouts yet');

    const topList = document.getElementById('top-exercises');
    topList.innerHTML = stats.topExercises.length
      ? stats.topExercises.map(e => `
          <li>
            <span class="label">${esc(e.name)}</span>
            <span class="badge">${e.count}x</span>
          </li>`).join('')
      : emptyState('No exercises yet');
  }

  // ── Workouts list ──────────────────────────────────────────────────────────
  async function loadWorkouts() {
    const workouts = await apiFetch('/workouts');
    if (!workouts) return;

    const container = document.getElementById('workouts-list');
    if (!workouts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🏋️</div>
          <p>No workouts logged yet.<br/>Hit <strong>Log Workout</strong> to get started.</p>
        </div>`;
      return;
    }

    container.innerHTML = workouts.map(w => `
      <div class="workout-card" data-id="${w.id}">
        <div class="workout-card-info">
          <h3>${esc(w.name)}</h3>
          <div class="workout-card-meta">
            <span>${formatDate(w.date)}</span>
            <span>${w.exercise_count} exercise${w.exercise_count !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <div class="workout-card-actions">
          <button class="btn btn-secondary btn-sm" onclick="App.viewWorkout(${w.id})">View</button>
          <button class="btn btn-secondary btn-sm" onclick="App.editWorkout(${w.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="App.deleteWorkout(${w.id}, '${esc(w.name)}')">Delete</button>
        </div>
      </div>`).join('');
  }

  // ── View workout modal ─────────────────────────────────────────────────────
  async function viewWorkout(id) {
    const w = await apiFetch(`/workouts/${id}`);
    if (!w) return;

    const rows = w.exercises.map(e => `
      <tr>
        <td>${esc(e.name)}</td>
        <td>${e.sets}</td>
        <td>${e.reps}</td>
        <td>${e.weight ? `${e.weight} ${e.unit}` : '—'}</td>
      </tr>`).join('');

    document.getElementById('modal-content').innerHTML = `
      <h2>${esc(w.name)}</h2>
      <div class="modal-date">${formatDate(w.date)}</div>
      ${w.notes ? `<div class="modal-notes">${esc(w.notes)}</div>` : ''}
      ${w.exercises.length ? `
        <table class="exercise-table">
          <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : '<p style="color:var(--text-muted)">No exercises logged.</p>'}
    `;
    document.getElementById('modal-overlay').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  // ── Edit workout ───────────────────────────────────────────────────────────
  async function editWorkout(id) {
    const w = await apiFetch(`/workouts/${id}`);
    if (!w) return;

    showPage('log');
    document.getElementById('log-page-title').textContent = 'Edit Workout';
    document.getElementById('edit-workout-id').value = w.id;
    document.getElementById('workout-name').value = w.name;
    document.getElementById('workout-date').value = w.date;
    document.getElementById('workout-notes').value = w.notes || '';

    const container = document.getElementById('exercises-container');
    container.innerHTML = '';
    w.exercises.forEach(ex => addExerciseRow(ex));
  }

  // ── Delete workout ─────────────────────────────────────────────────────────
  async function deleteWorkout(id, name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const ok = await apiFetch(`/workouts/${id}`, { method: 'DELETE' });
    if (ok !== null) {
      toast('Workout deleted', 'success');
      loadWorkouts();
    }
  }

  // ── Log / Edit form ────────────────────────────────────────────────────────
  function resetLogForm() {
    document.getElementById('log-page-title').textContent = 'Log Workout';
    document.getElementById('edit-workout-id').value = '';
    document.getElementById('workout-name').value = '';
    document.getElementById('workout-date').value = todayISO();
    document.getElementById('workout-notes').value = '';
    document.getElementById('exercises-container').innerHTML = '';
    addExerciseRow();
  }

  function addExerciseRow(data = {}) {
    const container = document.getElementById('exercises-container');
    const div = document.createElement('div');
    div.className = 'exercise-row';
    div.innerHTML = `
      <div class="form-group">
        <label>Exercise</label>
        <input type="text" class="ex-name" placeholder="e.g. Bench Press" value="${esc(data.name || '')}" required />
      </div>
      <div class="form-group">
        <label>Sets</label>
        <input type="number" class="ex-sets" min="1" value="${data.sets || ''}" placeholder="3" required />
      </div>
      <div class="form-group">
        <label>Reps</label>
        <input type="number" class="ex-reps" min="1" value="${data.reps || ''}" placeholder="10" required />
      </div>
      <div class="form-group">
        <label>Weight</label>
        <input type="number" class="ex-weight" min="0" step="0.5" value="${data.weight || ''}" placeholder="135" />
      </div>
      <div class="form-group">
        <label>Unit</label>
        <select class="ex-unit">
          <option value="lbs" ${data.unit !== 'kg' ? 'selected' : ''}>lbs</option>
          <option value="kg" ${data.unit === 'kg' ? 'selected' : ''}>kg</option>
        </select>
      </div>
      <button type="button" class="remove-exercise" title="Remove exercise">&times;</button>
    `;
    div.querySelector('.remove-exercise').addEventListener('click', () => div.remove());
    container.appendChild(div);
  }

  function collectExercises() {
    return [...document.querySelectorAll('.exercise-row')].map(row => ({
      name: row.querySelector('.ex-name').value.trim(),
      sets: parseInt(row.querySelector('.ex-sets').value, 10),
      reps: parseInt(row.querySelector('.ex-reps').value, 10),
      weight: parseFloat(row.querySelector('.ex-weight').value) || null,
      unit: row.querySelector('.ex-unit').value,
    })).filter(e => e.name);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById('edit-workout-id').value;
    const payload = {
      name: document.getElementById('workout-name').value.trim(),
      date: document.getElementById('workout-date').value,
      notes: document.getElementById('workout-notes').value.trim(),
      exercises: collectExercises(),
    };

    const url = editId ? `/workouts/${editId}` : '/workouts';
    const method = editId ? 'PUT' : 'POST';
    const result = await apiFetch(url, { method, body: JSON.stringify(payload) });
    if (result) {
      toast(editId ? 'Workout updated!' : 'Workout saved!', 'success');
      showPage('workouts');
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  async function apiFetch(path, options = {}) {
    try {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      const res = await fetch(`${API}${path}`, { ...options, headers });
      if (res.status === 204) return {};
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    } catch (err) {
      toast(err.message, 'error');
      return null;
    }
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split('-');
    return new Date(+y, +m - 1, +d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatVolume(v) {
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
    if (v >= 1_000) return (v / 1_000).toFixed(1) + 'K';
    return v.toLocaleString();
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function esc(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function emptyState(msg) {
    return `<li style="justify-content:center;color:var(--text-muted)">${msg}</li>`;
  }

  let toastTimer;
  function toast(msg, type = 'success') {
    clearTimeout(toastTimer);
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    document.body.appendChild(el);
    toastTimer = setTimeout(() => el.remove(), 3000);
  }

  // ── Init ───────────────────────────────────────────────────────────────────
  function init() {
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        showPage(link.dataset.page);
      });
    });

    document.getElementById('add-exercise-btn').addEventListener('click', () => addExerciseRow());
    document.getElementById('workout-form').addEventListener('submit', handleFormSubmit);

    document.getElementById('modal-overlay').addEventListener('click', e => {
      if (e.target === e.currentTarget) closeModal();
    });

    showPage('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);

  return { showPage, viewWorkout, editWorkout, deleteWorkout, closeModal };
})();
