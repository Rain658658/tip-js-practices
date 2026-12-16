-- Q1: все задачи с названием категории, порядок по id задачи.
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id,
       c.name AS category_name
FROM public.tasks AS t
JOIN public.categories AS c ON c.id = t.category_id
ORDER BY t.id;

-- Q2: невыполненные задачи высокого приоритета в категории 2 (id 4, 34).
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id
FROM public.tasks AS t
WHERE t.completed = false
  AND t.priority = 'high'
  AND t.category_id = 2
ORDER BY t.id;

-- Q3: название содержит ПРОВЕР без учёта регистра (id 7, 16).
SELECT t.id,
       t.title,
       t.priority,
       t.category_id
FROM public.tasks AS t
WHERE t.title ILIKE '%ПРОВЕР%'
ORDER BY t.id;

-- Q4: число задач в каждой категории, включая пустые (id 1/2/3 -> 3/6/3).
SELECT c.id        AS category_id,
       c.name      AS category_name,
       count(t.id) AS task_count
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5: число выполненных и невыполненных задач по категориям.
SELECT c.id AS category_id,
       c.name AS category_name,
       count(t.id) FILTER (WHERE t.completed)     AS completed_count,
       count(t.id) FILTER (WHERE NOT t.completed) AS active_count
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6: категории, у которых не менее четырёх задач (HАVING; категория 2, 6).
SELECT c.id        AS category_id,
       c.name      AS category_name,
       count(t.id) AS task_count
FROM public.categories AS c
JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

-- Q7: задача id 4 с именами полей API; category_id как "categoryId".
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id AS "categoryId"
FROM public.tasks AS t
WHERE t.id = 4;