import { Router } from 'express';
import { validateTask } from '../validation.js';

export function tasksRouter(store) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(store.list());
  });

  router.get('/:id', (req, res) => {
    const task = store.get(req.params.id);
    if (!task) return notFound(res, req.params.id);
    res.json(task);
  });

  router.post('/', (req, res) => {
    const task = store.create(validateTask(req.body));
    res.status(201).location(`${req.baseUrl}/${task.id}`).json(task);
  });

  router.patch('/:id', (req, res) => {
    const changes = validateTask(req.body, { partial: true });
    const task = store.update(req.params.id, changes);
    if (!task) return notFound(res, req.params.id);
    res.json(task);
  });

  router.delete('/:id', (req, res) => {
    if (!store.remove(req.params.id)) return notFound(res, req.params.id);
    res.status(204).end();
  });

  return router;
}

function notFound(res, id) {
  return res.status(404).json({ error: 'Not found', message: `No task with id ${id}` });
}
