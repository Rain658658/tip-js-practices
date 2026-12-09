export default function TaskFilters({ filters, categories, onChange }) {
  const handleChange = (e) => {
    const { name, value } = e.target;
    onChange({ ...filters, [name]: value });
  };

  const handleReset = () => {
    onChange({ q: '', completed: '', priority: '', categoryId: '' });
  };

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input name="q" placeholder="Поиск..." value={filters.q} onChange={handleChange} />

        <select name="completed" value={filters.completed} onChange={handleChange}>
          <option value="">Все статусы</option>
          <option value="false">В работе</option>
          <option value="true">Выполненные</option>
        </select>

        <select name="priority" value={filters.priority} onChange={handleChange}>
          <option value="">Все приоритеты</option>
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>

        <select name="categoryId" value={filters.categoryId} onChange={handleChange}>
          <option value="">Все категории</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <button type="button" onClick={handleReset}>Сбросить фильтры</button>
      </div>
    </section>
  );
}