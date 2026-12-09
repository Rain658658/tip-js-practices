import TaskItem from './TaskItem.jsx';

export default function TaskList({ tasks, categories, onToggle, onEdit, onDelete }) {
  if (tasks.length === 0) {
    return (
      <section aria-label="Список задач">
        <h2>Задачи</h2>
        <p>Задач по выбранным фильтрам не найдено.</p>
      </section>
    );
  }

  return (
    <section aria-label="Список задач">
      <h2>Задачи (Найдено: {tasks.length})</h2>
      <ul>
        {tasks.map(task => {
          const cat = categories.find(c => c.id === task.categoryId);
          return (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={cat ? cat.name : 'Без категории'}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          );
        })}
      </ul>
    </section>
  );
}