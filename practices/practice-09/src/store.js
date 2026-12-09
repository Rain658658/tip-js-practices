import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

export function createStore() {
  const tasks = seedTasks.map(task => ({ ...task }));
  const categories = seedCategories.map(category => ({ ...category }));

  let nextId = Math.max(...tasks.map(t => t.id)) + 1;

  return {
    listTasks: filters => selectTasks(tasks, filters),
    getTask: id => findTask(tasks, id),
    listCategories: () => categories.map(category => ({ ...category })),

    addTask: (draft) => {
      const newTask = {
        id: nextId++,
        title: draft.title.trim(),
        priority: draft.priority,
        categoryId: draft.categoryId,
        completed: false
      };
      tasks.push(newTask);
      return newTask;
    }
  };
} 