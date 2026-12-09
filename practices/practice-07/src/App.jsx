import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';
import { selectTasks, getTaskStats, addTask, updateTask, toggleTask, removeTask } from './domain/task-service.js';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);

  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId ? tasks.find(t => t.id === editingId) : null;

  const handleSave = (value) => {
    if (editingId !== null) {
      if (!tasks.some(t => t.id === editingId)) return false;
      setTasks(prev => updateTask(prev, editingId, value));
      setEditingId(null);
    } else {
      setTasks(prev => {
        const nextId = prev.length > 0 ? Math.max(...prev.map(t => t.id)) + 1 : 1;
        return addTask(prev, value, nextId);
      });
    }
    return true;
  };

  const handleToggle = (id) => {
    setTasks(prev => toggleTask(prev, id));
  };

  const handleDelete = (id) => {
    if (!window.confirm("Удалить задачу?")) return;
    setTasks(prev => removeTask(prev, id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.</p>
      <TaskStats stats={stats} />

      <TaskForm
        key={editingId ?? 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={() => setEditingId(null)}
      />

      <TaskFilters
        filters={filters}
        categories={categories}
        onChange={setFilters}
      />

      <TaskList
        tasks={visibleTasks}
        categories={categories}
        onToggle={handleToggle}
        onEdit={setEditingId}
        onDelete={handleDelete}
      />
    </main>
  );
}