import { useState } from 'react';

const PRIORITY = {
  high:   { label: 'High',   color: '#ef4444', bg: '#fef2f2' },
  medium: { label: 'Medium', color: '#f59e0b', bg: '#fffbeb' },
  low:    { label: 'Low',    color: '#22c55e', bg: '#f0fdf4' },
};

function fmtDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (day.getTime() === today.getTime()) return { prefix: 'Today', time };
  if (day.getTime() === tomorrow.getTime()) return { prefix: 'Tomorrow', time };
  return { prefix: d.toLocaleDateString([], { month: 'short', day: 'numeric' }), time };
}

function TimeRange({ start, end }) {
  const s = fmtDate(start);
  const e = fmtDate(end);
  if (!s && !e) return null;

  const sameDay = s && e && s.prefix === e.prefix;

  return (
    <span className="time-range">
      {s && <>{s.prefix} {s.time}</>}
      {s && e && <span className="time-arrow">→</span>}
      {e && (sameDay ? e.time : <>{e.prefix} {e.time}</>)}
    </span>
  );
}

function getStatus(task) {
  if (task.completed) return 'completed';
  const now = new Date();
  if (task.end_time && new Date(task.end_time) < now) return 'overdue';
  if (task.start_time) {
    const diff = new Date(task.start_time) - now;
    if (diff > 0 && diff < 60 * 60 * 1000) return 'due-soon';
    if (diff <= 0 && (!task.end_time || new Date(task.end_time) > now)) return 'in-progress';
  }
  return 'upcoming';
}

const STATUS_META = {
  overdue:     { icon: '⚠️', label: 'Overdue',     cls: 'overdue' },
  'due-soon':  { icon: '🔔', label: 'Starting soon', cls: 'due-soon' },
  'in-progress':{ icon: '▶️', label: 'In progress', cls: 'in-progress' },
  upcoming:    { icon: '🗓',  label: null,           cls: '' },
  completed:   { icon: '✓',  label: null,           cls: 'completed' },
};

export default function TaskItem({ task, onToggle, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const p = PRIORITY[task.priority] || PRIORITY.medium;
  const status = getStatus(task);
  const meta = STATUS_META[status] || STATUS_META.upcoming;

  return (
    <div className={`task-item ${task.completed ? 'completed' : ''} status-${status}`}>
      <button
        className={`task-checkbox ${task.completed ? 'checked' : ''}`}
        onClick={() => onToggle(task)}
        title={task.completed ? 'Mark incomplete' : 'Mark complete'}
      >
        {task.completed && '✓'}
      </button>

      <div className="task-body" onClick={() => !task.completed && onEdit(task)}>
        <div className="task-title-row">
          <span className="task-title">{task.title}</span>
          <span className="priority-tag" style={{ color: p.color, backgroundColor: p.bg }}>
            {p.label}
          </span>
        </div>

        {task.description && (
          <p className="task-description">{task.description}</p>
        )}

        <div className={`task-time-row ${meta.cls}`}>
          <span className="due-icon">{meta.icon}</span>
          <TimeRange start={task.start_time} end={task.end_time} />
          {meta.label && <span className="status-label">{meta.label}</span>}
        </div>
      </div>

      <div className="task-actions">
        {!task.completed && (
          <button className="action-btn" onClick={() => onEdit(task)} title="Edit">✏️</button>
        )}
        {!confirmDelete ? (
          <button className="action-btn" onClick={() => setConfirmDelete(true)} title="Delete">🗑</button>
        ) : (
          <div className="confirm-delete">
            <button className="btn-confirm-yes" onClick={() => onDelete(task.id)}>Delete</button>
            <button className="btn-confirm-no" onClick={() => setConfirmDelete(false)}>Keep</button>
          </div>
        )}
      </div>
    </div>
  );
}
