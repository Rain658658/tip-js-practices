import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState({
    title: initialTask ? initialTask.title : '',
    priority: initialTask ? initialTask.priority : 'medium',
    categoryId: initialTask ? String(initialTask.categoryId) : (categories[0]?.id ? String(categories[0].id) : '')
  });

  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setDraft(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: '' }));
    setSaveError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateTaskDraft(draft, categories);

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const success = onSave(validation.value);
    if (success) {
      if (!initialTask) {
        setDraft({ title: '', priority: 'medium', categoryId: String(categories[0]?.id || '') });
      }
      setErrors({});
    } else {
      setSaveError('Не удалось сохранить задачу (возможно, она была удалена).');
    }
  };

  return (
    <section aria-label="Форма задачи">
      <h2>{initialTask ? 'Редактирование задачи' : 'Добавление задачи'}</h2>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">Название</label>
        <input
          id="task-title"
          name="title"
          value={draft.title}
          onChange={handleChange}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "title-error" : undefined}
        />
        {errors.title && <span id="title-error" className="error" role="alert">{errors.title}</span>}

        <label htmlFor="task-priority">Приоритет</label>
        <select id="task-priority" name="priority" value={draft.priority} onChange={handleChange}>
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>

        <label htmlFor="task-category">Категория</label>
        <select
          id="task-category"
          name="categoryId"
          value={draft.categoryId}
          onChange={handleChange}
          aria-invalid={!!errors.categoryId}
          aria-describedby={errors.categoryId ? "category-error" : undefined}
        >
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {errors.categoryId && <span id="category-error" className="error" role="alert">{errors.categoryId}</span>}

        <div style={{ marginTop: '15px' }}>
          <button type="submit">Сохранить</button>
          {initialTask && <button type="button" onClick={onCancel}>Отменить</button>}
        </div>

        {saveError && <p className="error" role="alert">{saveError}</p>}
      </form>
    </section>
  );
}