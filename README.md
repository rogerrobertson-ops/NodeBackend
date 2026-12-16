# NodeBackend

[![CI](https://github.com/rogerrobertson-ops/NodeBackend/actions/workflows/ci.yml/badge.svg)](https://github.com/rogerrobertson-ops/NodeBackend/actions/workflows/ci.yml)

A small tasks REST API built with **Express 5** on **Node.js 22+**. It is the backend half of a
full-stack pair: [ReactFrontend](https://github.com/rogerrobertson-ops/ReactFrontend) is the UI that calls it.
Both ship as containers built by AWS CodeBuild and run on Amazon ECS.

```
Browser ──► ReactFrontend (nginx) ──/api/*──► NodeBackend (Express) ──► in-memory task store
```

## Run it

```bash
npm install
npm run dev          # http://localhost:3000, restarts on file changes
```

Then start [ReactFrontend](https://github.com/rogerrobertson-ops/ReactFrontend) with `npm run dev`; it proxies `/api` to this server.

```bash
curl -s localhost:3000/api/tasks
curl -s -X POST localhost:3000/api/tasks -H 'Content-Type: application/json' -d '{"title":"Write the runbook"}'
curl -s -X PATCH localhost:3000/api/tasks/<id> -H 'Content-Type: application/json' -d '{"done":true}'
```

## API

| Method | Path | Body | Response |
|--------|------|------|----------|
| `GET` | `/api/tasks` | | `200` all tasks, oldest first |
| `GET` | `/api/tasks/:id` | | `200` task, or `404` |
| `POST` | `/api/tasks` | `{"title": "...", "done": false}` | `201` task with a `Location` header |
| `PATCH` | `/api/tasks/:id` | `{"title"?: "...", "done"?: true}` | `200` updated task, or `404` |
| `DELETE` | `/api/tasks/:id` | | `204`, or `404` |
| `GET` | `/health` | | `200 {"status":"ok"}` for load balancer and container health checks |

A task looks like `{"id": "<uuid>", "title": "...", "done": false, "createdAt": "...", "updatedAt": "..."}`.
Titles are trimmed and limited to 200 characters. Invalid requests get a `400` naming each bad field:

```json
{ "error": "Validation failed", "errors": { "title": "is required" } }
```

Tasks are kept in memory, so they reset when the server restarts. `src/taskStore.js` is the only
place that touches storage; a database-backed store with the same five methods can replace it.

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `3000` | Listen port |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `CORS_ORIGINS` | none | Comma-separated browser origins allowed to call the API directly. Not needed when the frontend proxies `/api`. |

## Production details

- **Security headers** with Helmet; `X-Powered-By` removed; CORS off unless origins are listed
- **Request size limit** of 16 KB on JSON bodies
- **Structured JSON logs** (pino), one line per request, ready for CloudWatch Logs or Loki
- **Graceful shutdown** on `SIGTERM`: in-flight requests finish before the container stops
- **Container** runs as the unprivileged `node` user, installs only production dependencies from the lockfile, and has a health check

## Tests

```bash
npm test
```

16 tests with Node's built-in test runner and supertest, covering every route, validation, 404s,
malformed JSON, security headers and CORS. GitHub Actions runs them on Node 22 and 24, audits
dependencies, then builds the image and exercises the running container.

## Deploy (AWS)

`buildspec.yml` is for an AWS CodeBuild project (privileged mode on) in a CodePipeline:

1. Logs in to Amazon ECR using the build's own account (nothing hard-coded)
2. Builds the image and tags it with the commit SHA and `latest`
3. Pushes both tags and writes `imagedefinitions.json` for the ECS deploy action

Set `IMAGE_REPO_NAME` to your ECR repository and `CONTAINER_NAME` to the container name in your
ECS task definition. To avoid Docker Hub rate limits on the base image, give the project
`DOCKERHUB_USER` and `DOCKERHUB_TOKEN` from Secrets Manager.

## License

[MIT](LICENSE)
