const http = require('http');
const fs = require('fs');
const path = require('path');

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
            reject(new Error('Vite dev page not found'));
          }
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

async function run() {
  const wsUrl = await getDebuggerUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve) => ws.onopen = resolve);

  // Evaluate page text
  const text = await new Promise((resolve) => {
    const id = 999;
    ws.send(JSON.stringify({
      id,
      method: 'Runtime.evaluate',
      params: { expression: 'document.body.innerText', returnByValue: true }
    }));
    ws.onmessage = (e) => {
      const res = JSON.parse(e.data);
      if (res.id === id) resolve(res.result.result.value);
    };
  });
  console.log('--- CURRENT PAGE TEXT ---');
  console.log(text);
  console.log('-------------------------');

  // Capture screenshot
  const screenshotData = await new Promise((resolve) => {
    const id = 1000;
    ws.send(JSON.stringify({
      id,
      method: 'Page.captureScreenshot',
      params: { format: 'png' }
    }));
    ws.onmessage = (e) => {
      const res = JSON.parse(e.data);
      if (res.id === 1000) resolve(res.result.data);
    };
  });

  const artifactPath = '/Users/rahulrakesh/.gemini/antigravity-ide/brain/32d1f675-5c81-4a38-9313-e449bc355951/current_screenshot.png';
  fs.writeFileSync(artifactPath, Buffer.from(screenshotData, 'base64'));
  console.log(`Screenshot saved to: ${artifactPath}`);

  ws.close();
}

run().catch(console.error);
