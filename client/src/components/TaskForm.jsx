import { useState, useEffect } from 'react';

function toLocalDT(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TaskForm({ task, onSave, onClose }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setStartTime(toLocalDT(task.start_time));
      setEndTime(toLocalDT(task.end_time));
      setPriority(task.priority || 'medium');
    }
  }, [task]);

  const validate = () => {
    const e = {};
    if (!title.trim()) e.title = 'Title is required';
    if (startTime && endTime && new Date(endTime) <= new Date(startTime))
      e.endTime = 'End time must be after start time';
    return e;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    onSave({
      title: title.trim(),
      description: description.trim(),
      start_time: startTime ? new Date(startTime).toISOString() : null,
      end_time: endTime ? new Date(endTime).toISOString() : null,
      priority,
    });
  };

  const priorities = [
    { value: 'low',    label: 'Low',    color: '#22c55e' },
    { value: 'medium', label: 'Medium', color: '#f59e0b' },
    { value: 'high',   label: 'High',   color: '#ef4444' },
  ];

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>{task ? 'Edit Task' : 'New Task'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="task-form">
          <div className="form-group">
            <label>Title *</label>
            <input
              type="text"
              value={title}
              onChange={e => { setTitle(e.target.value); setErrors({}); }}
              placeholder="What needs to be done?"
              autoFocus
              className={errors.title ? 'input-error' : ''}
            />
            {errors.title && <span className="error-msg">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Add more details (optional)"
              rows={3}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Start Time</label>
              <input
                type="datetime-local"
                value={startTime}
                onChange={e => { setStartTime(e.target.value); setErrors({}); }}
              />
            </div>
            <div className="form-group">
              <label>End Time</label>
              <input
                type="datetime-local"
                value={endTime}
                min={startTime}
                onChange={e => { setEndTime(e.target.value); setErrors({}); }}
                className={errors.endTime ? 'input-error' : ''}
              />
              {errors.endTime && <span className="error-msg">{errors.endTime}</span>}
            </div>
          </div>

          <div className="form-group">
            <label>Priority</label>
            <div className="priority-group">
              {priorities.map(p => (
                <button
                  key={p.value}
                  type="button"
                  className={`priority-btn ${priority === p.value ? 'selected' : ''}`}
                  style={{ '--p-color': p.color }}
                  onClick={() => setPriority(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">
              {task ? 'Update Task' : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
