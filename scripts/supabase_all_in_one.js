const fs = require('fs');
const path = require('path');

const WS_BROWSER = 'ws://localhost:9222/devtools/browser/1064e9c7-fe4c-4b33-a0b8-915cd2a4d812';
const ORG_ID = 'qybzsbvuoofzwyzbzsnu';
const SQL_SCHEMA = fs.readFileSync(path.join(__dirname, '../db/supabase_schema.sql'), 'utf8');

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
    ws.onopen = () => resolve(cdp);
    ws.onerror = (e) => reject(new Error('WS error: ' + (e.message || 'unknown')));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      }
    };
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  console.log('🔌 Connecting to Chrome DevTools...');
  const browser = await createCDP(WS_BROWSER);
  
  console.log('📋 Getting targets...');
  const { targetInfos } = await browser.send('Target.getTargets');
  
  const supabaseTarget = targetInfos.find(t => t.type === 'page' && t.url && t.url.includes('supabase.com'));
  if (!supabaseTarget) {
    console.error('❌ No Supabase tab found!');
    process.exit(1);
  }

  console.log('✅ Found Supabase tab:', supabaseTarget.url);

  const { sessionId } = await browser.send('Target.attachToTarget', {
    targetId: supabaseTarget.targetId,
    flatten: true
  });
  console.log('🔗 Attached to tab');

  function sendSession(method, params = {}) {
    return new Promise((res, rej) => {
      const id = msgId++;
      pending.set(id, { res, rej });
      browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  await sendSession('Page.enable');
  await sendSession('Runtime.enable');

  console.log('\n🔍 Checking if we are on a project dashboard...');
  
  const pageResult = await sendSession('Runtime.evaluate', {
    expression: `window.location.href`,
    returnByValue: true
  });
  const currentUrl = pageResult.result.value;
  let projectRef = null;
  const match = currentUrl.match(/\/dashboard\/project\/([^\/]+)/);
  
  if (match && match[1] !== 'new') {
      projectRef = match[1];
      console.log('🎯 Already in project:', projectRef);
  } else {
      console.log('\n📝 No project found. Let\'s create one...');
      await sendSession('Page.navigate', { url: `https://supabase.com/dashboard/new/${ORG_ID}` });
      await sleep(10000); // Wait for React app to load
      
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
            setTimeout(() => {
                const buttons = Array.from(document.querySelectorAll('button'));
                const submitBtn = buttons.find(b => b.textContent.includes('Create new project') || b.textContent === 'Create');
                if (submitBtn) submitBtn.click();
            }, 1000);
          })()
        `
      });

      console.log('⏳ Waiting up to 2 minutes for project provisioning...');
      for (let i = 0; i < 40; i++) {
        await sleep(5000);
        const res = await sendSession('Runtime.evaluate', { expression: `window.location.href`, returnByValue: true });
        const url = res.result?.value;
        const m = url?.match(/\/dashboard\/project\/([^\/]+)/);
        if (m && m[1] !== 'new') {
          projectRef = m[1];
          break;
        }
      }
  }

  if (!projectRef) {
      console.error('❌ Could not get project reference!');
      process.exit(1);
  }

  console.log('\n🎯 Project reference:', projectRef);

  const sqlEditorUrl = `https://supabase.com/dashboard/project/${projectRef}/sql/new`;
  console.log('\n📝 Navigating to SQL Editor:', sqlEditorUrl);
  await sendSession('Page.navigate', { url: sqlEditorUrl });
  await sleep(10000);

  console.log('\n📋 Injecting SQL schema into editor...');
  const cmResult = await sendSession('Runtime.evaluate', {
    expression: `
      (async function() {
        const sql = ` + JSON.stringify(SQL_SCHEMA) + `;
        const contentEl = document.querySelector('.cm-content');
        if (contentEl) {
          contentEl.focus();
          document.execCommand('selectAll');
          document.execCommand('insertText', false, sql);
          return 'SUCCESS via execCommand';
        }
        return 'FAILED - could not find editor.';
      })()
    `,
    returnByValue: true,
    awaitPromise: true
  });
  console.log('CM injection:', cmResult.result?.value);
  await sleep(2000);

  console.log('\n▶️  Clicking Run...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (function() {
        const buttons = Array.from(document.querySelectorAll('button'));
        const runBtn = buttons.find(b => b.textContent.includes('Run') || b.getAttribute('aria-label')?.includes('Run'));
        if (runBtn) runBtn.click();
      })()
    `
  });
  await sleep(5000);

  console.log('\n⚙️  Navigating to Database Settings...');
  const settingsUrl = `https://supabase.com/dashboard/project/${projectRef}/settings/database`;
  await sendSession('Page.navigate', { url: settingsUrl });
  await sleep(8000);

  const settingsResult = await sendSession('Runtime.evaluate', {
    expression: `
      (function() {
        const text = document.body.innerText;
        const hostMatch = text.match(/db\\.([a-z0-9]+)\\.supabase\\.co/);
        return JSON.stringify({ host: hostMatch ? hostMatch[0] : null });
      })()
    `,
    returnByValue: true
  });

  const settings = JSON.parse(settingsResult.result?.value || '{}');
  console.log('\n════════════════════════════════════════');
  console.log('🎉 SUPABASE CONNECTION DETAILS');
  console.log('════════════════════════════════════════');
  console.log('Host:', settings.host || `db.${projectRef}.supabase.co`);
  console.log('Password: Azani2026ISP!$');
  console.log('════════════════════════════════════════');

  browser.ws.close();
  process.exit(0);
})().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
