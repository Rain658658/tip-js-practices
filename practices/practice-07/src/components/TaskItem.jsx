export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  const priorities = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };
  return (
    <li>
      <h3>{task.title}</h3>
      <p>
        Статус: <strong>{task.completed ? 'Выполнена' : 'В работе'}</strong> |
        Приоритет: {priorities[task.priority]} |
        Категория: {categoryName}
      </p>
      <div className="actions">
        <button type="button" onClick={() => onToggle(task.id)}>Сменить статус</button>
        <button type="button" onClick={() => onEdit(task.id)}>Изменить</button>
        <button type="button" onClick={() => onDelete(task.id)}>Удалить</button>
      </div>
    </li>
  );
}