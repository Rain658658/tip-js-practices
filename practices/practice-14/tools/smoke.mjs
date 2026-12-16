const base = (process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:5505').replace(/\/+$/, '');

async function getJson(path) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(3000) });
  const body = await response.json();
  return { status: response.status, body };
}

const live = await getJson('/health/live');
if (live.status !== 200 || live.body?.status !== 'ok') {
  throw new Error(`liveness failed: ${live.status}`);
}

const ready = await getJson('/health/ready');
if (ready.status !== 200 || ready.body?.status !== 'ready' || typeof ready.body?.version !== 'string') {
  throw new Error(`readiness failed: ${ready.status}`);
}

const tasks = await getJson('/api/tasks');
if (tasks.status !== 200 || !Array.isArray(tasks.body?.data)) {
  throw new Error(`tasks failed: ${tasks.status}`);
}

console.log('Smoke OK:', { version: ready.body.version, tasks: tasks.body.data.length });