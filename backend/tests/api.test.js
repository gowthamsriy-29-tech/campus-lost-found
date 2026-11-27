/**
 * API test suite for the Campus Lost & Found portal.
 *
 *   Terminal 1:  npm start          (server running on http://localhost:5000)
 *   Terminal 2:  npm run test:api
 *
 * It exercises the real HTTP API against the real database and prints a
 * PASS / FAIL line per case. Exit code 0 = every test passed.
 *
 * A fresh student account and a few reports are created during the run, so
 * re-run `npm run seed` afterwards if you want a clean demo database.
 */
const BASE = process.env.API_URL || 'http://localhost:5000';

let passed = 0;
let failed = 0;
const failures = [];

const results = [];

const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    results.push(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(`${name} ${detail}`);
    results.push(`  FAIL  ${name} ${detail}`);
  }
};

const api = async (path, { method = 'GET', token, body, form } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !form) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: form || (body ? JSON.stringify(body) : undefined),
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return { status: response.status, json };
};

const unique = Date.now();

const main = async () => {
  console.log(`\nCampus Lost & Found - API test suite\nTarget: ${BASE}\n`);

  /* ---------------------------- 1. health ---------------------------- */
  const health = await api('/api/health');
  check('01 Health endpoint returns 200', health.status === 200 && health.json?.success === true, `status=${health.status}`);

  /* ------------------------ 2. registration -------------------------- */
  const newStudent = {
    name: 'Test Student',
    email: `test.student.${unique}@saiuniversity.edu.in`,
    studentId: `T${String(unique).slice(-6)}`,
    password: 'TestPass@123',
    confirmPassword: 'TestPass@123',
  };
  const register = await api('/api/auth/register', { method: 'POST', body: newStudent });
  check(
    '02 Registration succeeds for a university email (201)',
    register.status === 201 && Boolean(register.json?.token) && register.json?.data?.email === newStudent.email,
    `status=${register.status}`
  );

  /* ------------------ 3. duplicate + invalid input ------------------- */
  const duplicate = await api('/api/auth/register', { method: 'POST', body: newStudent });
  check('03 Duplicate registration is rejected (409)', duplicate.status === 409, `status=${duplicate.status}`);

  const badDomain = await api('/api/auth/register', {
    method: 'POST',
    body: { ...newStudent, email: `someone${unique}@gmail.com`, studentId: `X${String(unique).slice(-6)}` },
  });
  check('04 Non-university email is rejected (400)', badDomain.status === 400, `status=${badDomain.status}`);

  const weakPassword = await api('/api/auth/register', {
    method: 'POST',
    body: { ...newStudent, email: `weak${unique}@saiuniversity.edu.in`, studentId: `W${String(unique).slice(-6)}`, password: '123', confirmPassword: '123' },
  });
  check('05 Short password is rejected (400)', weakPassword.status === 400, `status=${weakPassword.status}`);

  /* ----------------------------- 4. login ---------------------------- */
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: newStudent.email, password: newStudent.password },
  });
  check('06 Login succeeds with valid credentials (200)', login.status === 200 && Boolean(login.json?.token), `status=${login.status}`);
  const token = login.json?.token;

  const wrongLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: newStudent.email, password: 'WrongPassword1' },
  });
  check('07 Login fails with a wrong password (401)', wrongLogin.status === 401, `status=${wrongLogin.status}`);

  /* ------------------------- 5. protected route ---------------------- */
  const me = await api('/api/auth/me', { token });
  check('08 GET /api/auth/me returns the logged in user (200)', me.status === 200 && me.json?.data?.email === newStudent.email, `status=${me.status}`);

  const meUnauthorised = await api('/api/auth/me');
  check('09 GET /api/auth/me without a token is rejected (401)', meUnauthorised.status === 401, `status=${meUnauthorised.status}`);

  /* --------------------------- 6. item reads ------------------------- */
  const items = await api('/api/items?limit=50');
  check(
    '10 GET /api/items returns the seeded listings',
    items.status === 200 && items.json?.total >= 10,
    `total=${items.json?.total}`
  );

  const search = await api('/api/items?search=wallet');
  check(
    '11 Keyword search filters in the database',
    search.status === 200 && search.json.data.every((item) => /wallet/i.test(`${item.itemName} ${item.description}`)),
    `count=${search.json?.count}`
  );

  const filtered = await api('/api/items?type=found&category=Electronics');
  check(
    '12 Filter by type + category works',
    filtered.status === 200 && filtered.json.data.every((item) => item.type === 'found' && item.category === 'Electronics'),
    `count=${filtered.json?.count}`
  );

  const sampleId = items.json.data[0]._id;
  const oneItem = await api(`/api/items/${sampleId}`);
  check('13 GET /api/items/:id returns one item (200)', oneItem.status === 200 && oneItem.json?.data?._id === sampleId, `status=${oneItem.status}`);

  const badId = await api('/api/items/not-a-real-id');
  check('14 Invalid item id is rejected (400)', badId.status === 400, `status=${badId.status}`);

  const missingItem = await api('/api/items/64b7f9c2f1a2b3c4d5e6f7a8');
  check('15 Unknown item id returns 404', missingItem.status === 404, `status=${missingItem.status}`);

  /* ------------------------- 7. create report ------------------------ */
  const unauthorisedCreate = await api('/api/items', { method: 'POST', body: { itemName: 'Hack' } });
  check('16 Creating a report without a token is rejected (401)', unauthorisedCreate.status === 401, `status=${unauthorisedCreate.status}`);

  const invalidCreate = await api('/api/items', {
    method: 'POST',
    token,
    body: { itemName: 'ab', category: 'Nonsense', description: 'short', location: '', date: 'not-a-date', type: 'lost' },
  });
  check('17 Invalid report payload is rejected (400)', invalidCreate.status === 400, `status=${invalidCreate.status}`);

  const lostReport = await api('/api/items', {
    method: 'POST',
    token,
    body: {
      itemName: 'Black Samsung Galaxy A54 phone',
      category: 'Mobile Phones',
      description: 'Lost my black samsung phone with a transparent cover near the canteen table during lunch.',
      location: 'Main Canteen',
      date: '2026-11-26',
      type: 'lost',
      additionalDetails: 'Screen protector is cracked at the bottom right corner.',
    },
  });
  check('18 Lost report is created (201)', lostReport.status === 201 && Boolean(lostReport.json?.data?._id), `status=${lostReport.status}`);

  const matches = lostReport.json?.matches || [];
  check(
    '19 Smart matching suggests the similar found phone',
    matches.some((match) => /samsung/i.test(match.item.itemName)),
    `matches=${matches.length}`
  );

  const createdItemId = lostReport.json?.data?._id;

  const matchesEndpoint = await api(`/api/items/${createdItemId}/matches`);
  check('20 GET /api/items/:id/matches returns candidates (200)', matchesEndpoint.status === 200 && Array.isArray(matchesEndpoint.json?.data), `status=${matchesEndpoint.status}`);

  /* --------------------------- 8. image upload ----------------------- */
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  );
  const form = new FormData();
  form.append('itemName', 'Uploaded Test Water Bottle');
  form.append('category', 'Other');
  form.append('description', 'A test report created with an image upload to verify Multer works.');
  form.append('location', 'Central Library');
  form.append('date', '2026-11-25');
  form.append('type', 'found');
  form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'test-bottle.png');

  const uploadResponse = await api('/api/items', { method: 'POST', token, form });
  check(
    '21 Image upload with multipart/form-data works',
    uploadResponse.status === 201 && String(uploadResponse.json?.data?.image || '').startsWith('/uploads/'),
    `status=${uploadResponse.status} image=${uploadResponse.json?.data?.image}`
  );

  /* --------------------------- 9. claim flow ------------------------- */
  // Use a found item reported by the seeded student "Diya Menon" so the reviewer
  // login below really is the person who created the listing.
  const foundItem =
    items.json.data.find((item) => item.type === 'found' && item.status === 'active' && item.reportedBy?.name === 'Diya Menon') ||
    items.json.data.find((item) => item.type === 'found' && item.status === 'active');

  const ownClaim = await api('/api/claims', {
    method: 'POST',
    token,
    body: { item: foundItem._id, explanation: 'This is my item and I want it back please, thank you very much.', identifyingDetails: 'Test details' },
  });
  // The new test user did not report this item, so this claim should succeed.
  check('22 Claim on a found item is accepted (201)', ownClaim.status === 201, `status=${ownClaim.status}`);

  const duplicateClaim = await api('/api/claims', {
    method: 'POST',
    token,
    body: { item: foundItem._id, explanation: 'Second attempt at claiming the same item to test duplicates.', identifyingDetails: 'Test details again' },
  });
  check('23 Duplicate claim is rejected (409)', duplicateClaim.status === 409, `status=${duplicateClaim.status}`);

  const myClaims = await api('/api/claims/my-claims', { token });
  check('24 GET /api/claims/my-claims lists my claims (200)', myClaims.status === 200 && myClaims.json?.count >= 1, `count=${myClaims.json?.count}`);

  const claimsForItem = await api(`/api/claims/item/${foundItem._id}`, { token });
  check('25 Non-reporter cannot review claims of an item (403)', claimsForItem.status === 403, `status=${claimsForItem.status}`);

  const claimId = ownClaim.json?.data?._id;
  const selfApprove = await api(`/api/claims/${claimId}/status`, { method: 'PATCH', token, body: { status: 'approved' } });
  check('26 Claimant cannot approve their own claim (403)', selfApprove.status === 403, `status=${selfApprove.status}`);

  // Log in as the student who reported that found item (from the seed data).
  const ownerLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'diya.menon@saiuniversity.edu.in', password: 'Student@123' },
  });
  const ownerToken = ownerLogin.json?.token;
  check('27 Seeded student can log in', ownerLogin.status === 200 && Boolean(ownerToken), `status=${ownerLogin.status}`);

  const reviewList = await api(`/api/claims/item/${foundItem._id}`, { token: ownerToken });
  check('28 Item reporter can see claims for their listing (200)', reviewList.status === 200, `status=${reviewList.status}`);

  const approve = await api(`/api/claims/${claimId}/status`, {
    method: 'PATCH',
    token: ownerToken,
    body: { status: 'approved', reviewNote: 'Verified in person by the API test suite.' },
  });
  check('29 Item reporter approves the claim (200)', approve.status === 200 && approve.json?.data?.status === 'approved', `status=${approve.status}`);

  const itemAfterApproval = await api(`/api/items/${foundItem._id}`);
  check('30 Approved claim marks the item as recovered', itemAfterApproval.json?.data?.status === 'recovered', `status=${itemAfterApproval.json?.data?.status}`);

  const rejectAfterDecision = await api(`/api/claims/${claimId}/status`, {
    method: 'PATCH',
    token: ownerToken,
    body: { status: 'rejected' },
  });
  check('31 A reviewed claim cannot be reviewed again (400)', rejectAfterDecision.status === 400, `status=${rejectAfterDecision.status}`);

  /* ----------------------- 10. edit / delete rules ------------------- */
  const otherUserEdit = await api(`/api/items/${createdItemId}`, {
    method: 'PUT',
    token: ownerToken,
    body: { itemName: 'Hijacked item name' },
  });
  check('32 Another student cannot edit my report (403)', otherUserEdit.status === 403, `status=${otherUserEdit.status}`);

  const ownerEdit = await api(`/api/items/${createdItemId}`, {
    method: 'PUT',
    token,
    body: { itemName: 'Black Samsung Galaxy A54 phone (edited)', status: 'claimed' },
  });
  check('33 Reporter can edit their own report (200)', ownerEdit.status === 200 && ownerEdit.json?.data?.status === 'claimed', `status=${ownerEdit.status}`);

  /* --------------------------- 11. admin area ------------------------ */
  const userDashboard = await api('/api/admin/dashboard', { token });
  check('34 Student cannot open the admin dashboard (403)', userDashboard.status === 403, `status=${userDashboard.status}`);

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@saiuniversity.edu.in', password: 'Admin@12345' },
  });
  const adminToken = adminLogin.json?.token;
  check('35 Administrator can log in', adminLogin.status === 200 && Boolean(adminToken), `status=${adminLogin.status}`);

  const dashboard = await api('/api/admin/dashboard', { token: adminToken });
  check(
    '36 Admin dashboard returns live statistics (200)',
    dashboard.status === 200 && dashboard.json?.data?.stats?.totalItems >= 10 && Array.isArray(dashboard.json?.data?.charts?.byCategory),
    `status=${dashboard.status}`
  );

  const adminUsers = await api('/api/admin/users', { token: adminToken });
  check('37 Admin can list registered users (200)', adminUsers.status === 200 && adminUsers.json?.total >= 4, `total=${adminUsers.json?.total}`);

  const adminItems = await api('/api/admin/items?status=all', { token: adminToken });
  check('38 Admin can list every item (200)', adminItems.status === 200 && adminItems.json?.total >= 10, `total=${adminItems.json?.total}`);

  const adminClaims = await api('/api/admin/claims', { token: adminToken });
  check('39 Admin can list every claim (200)', adminClaims.status === 200 && adminClaims.json?.total >= 2, `total=${adminClaims.json?.total}`);

  const adminDelete = await api(`/api/items/${createdItemId}`, { method: 'DELETE', token: adminToken });
  check('40 Admin can remove a listing (200)', adminDelete.status === 200, `status=${adminDelete.status}`);

  /* ----------------------------- 12. stats --------------------------- */
  const stats = await api('/api/stats');
  check(
    '41 Public statistics endpoint returns live counts (200)',
    stats.status === 200 && typeof stats.json?.data?.totalItems === 'number',
    `total=${stats.json?.data?.totalItems}`
  );

  /* --------------------------- summary ------------------------------ */
  console.log(results.join('\n'));
  console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
  if (failed) {
    console.log('\nFailed cases:');
    failures.forEach((failure) => console.log(`  - ${failure}`));
  }
  process.exit(failed ? 1 : 0);
};

main().catch((error) => {
  console.error('\nTest run crashed:', error.message);
  console.error('Is the server running?  npm start');
  process.exit(1);
});
