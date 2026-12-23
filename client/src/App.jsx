import { useState, useEffect, useCallback } from 'react';
import TaskList from './components/TaskList.jsx';
import TaskForm from './components/TaskForm.jsx';

const API = '/api/tasks';

function formatCount(tasks) {
  const now = new Date();
  const overdue = tasks.filter(
    t => !t.completed && t.end_time && new Date(t.end_time) < now
  ).length;
  const today = tasks.filter(t => {
    if (t.completed || !t.start_time) return false;
    const d = new Date(t.start_time);
    return (
      d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) &&
      d <= new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
    );
  }).length;
  return { overdue, today };
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );

  const addToast = useCallback((msg, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch(`${API}?filter=${filter}`);
      const data = await res.json();
      setTasks(data);
    } catch {
      addToast('Failed to load tasks', 'error');
    }
  }, [filter, addToast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Request notification permission on first load
  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().then(perm => setNotifPermission(perm));
    }
  }, []);

  // Poll for due tasks every 30 seconds
  useEffect(() => {
    if (notifPermission !== 'granted') return;

    const checkDue = async () => {
      try {
        const res = await fetch(`${API}/due-now`);
        const dueTasks = await res.json();
        dueTasks.forEach(task => {
          new Notification(`⏰ Reminder: ${task.title}`, {
            body: task.description || 'Your task is due now!',
            icon: '/favicon.ico',
            tag: `task-${task.id}`,
          });
          addToast(`Reminder: "${task.title}" is due now!`, 'reminder');
        });
      } catch {
        // silent fail — notifications are best-effort
      }
    };

    checkDue();
    const interval = setInterval(checkDue, 30_000);
    return () => clearInterval(interval);
  }, [notifPermission, addToast]);

  const handleSave = async (data) => {
    try {
      if (editTask) {
        const res = await fetch(`${API}/${editTask.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error();
        addToast('Task updated!');
      } else {
        const res = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error();
        addToast('Task added!');
      }
      setShowForm(false);
      setEditTask(null);
      fetchTasks();
    } catch {
      addToast('Failed to save task', 'error');
    }
  };

  const handleToggle = async (task) => {
    try {
      await fetch(`${API}/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !task.completed }),
      });
      addToast(task.completed ? 'Task reopened' : 'Task completed!');
      fetchTasks();
    } catch {
      addToast('Failed to update task', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await fetch(`${API}/${id}`, { method: 'DELETE' });
      addToast('Task deleted');
      fetchTasks();
    } catch {
      addToast('Failed to delete task', 'error');
    }
  };

  const handleEdit = (task) => {
    setEditTask(task);
    setShowForm(true);
  };

  const { overdue, today } = formatCount(tasks);

  const filters = [
    { key: 'all', label: 'All Tasks' },
    { key: 'today', label: 'Today', badge: today },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'overdue', label: 'Overdue', badge: overdue, urgent: true },
    { key: 'completed', label: 'Completed' },
  ];

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-brand">
            <span className="brand-icon">✓</span>
            <h1>TaskMaster</h1>
            <span className="brand-sub">Schedule &amp; Remember</span>
          </div>
          <div className="header-actions">
            {notifPermission !== 'granted' && (
              <button
                className="btn-notif"
                onClick={() =>
                  Notification.requestPermission().then(p => setNotifPermission(p))
                }
              >
                🔔 Enable Reminders
              </button>
            )}
            <button
              className="btn-primary"
              onClick={() => { setEditTask(null); setShowForm(true); }}
            >
              + New Task
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <nav className="filter-nav">
          {filters.map(f => (
            <button
              key={f.key}
              className={`filter-btn ${filter === f.key ? 'active' : ''} ${f.urgent && f.badge > 0 ? 'urgent' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              {f.badge > 0 && <span className="badge">{f.badge}</span>}
            </button>
          ))}
        </nav>

        <TaskList
          tasks={tasks}
          onToggle={handleToggle}
          onEdit={handleEdit}
          onDelete={handleDelete}
          filter={filter}
        />
      </main>

      {showForm && (
        <TaskForm
          task={editTask}
          onSave={handleSave}
          onClose={() => { setShowForm(false); setEditTask(null); }}
        />
      )}

      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.type === 'success' && '✓ '}
            {t.type === 'error' && '✕ '}
            {t.type === 'reminder' && '⏰ '}
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
