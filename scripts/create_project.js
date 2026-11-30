const WebSocket = require('ws');

const WS_BROWSER = 'ws://127.0.0.1:9222/devtools/browser/1064e9c7-fe4c-4b33-a0b8-915cd2a4d812';
const ORG_ID = 'qybzsbvuoofzwyzbzsnu';

let msgId = 1;
const pending = new Map();

function createCDP(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const cdp = {
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const id = msgId++;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      ws
    };
    ws.on('open', () => resolve(cdp));
    ws.on('error', (e) => reject(new Error('WS error: ' + e.message)));
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      }
    });
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  console.log('🔌 Connecting...');
  const browser = await createCDP(WS_BROWSER);
  const { targetInfos } = await browser.send('Target.getTargets');
  
  const supabaseTarget = targetInfos.find(t => t.url && t.url.includes('supabase.com'));
  if (!supabaseTarget) {
    console.error('❌ No Supabase tab found!');
    process.exit(1);
  }

  const { sessionId } = await browser.send('Target.attachToTarget', {
    targetId: supabaseTarget.targetId,
    flatten: true
  });

  function sendSession(method, params = {}) {
    return new Promise((res, rej) => {
      const id = msgId++;
      pending.set(id, { res, rej });
      browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  await sendSession('Page.enable');
  await sendSession('Runtime.enable');

  console.log('Navigating to New Project Page...');
  await sendSession('Page.navigate', { url: `https://supabase.com/dashboard/new/${ORG_ID}` });
  await sleep(10000); // Give it time to load the React app

  console.log('Filling form...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (function() {
        const nameInput = document.querySelector('input[name="name"]');
        const passInput = document.querySelector('input[name="db_pass"], input[type="password"]');
        
        if (nameInput) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(nameInput, 'Azani-ISP');
          nameInput.dispatchEvent(new Event('input', { bubbles: true }));
          nameInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
        if (passInput) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(passInput, 'Azani2026ISP!$');
          passInput.dispatchEvent(new Event('input', { bubbles: true }));
          passInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        // Click create button
        const buttons = Array.from(document.querySelectorAll('button'));
        const submitBtn = buttons.find(b => b.textContent.includes('Create new project') || b.textContent === 'Create');
        if (submitBtn) {
            submitBtn.click();
            return "Clicked create";
        }
        return "Create button not found";
      })()
    `
  });
  
  console.log('Waiting for project creation (takes ~60 seconds)...');
  
  let projectRef = null;
  for (let i = 0; i < 30; i++) {
    await sleep(4000);
    const result = await sendSession('Runtime.evaluate', {
      expression: `window.location.href`,
      returnByValue: true
    });
    const url = result.result?.value;
    console.log('Current URL:', url);
    const match = url?.match(/\/dashboard\/project\/([^\/]+)/);
    if (match && match[1] !== 'new') {
      projectRef = match[1];
      break;
    }
  }

  if (projectRef) {
      console.log('🎉 Project created! Ref:', projectRef);
      console.log('Please run the SQL schema next!');
  } else {
      console.log('❌ Failed to get project ref. URL did not change to project dashboard.');
  }

  browser.ws.close();
  process.exit(0);
})().catch(err => console.error(err));
