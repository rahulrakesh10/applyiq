const http = require('http');

function getDebuggerUrl() {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const pages = JSON.parse(data);
          const page = pages.find(p => p.url && p.url.includes('localhost:5173'));
          if (page && page.webSocketDebuggerUrl) {
            resolve(page.webSocketDebuggerUrl);
          } else {
            reject(new Error('Vite dev page (localhost:5173) not found in open browser tabs'));
          }
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let msgId = 1;
function evaluate(ws, expression) {
  return new Promise((resolve, reject) => {
    const id = msgId++;
    const payload = JSON.stringify({
      id,
      method: 'Runtime.evaluate',
      params: {
        expression,
        returnByValue: true
      }
    });

    const handler = (event) => {
      const res = JSON.parse(event.data);
      if (res.id === id) {
        ws.removeEventListener('message', handler);
        if (res.error) {
          reject(res.error);
        } else if (res.result && res.result.exceptionDetails) {
          reject(new Error(res.result.exceptionDetails.exception.description));
        } else {
          resolve(res.result.result.value);
        }
      }
    };
    ws.addEventListener('message', handler);
    ws.send(payload);
  });
}

async function run() {
  console.log('Fetching browser debugger URL...');
  let wsUrl;
  try {
    wsUrl = await getDebuggerUrl();
  } catch (err) {
    console.error('Error finding tab: Make sure Chrome is open at http://localhost:5173/');
    process.exit(1);
  }
  console.log('Connecting to WebSocket:', wsUrl);

  const ws = new WebSocket(wsUrl);
  
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  console.log('Connected to browser page.');

  // Step 1: Check if we are on the auth page or logged in
  console.log('\nStep 1: Check auth state...');
  const isAuthPage = await evaluate(ws, `!!document.querySelector('input[type="email"]')`);
  console.log('Is auth page visible:', isAuthPage);

  if (isAuthPage) {
    console.log('Signing up a test user...');
    await evaluate(ws, `
      (function() {
        const toggleBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sign Up'));
        if (toggleBtn) toggleBtn.click();
      })()
    `);
    await delay(1000);

    const signupEmail = `browser_test_${Date.now()}@example.com`;
    console.log(`Filling credentials for: ${signupEmail}...`);
    await evaluate(ws, `
      (function() {
        const emailInput = document.querySelector('input[type="email"]');
        const passInput = document.querySelector('input[type="password"]');
        if (emailInput && passInput) {
          emailInput.value = '${signupEmail}';
          emailInput.dispatchEvent(new Event('input', { bubbles: true }));
          passInput.value = 'password123';
          passInput.dispatchEvent(new Event('input', { bubbles: true }));
          
          const submitBtn = document.querySelector('button[type="submit"]');
          if (submitBtn) submitBtn.click();
        }
      })()
    `);
    await delay(2000); // wait for redirect
  }

  // Step 2: Navigate to Quick Scan
  console.log('\nStep 2: Navigating to Quick Scan...');
  const clickedScan = await evaluate(ws, `
    (function() {
      const scanBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Quick Scan'));
      if (scanBtn) {
        scanBtn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Clicked scan tab:', clickedScan);
  await delay(1000);

  // Step 3: Populate Bombardier Job Description
  console.log('\nStep 3: Loading Bombardier Example Job Description...');
  const loadedExample = await evaluate(ws, `
    (function() {
      const loadBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Load Bombardier Example'));
      if (loadBtn) {
        loadBtn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Loaded example job description:', loadedExample);
  await delay(500);

  // Step 4: Toggle to Paste plain text
  console.log('\nStep 4: Toggling to Paste Plain Text...');
  await evaluate(ws, `
    (function() {
      const pasteTabBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Paste Plain Text'));
      if (pasteTabBtn) {
        pasteTabBtn.click();
      }
    })()
  `);
  await delay(500);

  // Step 4b: Fill Resume Details
  console.log('Step 4b: Entering Resume details...');
  const filledResume = await evaluate(ws, `
    (function() {
      const setReactValue = (el, val) => {
        const proto = el instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };

      const titleInput = document.getElementById('scan-raw-title');
      const resumeTextarea = document.getElementById('scan-raw-content');
      
      if (titleInput && resumeTextarea) {
        setReactValue(titleInput, 'My DS Resume');
        setReactValue(resumeTextarea, \`Jane Doe\\nEmail: janedoe@gmail.com\\nPhone: 123-456-7890\\n\\nExperience:\\nData Analyst at Tech Corp (2024 - Present)\\n- Prepared training datasets for model development and evaluation.\\n- Built data pipelines using Python.\\n- Collaborated with software developers on AI solutions.\\n\\nSkills:\\nPython scripting, Machine learning, Version control, Git, CI/CD, SQL, Pandas, NumPy\`);
        return true;
      }
      return false;
    })()
  `);
  console.log('Filled resume:', filledResume);
  await delay(500);

  // Step 5: Click Scan & Compare
  console.log('\nStep 5: Executing ATS scan...');
  await evaluate(ws, `
    (function() {
      const scanSubmitBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Scan & Compare'));
      if (scanSubmitBtn) {
        scanSubmitBtn.click();
      }
    })()
  `);
  
  console.log('Waiting 6 seconds for scan results...');
  await delay(6000);

  const reportText = await evaluate(ws, `
    (function() {
      const wrapper = document.querySelector('h2')?.parentElement;
      return wrapper ? wrapper.innerText : 'Report elements not found';
    })()
  `);
  console.log('Scan Report Output:\n', reportText);

  // Step 6: Save as Application
  console.log('\nStep 6: Saving scan to Kanban tracker...');
  const openedSaveModal = await evaluate(ws, `
    (function() {
      const saveBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Save as Application'));
      if (saveBtn) {
        saveBtn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Opened save modal:', openedSaveModal);
  await delay(1000);

  // Step 7: Confirm in Modal and Submit
  console.log('Confirming details and clicking Save & Track...');
  const savedApp = await evaluate(ws, `
    (function() {
      const setReactValue = (el, val) => {
        const proto = el instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };

      const companyInput = document.getElementById('modal-company');
      const titleInput = document.getElementById('modal-title');
      const statusSelect = document.getElementById('modal-status');
      
      if (companyInput && titleInput) {
        setReactValue(companyInput, 'Bombardier');
        setReactValue(titleInput, 'Intern, Data Science (Fall 2026)');
      }
      
      if (statusSelect) {
        statusSelect.value = 'WISHLIST';
        statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      
      // Make sure we only find the submit button inside the dialog that is currently open
      const dialog = document.getElementById('saveAppDialog');
      const trackSubmitBtn = dialog ? Array.from(dialog.querySelectorAll('button')).find(b => b.textContent.includes('Save & Track')) : null;
      if (trackSubmitBtn) {
        trackSubmitBtn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Clicked save button:', savedApp);
  await delay(4000);

  // Step 8: Verify card presence in Kanban Board
  console.log('\nStep 8: Verifying Kanban board presence...');
  const kanbanCards = await evaluate(ws, `
    (function() {
      const cards = Array.from(document.querySelectorAll('h4')).map(h => {
        const comp = h.parentElement.nextElementSibling?.innerText || '';
        const footer = h.parentElement.nextElementSibling?.nextElementSibling?.innerText || '';
        return h.innerText + ' @ ' + comp + ' (' + footer + ')';
      });
      return cards;
    })()
  `);
  console.log('Current Kanban Cards:', kanbanCards);

  ws.close();
  console.log('\n--- BROWSER TEST RUN COMPLETED ---');
}

run().catch(console.error);
