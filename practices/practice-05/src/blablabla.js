import { createApiClient } from "./api-client.js";
import { createTaskApi } from "./task-api.js";

// Настройка клиента
const client = createApiClient({ baseUrl: "http://127.0.0.1:5505/api" });
const api = createTaskApi(client);

async function run() {
  try {
    const result = await api.getTasks({ completed: false, priority: "high" });
    console.log("IDs:", result.tasks.map(t => t.id));
    console.log("meta.total:", result.meta.total);
  } catch (err) {
    console.error("Ошибка:", err);
  }
}

run();