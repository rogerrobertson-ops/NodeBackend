import { randomUUID } from 'node:crypto';

/**
 * In-memory task storage. Swap for a database-backed store with the same methods
 * (list, get, create, update, remove) without touching the routes.
 */
export class TaskStore {
  #tasks = new Map();

  list() {
    return [...this.#tasks.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  get(id) {
    return this.#tasks.get(id);
  }

  create({ title, done = false }) {
    const now = new Date().toISOString();
    const task = { id: randomUUID(), title, done, createdAt: now, updatedAt: now };
    this.#tasks.set(task.id, task);
    return task;
  }

  update(id, changes) {
    const task = this.#tasks.get(id);
    if (!task) return undefined;
    const updated = { ...task, ...changes, updatedAt: new Date().toISOString() };
    this.#tasks.set(id, updated);
    return updated;
  }

  remove(id) {
    return this.#tasks.delete(id);
  }
}
