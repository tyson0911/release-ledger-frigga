# ReleaseLedger

A MERN workspace for tracking release verification. Create a release, update its checks with evidence notes and see whether it is ready, blocked or still in progress.

![Release readiness dashboard](docs/release-readiness.png)

## Features

- Create releases with a unique version tag and three default checks.
- Record passed, failed or pending results and optional evidence notes.
- Add custom checks, up to 30 per release.
- View calculated readiness and progress. Any failed check blocks the release; all checks must pass for readiness.
- Delete a release after confirmation.
- Receive structured validation, duplicate-version and missing-resource errors.

## Stack and architecture

React and Vite provide the interface. Express and Node.js expose the REST API. Mongoose connects to MongoDB. The browser calls the API through the Vite development proxy or the same origin when serving the built app.

~~~text
React UI → /api/releases → Express routes → Mongoose → MongoDB
             ← JSON response and calculated readiness ←
~~~

The server validates inputs at the API boundary. The version index enforces uniqueness. Check updates use a single atomic database operation.

## Setup

Use Node.js 24 (tested with 24.22.1), npm and MongoDB. From the project directory:

~~~powershell
npm ci
Copy-Item .env.example .env
docker compose up -d
npm run dev
~~~

Docker Compose starts a local MongoDB on port 27017. Alternatively, set MONGODB_URI in .env to your own MongoDB instance. The API listens on 127.0.0.1:4000 and Vite prints the UI address. Do not commit .env or credentials.

To serve a production build locally:

~~~powershell
npm run build
npm start
~~~

Open http://127.0.0.1:4000. Stop the server before starting another process on that port.

## Quick demonstration

~~~powershell
npm run demo
~~~

The demo builds the UI and starts an isolated temporary MongoDB with sample releases at http://127.0.0.1:4000. It needs no Docker or .env. The first run downloads a MongoDB binary, which can be large. Demo changes disappear when the process stops.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Server health |
| GET | /api/releases | List releases |
| POST | /api/releases | Create with name and version |
| GET | /api/releases/:id | Get one release |
| PATCH | /api/releases/:id/checks/:checkId | Update status and note |
| POST | /api/releases/:id/checks | Add a check with label |
| DELETE | /api/releases/:id | Delete a release |

## Testing

~~~powershell
npm test
npm run build
~~~

Integration tests start an isolated MongoDB instance with mongodb-memory-server. Its first run downloads a binary. Tests cover creation, persistence, duplicate versions, invalid input, check updates, readiness, deletion and malformed JSON. They do not use your configured database.

## AI development experience

The implementation and automated checks were prepared with Codex assistance. Code0-specific development activities for this application are still pending. Complete the following in the Code0 VS Code extension and replace each entry with the actual response, independent verification and outcome before submitting.

| Activity | Suggested Code0 request | Verify | Outcome |
| --- | --- | --- | --- |
| API review | Review release creation validation and duplicate handling. | Check validation.js, the version index and HTTP tests. | Pending |
| Data review | Trace how check updates affect readiness. | Follow the atomic update and presentRelease(). | Pending |
| UI review | Review error handling in the create dialog. | Inspect the dialog and reproduce a duplicate version. | Pending |
| Test review | Identify missing edge cases in the release API tests. | Inspect assertions and run npm test. | Pending |

For each activity, record how Code0 helped, which files or behavior you checked and what changed or was confirmed. Keep the actual results and any limitations.

## Limitations

This is a local, single-user prototype. It has no authentication, role-based access, audit history or multi-tenant isolation. Add those controls before public deployment. Notes are plain text, and readiness is derived from the current check statuses.

## Project layout

~~~text
client/src/        React interface and API client
server/models/     Mongoose schemas and readiness calculation
server/routes/     REST endpoints
server/test/       MongoDB-backed integration tests
server/validation.js
scripts/demo.js     Isolated demonstration data
docs/               Dashboard screenshot
~~~
