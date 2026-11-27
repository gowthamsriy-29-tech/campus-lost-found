# Viva and demonstration notes

A one-page companion to the code. Use it to rehearse the demo and to answer the questions an
examiner is most likely to ask about a full-stack JavaScript project.

---

## 1. Sixty-second project pitch

> "Campus Lost & Found is a full-stack web application for Sai University. Students register with
> their university email, report items they lost or found — with a photo, category, location and
> date — and search the whole campus inventory. When a student recognises a found item, they submit
> a claim with details only the owner would know. The student who found the item reviews the claim
> and approves or rejects it; approval marks the item as recovered. Everything is stored in MongoDB
> through Mongoose, the API is Express with JWT authentication and role-based authorisation, and the
> frontend is plain HTML, CSS and ES6 modules talking to the API with fetch. My additional feature is
> rule-based smart matching that alerts a student when a similar item has already been reported."

---

## 2. Where everything lives (be ready to open these files)

| Question | File |
|---|---|
| "Where does the server start?" | `backend/server.js` — middleware, routes, static frontend, error handlers |
| "How do you connect to MongoDB?" | `backend/config/db.js` — `mongoose.connect(MONGO_URI)` |
| "Show me the schema" | `backend/models/User.js`, `Item.js`, `Claim.js` |
| "How are passwords protected?" | `User.js` `pre('save')` hook with bcrypt + `matchPassword()` |
| "Where is the token created?" | `backend/utils/generateToken.js` (`jwt.sign`) |
| "How do you protect a route?" | `backend/middleware/auth.js` — `protect`, `adminOnly`, `optionalAuth` |
| "Where is authorisation decided?" | `itemController.js` (`isOwner`) and `claimController.js` (`updateClaimStatus`) |
| "How does search work?" | `itemController.js` → `buildFilter()` builds a Mongo query with `$or` + `$regex` |
| "Where is the matching feature?" | `backend/utils/matching.js` (scoring) called from `createItem` |
| "How does the frontend call the API?" | `frontend/js/api.js` — one `request()` wrapper for every call |
| "How is the session kept?" | `frontend/js/auth.js` — token + profile in `localStorage` |
| "Where is the design system?" | `frontend/css/style.css` — CSS custom properties at the top |

---

## 3. Ten-minute demo script

1. **Home (`/`)** — point at the four statistics: "these are `countDocuments()` results, not
   hardcoded numbers". Search "wallet" in the hero → browse page opens filtered.
2. **Browse** — change *Type* to *Found only*, then *Sort by* name, then **Clear**. Mention that
   every filter is a database query and the state is in the URL (shareable link).
3. **Register** — try `test@gmail.com` first: rejected because of the university domain rule
   (`UNIVERSITY_EMAIL_DOMAIN` in `.env`). Then register with a real `@saiuniversity.edu.in` address.
4. **Report lost** — log in as `aarav.sharma@saiuniversity.edu.in / Student@123`, report
   *"Black Samsung Galaxy A54 phone"* at *Main Canteen* with a photo. The success panel shows
   **"Possible match found!"** with the seeded found phone and a match score.
5. **Item details** — open the matched found item: full description, reporter card without contact
   details, **Submit claim** button. Submit a claim (explanation + identifying details).
6. **Dashboard** — counters update; *My claims* shows the claim as **Pending**.
7. **Claim review** — log in as the finder (`diya.menon@saiuniversity.edu.in`), open *My reports* →
   **Claims** on that found item → *Approve*. The toast says the item is now recovered.
8. **Back to the claimant's dashboard** — the claim shows **Approved**, and the item is
   **Recovered** on the browse page.
9. **Admin panel** — log in as `admin@saiuniversity.edu.in / Admin@12345`: statistics, charts,
   listings with inline status change, claims with approve/reject, users with report counts.
10. **Authorisation proof** — while logged in as a student, open `/admin.html`: you are redirected.
    In Postman, run `GET /api/admin/dashboard` with a student token → **403**.
11. **Mobile view** — narrow the browser to ~390 px (or use device mode): hamburger menu, single
    column cards, full-width buttons.

---

## 4. Likely questions with short answers

**Why MongoDB and not MySQL?**
The data is document-shaped: an item has variable extra fields (additional details, image path), and
claims reference items and users. MongoDB's `ObjectId` references plus flexible documents made the
model simpler, and Mongoose gives schema validation and indexes on top.

**How is the password stored?**
Only a bcrypt hash (10 salt rounds). The `password` field is `select: false`, so it is never returned
by a query unless explicitly requested — and login requests it explicitly to compare hashes.

**What exactly is inside the JWT?**
`{ id, role }` plus `iat`/`exp`. It is signed (HS256) with `JWT_SECRET`. The role in the token is
only a hint: `protect` reloads the user from MongoDB, so a stale or tampered token cannot grant
admin rights.

**How do you stop a student from editing someone else's report?**
`updateItem` loads the item and compares `item.reportedBy` with `req.user._id`; otherwise 403. The
same check exists for delete, and for claim review the reporter-or-admin rule is enforced in
`updateClaimStatus`.

**Can a user approve their own claim?**
No. The claim is approved by the **reporter of the found item** (or an admin), and the claimant is
a different user by construction — `createClaim` rejects claims on your own item.

**What happens when a claim is approved?**
The claim becomes `approved`, the item's status becomes `recovered`, and every other pending claim
on that item is automatically rejected so the workflow always ends in one consistent state.

**How does search work without a text index?**
`buildFilter()` escapes regex metacharacters and builds `$or` over `itemName`, `description`,
`additionalDetails`, `location` and `category` with a case-insensitive regex. It is simple and
predictable for a campus-sized dataset; a production version would use a MongoDB text index.

**Explain the matching algorithm.**
Category equality (40) + name word overlap (30) + location overlap (15) + description overlap (15),
using Jaccard similarity on tokenised words with stop-words removed. Candidates with 35+ points are
returned with reasons. Deterministic, explainable, no external service.

**How is the frontend structured?**
Plain multi-page HTML. Shared behaviour lives in ES modules: `api.js` (fetch + errors), `auth.js`
(session + guards), `ui.js` (navbar, footer, toasts, modals, cards), and one `pages/*.js` module per
page. No build step, no framework.

**How do you keep the token safe?**
It lives in `localStorage` and is attached by `api.js` as `Authorization: Bearer …`; the secret used
to sign it never leaves the server. For a stricter production setup you would use an
`httpOnly` cookie, which is worth mentioning as a known trade-off.

**How are uploads validated?**
Multer checks the mime type **and** the file extension against an allow-list, limits the size to
`MAX_UPLOAD_MB` (5 MB) and generates the filename server-side. Invalid files are rejected with a
readable 400 message.

**What error handling exists?**
`asyncHandler` forwards rejected promises to one `errorHandler`, which translates Mongoose
`ValidationError`/`CastError`, duplicate-key errors, Multer errors and malformed JSON into consistent
JSON with the right status code. Stack traces only appear in development.

**How did you test it?**
Three layers: the Postman collection (36 requests / 81 assertions), `npm run test:api`
(41 assertions), and manual browser testing on desktop, tablet and mobile widths.

**How would you extend it?**
Email notifications when a match is found, image storage on S3/Cloudinary, an audit log of admin
actions, soft deletes, and a text index for faster search.

---

## 5. Small modifications an examiner may ask for

| Ask | Where to change |
|---|---|
| "Add a new category" | `backend/config/constants.js` → `CATEGORIES`, and `frontend/js/config.js` → `CATEGORIES` |
| "Allow another email domain" | `.env` → `UNIVERSITY_EMAIL_DOMAIN=a,b` |
| "Change the maximum image size" | `.env` → `MAX_UPLOAD_MB=2` |
| "Sort by item date instead of creation date" | `itemController.js` → `buildSort()` already has `case 'date'`; make it the default |
| "Show only lost items by default" | `buildFilter()` → add `filter.type = 'lost'` |
| "Change the match threshold" | `backend/utils/matching.js` → `MATCH_THRESHOLD` |
| "Make the token last one day" | `.env` → `JWT_EXPIRES_IN=1d` |
| "Hide the delete button from students" | `dashboard.js` → remove the `data-delete` button; the API still protects the action |

---

## 6. Known limitations (say these before the examiner finds them)

- Tokens are stored in `localStorage` (XSS-exposed in theory); `httpOnly` cookies would be stricter.
- Uploaded images are stored on local disk — fine for a campus server, not for ephemeral hosts.
- Search uses regular expressions rather than a MongoDB text index; fast enough for this dataset.
- The matching feature is rule-based by design (as required), not machine learning.
- No email notifications yet; matches are shown in the UI.
