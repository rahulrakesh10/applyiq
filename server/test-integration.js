const PORT = process.env.PORT || 5005;
const BASE_URL = `http://localhost:${PORT}/api`;

const BOMBARDIER_JD_EXAMPLE = `Bombardier · 7 hours ago
Intern, Data Science (Fall 2026)
Dorval, Quebec, Canada
Internship | Hybrid | Intern
Start in 2026 Fall

Bombardier is a global leader in aviation, creating innovative and game-changing planes. They are seeking an Intern in Data Science to support model development and evaluation through data preparation and feature engineering, while collaborating with developers to deliver AI solutions.`;

const RESUME_TEXT = `Jane Doe
Email: janedoe@gmail.com
Phone: 123-456-7890

Experience:
Data Analyst at Tech Corp (2024 - Present)
- Prepared training datasets for model development and evaluation.
- Built data pipelines using Python.
- Collaborated with software developers on AI solutions.

Skills:
Python scripting, Machine learning, Version control, Git, CI/CD, SQL, Pandas, NumPy`;

async function runTest() {
  console.log('--- STARTING INTEGRATION TEST ---');
  const email = `test_${Date.now()}@example.com`;
  const password = 'Password123!';

  // 1. Register User
  console.log(`\n1. Registering user: ${email}...`);
  const regRes = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!regRes.ok) {
    throw new Error(`Registration failed: ${await regRes.text()}`);
  }
  const regData = await regRes.json();
  const token = regData.token;
  console.log('✔ Registration successful.');

  // 2. Perform Quick Scan with Raw Resume
  console.log('\n2. Testing POST /api/applications/quick-scan (pasted resume)...');
  const scanRes = await fetch(`${BASE_URL}/applications/quick-scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      resumeContent: RESUME_TEXT,
      jobDescription: BOMBARDIER_JD_EXAMPLE
    })
  });
  if (!scanRes.ok) {
    throw new Error(`Quick scan failed: ${await scanRes.text()}`);
  }
  const scanData = await scanRes.json();
  console.log('✔ Quick scan response:', JSON.stringify(scanData, null, 2));

  // 3. Save Resume
  console.log('\n3. Saving resume...');
  const resumeRes = await fetch(`${BASE_URL}/resumes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      title: 'Pasted Resume - Bombardier',
      content: RESUME_TEXT
    })
  });
  if (!resumeRes.ok) {
    throw new Error(`Saving resume failed: ${await resumeRes.text()}`);
  }
  const resumeData = await resumeRes.json();
  const resumeId = resumeData.id;
  console.log(`✔ Resume saved with ID: ${resumeId}`);

  // 4. Create Application
  console.log('\n4. Creating application...');
  const appRes = await fetch(`${BASE_URL}/applications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      companyName: 'Bombardier',
      jobTitle: 'Intern, Data Science (Fall 2026)',
      jobDescription: BOMBARDIER_JD_EXAMPLE,
      status: 'WISHLIST',
      resumeId: resumeId
    })
  });
  if (!appRes.ok) {
    throw new Error(`Creating application failed: ${await appRes.text()}`);
  }
  const appData = await appRes.json();
  const appId = appData.id;
  console.log(`✔ Application created with ID: ${appId}`);

  // 5. Score Application
  console.log('\n5. Scoring application...');
  const scoreRes = await fetch(`${BASE_URL}/applications/${appId}/ats-score`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ resumeId })
  });
  if (!scoreRes.ok) {
    throw new Error(`Scoring application failed: ${await scoreRes.text()}`);
  }
  const scoreData = await scoreRes.json();
  console.log('✔ Score computed:', JSON.stringify(scoreData, null, 2));

  // 6. Fetch Applications List to verify Kanban Board displays it
  console.log('\n6. Fetching applications list to verify Kanban card presence and score cache...');
  const listRes = await fetch(`${BASE_URL}/applications`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  if (!listRes.ok) {
    throw new Error(`Fetching applications list failed: ${await listRes.text()}`);
  }
  const listData = await listRes.json();
  console.log('✔ Applications List response contains:');
  listData.forEach(app => {
    console.log(`  - Company: ${app.companyName}, Role: ${app.jobTitle}, Status: ${app.status}, ATS Score: ${app.atsAnalyses?.[0]?.score ?? 'None'}`);
  });

  console.log('\n--- INTEGRATION TEST SUCCESSFUL ---');
}

runTest().catch(err => {
  console.error('\n✖ INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
