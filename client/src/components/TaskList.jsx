import TaskItem from './TaskItem.jsx';

const emptyMessages = {
  all: { icon: '📋', title: 'No tasks yet', sub: 'Click "+ New Task" to get started' },
  today: { icon: '📅', title: 'Nothing due today', sub: 'Enjoy your free day!' },
  upcoming: { icon: '🔮', title: 'No upcoming tasks', sub: 'Your future is clear' },
  overdue: { icon: '✅', title: 'No overdue tasks', sub: 'You\'re all caught up!' },
  completed: { icon: '🎉', title: 'No completed tasks', sub: 'Complete a task to see it here' },
};

export default function TaskList({ tasks, onToggle, onEdit, onDelete, filter }) {
  if (tasks.length === 0) {
    const { icon, title, sub } = emptyMessages[filter] || emptyMessages.all;
    return (
      <div className="empty-state">
        <div className="empty-icon">{icon}</div>
        <h3>{title}</h3>
        <p>{sub}</p>
      </div>
    );
  }

  return (
    <div className="task-list">
      {tasks.map(task => (
        <TaskItem
          key={task.id}
          task={task}
          onToggle={onToggle}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
