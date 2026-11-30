/**
 * CDP Automation Script — Supabase SQL Schema Runner
 * Connects to Chrome via DevTools Protocol, navigates to Supabase SQL Editor,
 * pastes the schema SQL, and runs it.
 */

const WebSocket = require('ws');

const WS_BROWSER = 'ws://127.0.0.1:9222/devtools/browser/1064e9c7-fe4c-4b33-a0b8-915cd2a4d812';
const SUPABASE_TARGET_ID = 'ADE181DA1E4D1EB40A96ACA70B5D1AED';
const ORG_ID = 'qybzsbvuoofzwyzbzsnu';

const fs = require('fs');
const path = require('path');
const SQL_SCHEMA = fs.readFileSync(path.join(__dirname, '../db/supabase_schema.sql'), 'utf8');

// ── CDP Helper ────────────────────────────────────────────────────────────────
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
    ws.onerror = (e) => reject(new Error('WS error: ' + e.message));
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

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
  console.log('🔌 Connecting to Chrome DevTools...');
  const browser = await createCDP(WS_BROWSER);

  // Step 1: Get all targets and find Supabase project page
  console.log('📋 Getting targets...');
  const { targetInfos } = await browser.send('Target.getTargets');
  
  const supabaseTarget = targetInfos.find(t => 
    t.type === 'page' && t.url && t.url.includes('supabase.com')
  );

  if (!supabaseTarget) {
    console.error('❌ No Supabase tab found! Please open supabase.com in Chrome.');
    process.exit(1);
  }

  console.log('✅ Found Supabase tab:', supabaseTarget.title);
  console.log('   URL:', supabaseTarget.url);

  // Step 2: Attach to the Supabase page tab
  const { sessionId } = await browser.send('Target.attachToTarget', {
    targetId: supabaseTarget.targetId,
    flatten: true
  });
  console.log('🔗 Attached to tab, session:', sessionId);

  function sendSession(method, params = {}) {
    return new Promise((res, rej) => {
      const id = msgId++;
      pending.set(id, { res, rej });
      browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  await sendSession('Page.enable');
  await sendSession('Runtime.enable');

  console.log('\\n🔍 Checking for existing Supabase projects...');
  
  const pageResult = await sendSession('Runtime.evaluate', {
    expression: `
      (function() {
        const links = Array.from(document.querySelectorAll('a[href]'));
        const projectLinks = links
          .filter(a => a.href.includes('/dashboard/project/') && !a.href.includes('/sql') && !a.href.includes('/settings'))
          .map(a => ({ href: a.href, text: a.textContent.trim() }));
        const currentUrl = window.location.href;
        return JSON.stringify({ projectLinks: projectLinks.slice(0, 10), currentUrl });
      })()
    `,
    returnByValue: true
  });

  const pageData = JSON.parse(pageResult.result.value);
  let projectRef = null;

  if (pageData.projectLinks.length > 0) {
    const match = pageData.projectLinks[0].href.match(/\/dashboard\/project\/([^\/]+)/);
    if (match) projectRef = match[1];
  }

  if (!projectRef) {
    const urlMatch = pageData.currentUrl.match(/\/dashboard\/project\/([^\/]+)/);
    if (urlMatch) projectRef = urlMatch[1];
  }

  if (!projectRef) {
    console.log('\n📝 No project found. Let\'s try to get it from settings...');
    projectRef = 'unknown';
  }

  console.log('\n🎯 Project reference:', projectRef);

  if (projectRef !== 'unknown') {
      const sqlEditorUrl = `https://supabase.com/dashboard/project/${projectRef}/sql/new`;
      console.log('\n📝 Navigating to SQL Editor:', sqlEditorUrl);
      
      await sendSession('Page.navigate', { url: sqlEditorUrl });
      await sleep(5000);

      console.log('\n📋 Injecting SQL schema into editor...');
      const cmResult = await sendSession('Runtime.evaluate', {
        expression: `
          (async function() {
            await new Promise(r => setTimeout(r, 1000));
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
      await sleep(1000);

      console.log('\n▶️  Looking for Run button...');
      await sendSession('Runtime.evaluate', {
        expression: `
          (function() {
            const buttons = Array.from(document.querySelectorAll('button'));
            const runBtn = buttons.find(b => b.textContent.includes('Run') || b.getAttribute('aria-label')?.includes('Run'));
            if (runBtn) runBtn.click();
          })()
        `
      });
      await sleep(3000);

      console.log('\n⚙️  Navigating to Database Settings...');
      const settingsUrl = `https://supabase.com/dashboard/project/${projectRef}/settings/database`;
      await sendSession('Page.navigate', { url: settingsUrl });
      await sleep(4000);
  }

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
  console.log('════════════════════════════════════════');

  browser.ws.close();
  process.exit(0);
})().catch(err => {
  console.error('❌ Fatal error:', err.message);
  process.exit(1);
});
