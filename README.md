# Campus Lost &amp; Found — Sai University

A full-stack, database-driven web application where Sai University students can report lost
belongings, post items they have found, search the campus listings, submit ownership claims and
track the recovery — with a separate administrator dashboard for moderation.

Built for the **Web Technology and Internet Programming** individual project (20 marks),
B.Tech CSE, School of Computing and Data Science, Sai University.

| | |
|---|---|
| **Frontend** | HTML5, CSS3, vanilla JavaScript (ES6 modules), Fetch API |
| **Backend** | Node.js, Express.js, REST API, JWT, bcrypt, Multer |
| **Database** | MongoDB with Mongoose ODM |
| **Testing** | Postman collection (36 requests, 81 assertions) + Node API test suite |
| **Version control** | Git and GitHub |

---

## Table of contents

1. [Problem statement](#1-problem-statement)
2. [Objectives](#2-objectives)
3. [Features](#3-features)
4. [Technology stack](#4-technology-stack)
5. [Application architecture](#5-application-architecture)
6. [Database design](#6-database-design)
7. [Folder structure](#7-folder-structure)
8. [Installation and setup](#8-installation-and-setup)
9. [Environment variables](#9-environment-variables)
10. [MongoDB setup](#10-mongodb-setup)
11. [Running the application](#11-running-the-application)
12. [Seeding sample data](#12-seeding-sample-data)
13. [Demo accounts](#13-demo-accounts)
14. [API documentation](#14-api-documentation)
15. [Postman testing](#15-postman-testing)
16. [Automated API tests](#16-automated-api-tests)
17. [Security measures](#17-security-measures)
18. [The additional feature: smart matching](#18-the-additional-feature-smart-matching)
19. [Deployment](#19-deployment)
20. [Troubleshooting](#20-troubleshooting)
21. [Screens and workflow summary](#21-screens-and-workflow-summary)

---

## 1. Problem statement

Students regularly lose personal belongings on campus — wallets, phones, ID cards, chargers,
notebooks — while others find these items with no reliable way of returning them. Word of mouth
and WhatsApp groups are slow, unsearchable and quickly buried.

The campus needs one shared, searchable register of lost and found items, with a trustworthy way to
prove ownership before an item is handed over, and a simple dashboard for the student affairs office
to moderate the listings.

## 2. Objectives

- Provide a single portal to **report** lost and found items with photos, categories, locations and dates.
- Let students **search and filter** the whole campus inventory in real time (keyword, category, location, type).
- Give a **claim workflow** so an item is only returned to a student who can prove ownership.
- Give every student a **dashboard** of their own reports and claims.
- Give administrators a **dashboard** with live statistics, moderation and claim decisions.
- Enforce **authentication and role-based authorisation** so personal data and admin functions stay protected.
- Implement one **additional innovative feature** — rule-based smart duplicate and matching alerts.

## 3. Features

### Student-facing

| Feature | Detail |
|---|---|
| Landing page | Hero with search, live statistics from MongoDB, recently reported items, "how it works" |
| Registration | Full name, university email, student ID, password + confirm; university email domain is enforced |
| Login / logout | JWT session, token stored in `localStorage`, protected pages redirect to login |
| Browse items | Server-side search, category filter, location filter, type filter, four sort options, pagination, clear filters |
| Report lost item | Validated form, category list, campus location suggestions, date picker, image upload with preview |
| Report found item | Same form for found items, with guidance for verifying owners |
| Item details | Large image, full description, identifying information, reporter card (contact details stay private), claim button |
| Claim submission | Explanation, identifying details, additional proof; duplicate and self-claims are blocked |
| Smart matching | Possible matches are shown immediately after reporting, and on the item details page |
| Dashboard | Live counters (my lost, my found, pending claims, approved claims), my reports, my claims, account details |
| Claim review | The student who reported a found item can approve or reject claims from their dashboard |
| Responsive UI | Desktop, laptop, tablet and mobile layouts; sticky navigation with a mobile menu |

### Administrator

| Feature | Detail |
|---|---|
| Admin dashboard | Users, listings, active/recovered counts, pending claims, recovery rate |
| Charts | Listings by category, claim status distribution, item status distribution (CSS bar charts from MongoDB aggregates) |
| Listing management | View every listing in any status, update the status inline, delete inappropriate listings |
| Claim management | View every claim with claimant details, approve or reject |
| User overview | Registered students with report counts and join dates |
| Access control | Every admin route requires a valid JWT **and** `role: 'admin'` |

### Additional innovative feature

Rule-based **smart duplicate and matching alerts** (see [section 18](#18-the-additional-feature-smart-matching)).

## 4. Technology stack

| Layer | Technology | Why |
|---|---|---|
| Markup | HTML5 (semantic elements, forms, validation attributes) | University requirement |
| Styling | CSS3 — custom properties, grid, flexbox, media queries | University requirement, no framework |
| Behaviour | JavaScript ES6+ modules, DOM APIs, `fetch`, `async/await` | University requirement |
| Server | Node.js + Express.js | REST API, middleware, static hosting |
| Database | MongoDB + Mongoose | Document model fits item listings, references for users/claims |
| Auth | `jsonwebtoken` + `bcryptjs` | Stateless sessions, hashed passwords |
| Uploads | Multer (disk storage) | Item photos with type and size validation |
| Validation | express-validator + Mongoose schema validation | Two layers of input validation |
| Security | Helmet, CORS allow-list, express-rate-limit | Hardening |
| Dev tooling | nodemon, dotenv, morgan | Developer experience |
| Testing | Postman / newman, custom Node test suite | API evidence for the report |

> The frontend deliberately uses **no** React, Angular, Vue or CSS framework.

## 5. Application architecture

```mermaid
flowchart TD
    subgraph Browser["Browser (HTML5 + CSS3 + ES6 modules)"]
        UI["Pages: index, browse, report-lost, report-found,\nitem-details, dashboard, admin, login, register"]
        JS["js/api.js - fetch wrapper\njs/auth.js - JWT session\njs/ui.js - layout, toasts, modals"]
        UI --> JS
    end

    JS -- "HTTPS / JSON + multipart\nAuthorization: Bearer <JWT>" --> API

    subgraph Server["Node.js + Express server (port 5000)"]
        API["REST routes\n/api/auth  /api/items\n/api/claims  /api/admin  /api/stats"]
        MW["Middleware\nhelmet, cors, morgan,\nprotect, adminOnly, validate, multer"]
        CTL["Controllers\nbusiness rules + status codes"]
        MDL["Mongoose models\nUser, Item, Claim"]
        API --> MW --> CTL --> MDL
    end

    MDL -- "Mongoose driver" --> DB[("MongoDB\nusers, items, claims")]
    API -- "static files" --> UI
    API -- "GET /uploads/*" --> FILES[("Uploaded images\nbackend/uploads")]
```

### Request lifecycle (example: submitting a claim)

```mermaid
sequenceDiagram
    participant S as Student (browser)
    participant R as Express route
    participant M as Auth middleware
    participant C as Claim controller
    participant D as MongoDB

    S->>R: POST /api/claims + JWT
    R->>M: protect()
    M->>D: find user by id from token
    M-->>R: req.user
    R->>C: validated body
    C->>D: Item.findById(item)
    C->>C: type must be found, status active, not own item, no duplicate claim
    C->>D: Claim.create(...)
    C-->>S: 201 + populated claim
```

### Frontend page flow

```mermaid
flowchart LR
    Home --> Browse
    Home --> Login
    Home --> Register
    Register --> Dashboard
    Login --> Dashboard
    Login --> Admin[Admin panel - role admin only]
    Browse --> Details[Item details]
    Details -->|Submit claim| Claims[(claim stored)]
    Dashboard -->|Review claims| Claims
    Claims -->|Approve| Recovered[Item status = recovered]
    Dashboard --> ReportLost[Report lost]
    Dashboard --> ReportFound[Report found]
    ReportLost -->|Smart matching| Details
    ReportFound -->|Smart matching| Details
```

## 6. Database design

Three collections with references (`ObjectId` + `ref`).

```mermaid
erDiagram
    USER ||--o{ ITEM : "reports (reportedBy)"
    USER ||--o{ CLAIM : "submits (claimant)"
    ITEM ||--o{ CLAIM : "receives (item)"
    USER ||--o{ CLAIM : "reviews (reviewedBy)"

    USER {
        ObjectId _id PK
        string name
        string email UK "lowercase, unique, university domain"
        string studentId UK
        string password "bcrypt hash, select:false"
        string role "user | admin"
        date createdAt
        date updatedAt
    }

    ITEM {
        ObjectId _id PK
        string itemName
        string category "enum of 10 categories"
        string description
        string location
        date date "cannot be in the future"
        string type "lost | found"
        string image "/uploads/<file> or null"
        string additionalDetails
        ObjectId reportedBy FK "-> USER"
        string status "active | claimed | recovered"
        date createdAt
        date updatedAt
    }

    CLAIM {
        ObjectId _id PK
        ObjectId item FK "-> ITEM"
        ObjectId claimant FK "-> USER"
        string explanation
        string identifyingDetails
        string additionalInfo
        string status "pending | approved | rejected"
        ObjectId reviewedBy FK "-> USER"
        date reviewedAt
        string reviewNote
        date createdAt
        date updatedAt
    }
```

### Indexes

| Collection | Index | Purpose |
|---|---|---|
| User | `email` unique | Prevents duplicate accounts, fast login |
| User | `studentId` unique | One account per student |
| Item | `status`, `type`, `createdAt` compound | The browse query (`status=active`, filter by type, newest first) |
| Item | `category`, `location`, `reportedBy` | Filters and "my reports" |
| Item | `itemName` | Name searches |
| Claim | `item` + `claimant` **unique** | One claim per student per item |
| Claim | `status` | Admin claim filters |

### Status model

```
Item :  active  ──►  claimed  ──►  recovered
        (open)      (decision pending)   (handed over)

Claim:  pending ──► approved  (item becomes recovered, other pending claims auto-rejected)
               └─► rejected  (item stays active for other claims)
```

## 7. Folder structure

```
campus-lost-found/
├── backend/
│   ├── config/
│   │   ├── config.js            # reads .env, university domains, limits
│   │   ├── constants.js         # categories, types, statuses, roles
│   │   └── db.js                # Mongoose connection + readable errors
│   ├── controllers/
│   │   ├── authController.js    # register, login, me
│   │   ├── itemController.js    # list/search/filter, CRUD, matches
│   │   ├── claimController.js   # submit, list, review
│   │   ├── adminController.js   # dashboard stats, users, items, claims
│   │   └── statsController.js   # public home page statistics
│   ├── middleware/
│   │   ├── auth.js              # protect, optionalAuth, adminOnly
│   │   ├── upload.js            # Multer storage + file validation
│   │   ├── validate.js          # express-validator result handler
│   │   └── errorHandler.js      # 404 + single JSON error handler
│   ├── models/
│   │   ├── User.js              # bcrypt pre-save hook, matchPassword
│   │   ├── Item.js              # indexes, date validation, virtuals
│   │   └── Claim.js             # unique (item, claimant) index
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── itemRoutes.js
│   │   ├── claimRoutes.js
│   │   ├── adminRoutes.js
│   │   └── statsRoutes.js
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── asyncHandler.js
│   │   ├── generateToken.js
│   │   ├── matching.js          # smart matching algorithm
│   │   └── fileUtils.js
│   ├── validators/
│   │   ├── authValidators.js
│   │   ├── itemValidators.js
│   │   └── claimValidators.js
│   ├── tests/api.test.js        # 41 automated API checks
│   ├── uploads/                 # uploaded images (seed/ holds demo SVGs)
│   ├── seed.js                  # demo users, 12 items, 3 claims
│   ├── server.js                # Express app + startup
│   └── package.json
├── frontend/
│   ├── index.html               # home
│   ├── browse.html              # search + filters
│   ├── report-lost.html
│   ├── report-found.html
│   ├── item-details.html
│   ├── dashboard.html
│   ├── admin.html
│   ├── login.html
│   ├── register.html
│   ├── css/style.css            # design system (tokens, components, responsive)
│   ├── js/
│   │   ├── config.js            # API base URL detection, categories, locations
│   │   ├── api.js               # fetch wrapper + ApiError
│   │   ├── auth.js              # session helpers + route guards
│   │   ├── ui.js                # navbar, footer, toasts, modals, cards, pagination
│   │   ├── icons.js             # inline SVG icon set
│   │   ├── matches.js           # match cards
│   │   ├── edit-item.js         # shared edit modal
│   │   ├── claim-review.js      # shared claim review modal
│   │   └── pages/               # one module per page
│   └── assets/                  # favicon + placeholder image
├── postman/
│   └── campus-lost-found.postman_collection.json
├── docs/
│   └── VIVA_NOTES.md            # walkthrough, demo script, likely viva questions
├── render.yaml                  # one-click Render Blueprint (free plan)
├── .env.example
├── .gitignore
├── package.json                 # root convenience scripts
└── README.md
```

## 8. Installation and setup

### Prerequisites

- Node.js **18 or newer** (`node -v`)
- MongoDB **6 or newer** locally, or a free MongoDB Atlas cluster
- Git (optional, for version control)

### Steps

```bash
# 1. Clone (or unzip) the project and enter it
cd campus-lost-found

# 2. Install backend dependencies (the root postinstall also does this)
npm install

# 3. Create your environment file
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env

# 4. Open .env and set MONGO_URI + JWT_SECRET (see the next two sections)

# 5. Seed the database with demo users, items and claims
npm run seed

# 6. Start the application
npm run dev                   # nodemon, auto restart
# or
npm start                     # plain node
```

Open **http://localhost:5000** — Express serves the API *and* the frontend, so one command is enough.

## 9. Environment variables

Every value lives in `.env` (never committed). `.env.example` documents each one:

| Variable | Default | Meaning |
|---|---|---|
| `NODE_ENV` | `development` | `production` enables stricter secret checks |
| `PORT` | `5000` | HTTP port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/campus_lost_found` | MongoDB connection string |
| `JWT_SECRET` | *(must set)* | Secret used to sign tokens — never sent to the browser |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `UNIVERSITY_EMAIL_DOMAIN` | `saiuniversity.edu.in` | Comma-separated allowed registration domains |
| `CLIENT_ORIGIN` | localhost origins | CORS allow-list |
| `MAX_UPLOAD_MB` | `5` | Maximum image size |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | `admin@saiuniversity.edu.in` / `Admin@12345` | Demo administrator created by the seed script |
| `SEED_STUDENT_PASSWORD` | `Student@123` | Password for the three demo students |

Generate a strong secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 10. MongoDB setup

### Option A — local MongoDB

```bash
# macOS (Homebrew)
brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community

# Windows: install MongoDB Community Server, it runs as a service
# Linux (Ubuntu/Debian) - see the official MongoDB install guide, then:
sudo systemctl start mongod
```

Keep the default in `.env`:

```
MONGO_URI=mongodb://127.0.0.1:27017/campus_lost_found
```

### Option B — MongoDB Atlas (free cloud cluster)

1. Create a free cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a database user (username + password).
3. **Network Access** → add your IP address (or `0.0.0.0/0` for a demo).
4. **Connect → Drivers** → copy the connection string and paste it into `.env`:

```
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/campus_lost_found?retryWrites=true&w=majority
```

### Verify the connection

```bash
npm start
# [db] MongoDB connected: 127.0.0.1/campus_lost_found
# API      : http://localhost:5000/api
# Frontend : http://localhost:5000
```

If MongoDB is not reachable the server **stops with a clear message** — it never pretends to be
connected.

## 11. Running the application

| Command (project root) | What it does |
|---|---|
| `npm install` | Installs root + backend dependencies |
| `npm run dev` | Starts the API and frontend with nodemon |
| `npm start` | Starts the server with plain Node |
| `npm run seed` | Wipes and repopulates users, items and claims with demo data |
| `npm run test:api` | Runs the 41-check API test suite (server must be running) |

Frontend URLs:

| Page | URL |
|---|---|
| Home | http://localhost:5000/ |
| Browse | http://localhost:5000/browse.html |
| Report lost / found | http://localhost:5000/report-lost.html · `/report-found.html` |
| Item details | http://localhost:5000/item-details.html?id=&lt;itemId&gt; |
| Dashboard | http://localhost:5000/dashboard.html |
| Admin | http://localhost:5000/admin.html |
| Login / register | http://localhost:5000/login.html · `/register.html` |

### Using VS Code Live Server for the frontend (optional)

The API base URL is detected automatically: pages served from port 5500 talk to
`http://localhost:5000/api`, and `CLIENT_ORIGIN` already allows it. Start the backend first.

## 12. Seeding sample data

```bash
npm run seed
```

The script clears `users`, `items` and `claims`, then creates:

- 1 administrator
- 3 demo students (synthetic names, not real people)
- **12 lost / found records** across 10 categories and different campus locations, with generated
  placeholder images in `backend/uploads/seed/`
- 3 claims: one **pending**, one **approved** (its item is `recovered`), one **rejected**

> Re-running the seed resets the database — useful before a demonstration.

## 13. Demo accounts

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@saiuniversity.edu.in` | `Admin@12345` |
| Student | `aarav.sharma@saiuniversity.edu.in` | `Student@123` |
| Student | `diya.menon@saiuniversity.edu.in` | `Student@123` |
| Student | `rohan.verma@saiuniversity.edu.in` | `Student@123` |

These are created by `npm run seed` from `.env` values. Registration itself is open to any
`@saiuniversity.edu.in` address — no student data is hardcoded in the source.

## 14. API documentation

Base URL: `http://localhost:5000/api`
Protected routes need `Authorization: Bearer <token>`.
All responses are JSON of the shape `{ success, message?, data?, ... }`.

### Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Create an account. Body: `name, email, studentId, password, confirmPassword` |
| POST | `/auth/login` | Public | Returns `{ token, data: user }` |
| GET | `/auth/me` | Protected | Current user profile |

### Items

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/items` | Public | List active items. Query: `search, category, location, type, status, sort, page, limit, mine` |
| GET | `/items/filters` | Public | Distinct categories and locations for the dropdowns |
| GET | `/items/:id` | Public | One item (+ `myClaim`, `canClaim`, `isOwner` when logged in) |
| GET | `/items/:id/matches` | Public | Possible matches (smart matching) |
| POST | `/items` | Protected | Create a report (`multipart/form-data` for the image) — response includes `matches` |
| PUT | `/items/:id` | Owner or admin | Update a report, replace/remove the image, change status |
| DELETE | `/items/:id` | Owner or admin | Delete a report and its claims |

`sort` accepts `newest` (default), `oldest`, `date`, `name`. `status` accepts `active` (default),
`claimed`, `recovered`, `all`.

### Claims

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/claims` | Protected | Submit a claim: `item, explanation, identifyingDetails, additionalInfo` |
| GET | `/claims/my-claims` | Protected | Claims I submitted |
| GET | `/claims/item/:itemId` | Item reporter or admin | Claims on one of my listings |
| GET | `/claims/:id` | Claimant, reporter or admin | One claim |
| PATCH | `/claims/:id/status` | Item reporter or admin | `{ status: 'approved' \| 'rejected', reviewNote? }` |

### Admin (role `admin` required)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/dashboard` | Statistics, chart data, recent items and claims |
| GET | `/admin/users` | Registered users + report counts (`search`, `page`, `limit`) |
| GET | `/admin/items` | All listings in any status |
| GET | `/admin/claims` | All claims with item and claimant |
| PATCH | `/admin/claims/:id/status` | Approve / reject (alias used by the admin UI) |

### Misc

| Method | Endpoint | Description |
|---|---|---|
| GET | `/stats` | Public home page statistics |
| GET | `/health` | Health check |
| GET | `/uploads/:file` | Uploaded images (static) |

### Status codes used

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created (registration, item, claim) |
| 400 | Validation error / invalid id / already-reviewed claim |
| 401 | Missing, invalid or expired token; wrong credentials |
| 403 | Authenticated but not allowed (not the owner, not an admin, self-claim) |
| 404 | Resource not found |
| 409 | Duplicate email / student id / claim |
| 429 | Too many auth attempts (rate limit) |
| 500 | Unexpected server error (details hidden in production) |

### Example requests

```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Student","email":"test.student@saiuniversity.edu.in","studentId":"SAI2023999","password":"TestPass@123","confirmPassword":"TestPass@123"}'

# Login and keep the token
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aarav.sharma@saiuniversity.edu.in","password":"Student@123"}' | jq -r .token)

# Create a lost report with an image
curl -X POST http://localhost:5000/api/items \
  -H "Authorization: Bearer $TOKEN" \
  -F "itemName=Black Samsung Galaxy A54" \
  -F "category=Mobile Phones" \
  -F "description=Lost near the canteen with a transparent cover" \
  -F "location=Main Canteen" \
  -F "date=2026-11-25" \
  -F "type=lost" \
  -F "image=@/path/to/photo.jpg"

# Search + filter
curl "http://localhost:5000/api/items?search=wallet&type=lost&sort=newest"

# Submit a claim
curl -X POST http://localhost:5000/api/claims \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"item":"<foundItemId>","explanation":"I lost this phone at the canteen on 25 November.","identifyingDetails":"Cracked screen protector, football wallpaper."}'
```

## 15. Postman testing

1. Start the backend (`npm start`) and seed the database (`npm run seed`).
2. Postman → **Import** → `postman/campus-lost-found.postman_collection.json`.
3. The collection already defines `baseUrl = http://localhost:5000`.
4. Open the collection → **Run** (Collection Runner) → *Run Campus Lost & Found*.

The collection has **36 requests in 4 folders with 81 assertions**:

| Folder | Covers |
|---|---|
| 1. Authentication | Register (success, duplicate, wrong domain, mismatched passwords), login (success, wrong password, admin), `/auth/me` with and without a token |
| 2. Items | List, keyword search, type + category filter, single item, invalid id, create (valid / invalid / unauthorised), update own and someone else's item, matches |
| 3. Claims | Submit, duplicate, self-claim, my claims, review as non-owner (403), approve as admin, item becomes recovered, review twice (400) |
| 4. Admin | Dashboard as student (403) and as admin, users, items, claims, delete listing, deleted item returns 404 |

Tokens are stored in collection variables by the test scripts, so the run needs no manual copying.
The collection is repeatable: it registers a fresh `demo.<timestamp>@saiuniversity.edu.in` account
on every run.

**Command line (optional):**

```bash
npx newman run postman/campus-lost-found.postman_collection.json
```

Expected summary:

```
requests    36     0 failed
assertions  81     0 failed
```

## 16. Automated API tests

With the server running in one terminal:

```bash
npm run test:api
```

This runs `backend/tests/api.test.js` — 41 checks covering registration rules, login, protected
routes, search/filter, CRUD ownership rules, image upload, matching, the full claim workflow and
admin authorisation:

```
  PASS  01 Health endpoint returns 200
  ...
  PASS  41 Public statistics endpoint returns live counts (200)

41 passed, 0 failed, 41 total
```

## 17. Security measures

| Risk | Mitigation |
|---|---|
| Plain-text passwords | `bcryptjs` hash (10 salt rounds) in a Mongoose `pre('save')` hook; `password` is `select: false` |
| Session forgery | JWT signed with `JWT_SECRET` from `.env`; secret never reaches the browser |
| Unauthorised editing | Controllers compare the item's `reportedBy` with `req.user._id` before update/delete |
| Unauthorised claim decisions | Only the item's reporter or an admin can call `PATCH /claims/:id/status`; claimants cannot approve their own claim |
| Privilege escalation | `adminOnly` middleware on every `/api/admin` route; role comes from the database, not the token body |
| Invalid input | express-validator on every write route + Mongoose schema validation (enums, lengths, dates, custom validators) |
| Malicious uploads | Multer mime-type **and** extension allow-list (JPG/PNG/WEBP/GIF), 5 MB limit, generated filenames |
| Query injection | Regex metacharacters escaped in search filters; Mongoose casts ids and rejects invalid ObjectIds with 400 |
| Brute force | `express-rate-limit` on `/auth/register` and `/auth/login` (40 requests / 15 min) |
| Information leakage | Errors return a readable message without stack traces in production; reporter emails are never exposed publicly |
| Transport / headers | Helmet security headers, CORS allow-list from `CLIENT_ORIGIN` |
| Secrets in git | `.env` is git-ignored; `.env.example` documents the keys with placeholders |

## 18. The additional feature: smart matching

When a report is created (`POST /api/items`), the server compares it with every **active item of the
opposite type** and scores each candidate (`backend/utils/matching.js`):

| Signal | Weight |
|---|---|
| Same category | +40 |
| Item-name word overlap (Jaccard similarity) | up to +30 |
| Location word overlap | up to +15 |
| Description keyword overlap | up to +15 |

Candidates scoring **35 or more** are returned, sorted by score, with human-readable reasons
("Same category", "Similar item name", …). The report form shows a green
*"Possible match found! We found an item that may belong to you."* panel with match cards and links;
when nothing matches, it explains that the report stays active and new matches appear later.
The same logic powers `GET /api/items/:id/matches` on the item details page.

Example: a student reports *"Black Samsung Galaxy A54 phone"* lost at *Main Canteen*; the seeded
found item *"Samsung Galaxy A54 (Black)"* from the same location scores 88% and is shown instantly.

The algorithm is deterministic and explainable — no external AI service.

## 19. Deployment

The repository ships a **Render Blueprint** (`render.yaml`) so the whole app — REST API *and*
frontend — deploys as one free web service. Render runs `npm install`, then `npm start`, and Express
serves the frontend from the same URL.

### Step 1 — Create the MongoDB Atlas cluster (5 minutes)

Render does not host MongoDB, so the database lives on Atlas (free tier is enough):

1. Sign in at <https://cloud.mongodb.com> → **Create** → **M0 Free** cluster.
2. **Database Access** → *Add New Database User* → username + password (avoid `@ : / ?` in the password).
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`), because Render's
   outbound IPs are not fixed on the free plan.
4. **Connect → Drivers** → copy the string and add the database name:

```
mongodb+srv://<user>:<password>@<cluster>.mongodb.net/campus_lost_found?retryWrites=true&w=majority
```

### Step 2 — Demo data is loaded automatically

`render.yaml` sets `AUTO_SEED=true`. On the **first boot** the server checks the `items`
collection: if it is empty it loads the 12 demo items, 4 accounts and 3 claims itself, then
serves the site. Nothing is deleted, and later restarts skip the step:

```
[seed] AUTO_SEED is on and the database is empty - loading demo data...
[seed]   Users : 4 (1 admin + 3 students)
[seed]   Items : 12
[seed]   Claims: 3
```

So you do **not** need Node.js on your laptop, and you do not need to run the seed script
against Atlas. (Locally `AUTO_SEED` is `false` by default — run `npm run seed` instead.)

If you prefer to control it manually, remove `AUTO_SEED` from `render.yaml` and seed from your
machine with `MONGO_URI` pointing at Atlas, then `npm run seed`.

### Step 3 — Deploy on Render

1. Push the project to GitHub (section 19.4).
2. Render Dashboard → **New +** → **Blueprint** → select the repository → **Apply**.
   Render reads `render.yaml` and asks for the two secrets:
   - `MONGO_URI` → the Atlas string from step 1
   - `CLIENT_ORIGIN` → your future URL, e.g. `https://campus-lost-found.onrender.com`
     (you can leave it empty and add it later; same-origin requests already work because Render
     injects `RENDER_EXTERNAL_URL`, which the API adds to its CORS allow-list automatically)
3. Wait for the first build (~2 minutes). The service is live at
   `https://<service-name>.onrender.com`.
4. Open the URL, log in with the seeded accounts and run through the demo flow.

**Manual alternative** (no Blueprint): *New +* → *Web Service* → repository →
Build command `npm install`, Start command `npm start`, Health check path `/api/health`, then add the
environment variables from `.env.example` in the dashboard (`NODE_ENV=production`, `MONGO_URI`,
`JWT_SECRET`, `UNIVERSITY_EMAIL_DOMAIN`).

### Free-plan facts worth knowing

| Behaviour | What it means for the demo |
|---|---|
| The service sleeps after ~15 minutes of inactivity | The first request takes 30–60 s to wake up — open the site once before you present |
| The filesystem is ephemeral | Photos uploaded **on the live site** disappear on redeploy/restart. The 12 seeded items still show images because their SVGs are committed in `backend/uploads/seed/`. Demo uploads are fine within a session |
| No shell on the free plan | Not needed — `AUTO_SEED=true` loads the demo data on first boot |
| `JWT_SECRET` is generated by Render | Never commit a real secret; `render.yaml` uses `generateValue: true` |

For permanent image storage on a paid host, mount a persistent disk or swap `middleware/upload.js`
for a cloud bucket (S3 / Cloudinary).

### 19.4 Push to GitHub

```bash
git init
git add .
git commit -m "Campus Lost & Found - full-stack implementation"
git branch -M main
git remote add origin https://github.com/<username>/campus-lost-found.git
git push -u origin main
```

`.env`, `node_modules` and runtime uploads are already ignored by `.gitignore`.

### Static frontend on Netlify/Vercel (optional split deployment)

- Publish the `frontend/` folder.
- Set `window.__CLF_API_ORIGIN__` before the module scripts, or open the site with
  `?api=https://your-backend.onrender.com` (the frontend reads either).
- Add the frontend origin to `CLIENT_ORIGIN` on the backend.

## 20. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `[db] Could not connect to MongoDB` | MongoDB is not running / wrong URI | Start `mongod` or fix `MONGO_URI`; check Atlas IP allow-list |
| `EADDRINUSE :::5000` | Port already used | `PORT=5001 npm start` (and open that port) |
| `401 Not authorised` on every call | Missing/expired token | Log in again; the token lasts `JWT_EXPIRES_IN` |
| Empty home page / no items | Database not seeded | `npm run seed` |
| Images not showing | Backend not running on the expected port | Check the browser console; images are served from `/uploads` |
| `Cannot reach the server` toast | Frontend opened without the backend | Start `npm start` (frontend is served by Express) |
| Registration rejected | Email domain not allowed | Use `@saiuniversity.edu.in` or change `UNIVERSITY_EMAIL_DOMAIN` |
| Claim button missing | Item is lost, recovered, yours, or already claimed | Check the listing status and your claim history |

## 21. Screens and workflow summary

**Student journey:** register → report the lost item (see possible matches) → browse found items →
open a listing → submit a claim → track the claim in the dashboard → receive the item once approved.

**Finder journey:** log in → report the found item → dashboard → *Claims* on that listing →
review the explanation and identifying details → approve → item becomes **recovered**.

**Administrator journey:** log in with the admin account → admin dashboard (live counts + charts) →
moderate listings (change status, delete) → decide claims → monitor registered users.

Screenshots of every screen (desktop, tablet and mobile) are in [`docs/screenshots/`](docs/screenshots) —
useful for the project report. For a guided demonstration script and likely viva questions, see
[`docs/VIVA_NOTES.md`](docs/VIVA_NOTES.md).

---

### Academic integrity

This project was developed as an individual submission. Any AI assistance used while building or
debugging the code must be disclosed in the project report and in the viva, in line with the course
requirements. Make sure you can explain every file: start with `backend/server.js`,
`backend/models/*`, one controller, and `frontend/js/api.js`.
