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

Four Code0 chat reviews informed the following verification and follow-up work. The reviews inspected source without editing it.

### 1. API review

**Request:** Review release creation, validation and duplicate versions.

**Code0 helped:** It traced POST /api/releases through input validation, version normalization, default checks and the unique MongoDB index. It identified the 409 response for a duplicate.

**Independent verification:** I checked server/validation.js, server/routes/releases.js, server/models/Release.js, server/app.js and the duplicate-version test.

**Outcome:** The source confirmed the flow. The duplicate message now tells the user to enter a different version, and the test asserts the response body.

### 2. Data flow review

**Request:** Trace a check update from the UI through MongoDB to the readiness badge.

**Code0 helped:** It identified the atomic nested-check update and explained that readiness is calculated from check statuses in presentRelease().

**Independent verification:** I followed client/src/main.jsx, client/src/api.js, server/routes/releases.js and server/models/Release.js. The integration test checks blocked and ready transitions.

**Outcome:** A failed check takes precedence over pending checks. All checks must pass for readiness.

### 3. UI error review

**Request:** Review the create dialog when a duplicate version is rejected.

**Code0 helped:** It traced the 409 error to the dialog and suggested a more actionable message beside the version field with focus on that field.

**Independent verification:** I inspected the API error handling and create dialog, and checked the duplicate response in the API tests.

**Outcome:** The follow-up change adds field-level feedback, an accessible error association and focus on the version input.

### 4. Test review

**Request:** Review API test coverage and identify missing edge cases.

**Code0 helped:** It identified independent validation boundaries, unknown IDs, note persistence, custom-check limits, error bodies and list ordering as useful additions.

**Independent verification:** I reviewed server/test/releases.test.js and ran npm test against an isolated MongoDB instance.

**Outcome:** Tests were expanded to cover those cases. The expanded suite passes, and the production build succeeds.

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
