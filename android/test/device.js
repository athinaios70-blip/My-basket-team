/* Drives the real package on an emulator: page, storage, back button, saving, sharing, restore. */
const {execSync} = require('child_process'), http = require('http'), fs = require('fs');
const out = process.argv[2], PKG = 'com.mybasketcourt.app';
fs.mkdirSync(out, {recursive: true});
const adb = c => execSync(`adb ${c}`, {encoding: 'utf8', timeout: 60000, maxBuffer: 5e7});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const t0 = Date.now();
const check = (name, ok, got) => {
  if (!ok) failed++;
  console.log(Math.round((Date.now() - t0) / 1000) + 's');
  console.log(`::${ok ? 'notice' : 'error'} title=${ok ? 'PASS' : 'FAIL'}::${name}${got === undefined ? '' : ' -> ' + String(got).slice(0, 200)}`);
};
const shot = n => { try { execSync(`adb exec-out screencap -p > ${out}/${n}.png`, {timeout: 30000}); } catch (e) { console.log('no screenshot', n); } };

async function js(expression) {
  for (let i = 0; i < 10; i++) {
    try {
      adb(`forward tcp:9333 localabstract:webview_devtools_remote_${adb(`shell pidof ${PKG}`).trim()}`);
      const list = await new Promise((ok, no) => http.get('http://127.0.0.1:9333/json', r => {
        let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch (e) { no(e); } });
      }).on('error', no));
      const ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
      const res = await new Promise((ok, no) => {
        ws.onerror = no; setTimeout(() => no(new Error('slow')), 10000);
        ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression, awaitPromise: true, returnByValue: true, userGesture: true}}));
        ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) ok(m.result); };
      });
      ws.close();
      if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 300));
      return res.result.value;
    } catch (e) { if (i === 9) throw e; await sleep(1500); }
  }
}
const start = async () => { adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(5000); };
const click = async s => { const r = await js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e)return false;e.click();return true})()`); await sleep(900); return r; };
const top = () => (adb('shell dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*/) || [''])[0];
/** Taps a native control by its visible text. */
async function tap(re, tries = 6) {
  for (let i = 0; i < tries; i++) {
    let x = '';
    try { execSync('adb shell uiautomator dump /sdcard/u.xml', {timeout: 20000, stdio: 'pipe'}); x = adb('shell cat /sdcard/u.xml'); } catch (e) {}
    for (const n of x.match(/<node [^>]*>/g) || []) {
      const t = (n.match(/ text="([^"]*)"/) || [])[1], d = (n.match(/content-desc="([^"]*)"/) || [])[1];
      if (re.test(t) || (re.test(d) && !/preview/i.test(d))) {
        const b = n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number);
        adb(`shell input tap ${(b[0] + b[2]) >> 1} ${(b[1] + b[3]) >> 1}`);
        await sleep(2000); return true;
      }
    }
    await sleep(1500);
  }
  return false;
}
const note = id => js(`(document.getElementById('${id}')||{}).textContent||''`);

(async () => {
  adb('install -r android/app/build/outputs/apk/release/app-release.apk');
  await start(); await sleep(5000);
  console.log('webview', await js('navigator.userAgent'));
  const s = JSON.parse(await js(`JSON.stringify({ready:document.readyState,text:document.body.innerText.length,tiles:document.querySelectorAll('.tiles [data-act]').length,fonts:[...document.fonts].filter(f=>f.status==='loaded').length,share:!!navigator.canShare,colours:CSS.supports('color','light-dark(red,blue)'),h:innerHeight,safe:getComputedStyle(document.documentElement).getPropertyValue('--sat')})`));
  check('page loads from the package without internet permission', s.ready === 'complete' && s.text > 50 && (!s.colours || s.tiles > 3), JSON.stringify(s));
  if (!s.colours) {
    check('old WebView shows the update message', await js(`!!document.getElementById('oldwebview')&&document.body.innerText.length>50`));
    shot('1-old-webview'); process.exit(failed ? 1 : 0);
  }
  check('fonts load', s.fonts > 0, s.fonts);
  shot('1-home');

  await js(`(()=>{const now=Date.now(),items={cfg:{id:'cfg',k:'cfg',lang:'el',clock:true,fouls:true,stats:true}};
    const T=['Αετοί','Λύκοι'].map((name,i)=>items['t'+i]={id:'t'+i,k:'team',name,mine:!i,color:i?'#2563c9':'#d9531a',created:now,players:[4,5,6,7,8].map(n=>({id:'p'+i+n,num:''+n,name:'Παίκτης '+n}))});
    const snap=t=>({teamId:t.id,name:t.name,mine:t.mine,color:t.color,players:t.players});
    items.m1={id:'m1',k:'match',tourId:null,date:new Date().toISOString().slice(0,10),home:snap(T[0]),away:snap(T[1]),pts:{p04:12,p15:9},f:{},st:{},pp:{1:{home:12,away:9}},tf:{},per:1,clk:{left:0,at:null},log:[],done:true,created:now};
    localStorage.setItem('bball.v1',JSON.stringify({items}));location.reload()})()`);
  await sleep(7000);
  adb(`shell am force-stop ${PKG}`); await start();
  check('data survives closing the app', await js(`JSON.parse(localStorage.getItem('bball.v1')).items.t0.name==='Αετοί'`));

  await click('.tiles [data-tab="settings"],[data-tab="settings"]');
  const inSettings = await js(`!!document.getElementById('bknote')`);
  shot('2-settings');
  adb('shell input keyevent 4'); await sleep(2000);
  check('back button goes to the previous screen', inSettings && await js(`!document.getElementById('bknote')`) && top().includes(PKG), top());

  await click('[data-tab="settings"]');
  check('privacy policy and no voice option in settings', await js(`document.body.innerText.includes('Πολιτική απορρήτου')&&!document.querySelector('[data-cfg="voice"]')`));
  await click('[data-act="backup"]');
  shot('3-backup-choice');
  check('backup asks save or share', await tap(/^Αποθήκευση στο κινητό$/));
  await sleep(2000); shot('4-save-dialog');
  const saved = await tap(/^(save|αποθήκευση)$/i); await sleep(2500);
  check('backup file is saved', saved && /Έτοιμο/.test(await note('bknote')), await note('bknote'));
  let size = ''; try { size = adb('shell "ls -l /sdcard/Download/*.txt /sdcard/Documents/*.txt 2>/dev/null; true"').trim(); } catch (e) {}
  check('backup file has content', /my-basket-court/.test(size), size);

  await js(`document.getElementById('bknote').textContent='';document.querySelector('[data-act="restore"]').scrollIntoView({block:'center'})`);
  await click('[data-act="restore"]'); await sleep(2500); shot('5-restore');
  const picked = await tap(/my-basket-court.*txt/); await sleep(3000);
  const dlg = await js(`(document.querySelector('dialog[open]')||{}).innerText||''`);
  check('restore reads the saved file', picked && (dlg || await note('bknote')), dlg || await note('bknote'));
  shot('6-restored'); await js(`document.querySelectorAll('dialog[open]').forEach(d=>d.close())`);

  await js(`(()=>{const v=JSON.parse(localStorage.getItem('bball.v1.view')||'{}');localStorage.setItem('bball.v1.view',JSON.stringify({tab:'matches',screen:'summary',id:'m1'}));location.reload()})()`);
  await sleep(7000);
  if (!await js(`!!document.querySelector('[data-act="shareImg"]')`)) {
    await click('nav [data-tab="stats"]'); await js(`document.querySelector('[data-id="m1"]')?.click()`); await sleep(1500);
    await js(`document.querySelector('[data-act="summary"]')?.click()`); await sleep(2500);
  }
  shot('7-summary');
  await sleep(2000);
  const opened = await click('[data-act="shareImg"]'); await sleep(1500); shot('7b-image-choice');
  const imgTap = await tap(/^Αποθήκευση εικόνας$/); await sleep(3000); shot('7c-image-saved');
  console.log('image', opened, imgTap, adb('shell "ls -lR /sdcard/Pictures; true"'));
  check('result image goes to Photos', /Φωτογραφίες/.test(await note('shnote')) && /png/.test(adb('shell "ls -R /sdcard/Pictures; true"')), await note('shnote'));
  await click('[data-act="sheetPdf"]'); await sleep(2500);
  const shareTap = await tap(/^Κοινοποίηση/); await sleep(3000); shot('8-share-sheet');
  check('PDF opens the share menu', shareTap && /hooser|resolver/i.test(top()), top());
  adb('shell input keyevent 4'); await sleep(2500);
  console.log('after share', top());

  adb('shell settings put system accelerometer_rotation 0'); adb('shell settings put system user_rotation 1'); await sleep(4000);
  const land = await js(`[innerWidth,innerHeight,document.body.innerText.length].join(' ')`);
  const [lw, lh, lt] = land.split(' ').map(Number);
  check('turning the phone keeps the page', lw > lh && lt > 50, land); shot('9-landscape');
  adb('shell settings put system user_rotation 0'); await sleep(3000);

  const crash = adb('logcat -d -b crash');
  check('no crash', !crash.includes(PKG));
  process.exit(failed ? 1 : 0);
})().catch(e => { check('test script', false, e.stack.replace(/\n/g, ' ')); try { shot('error'); } catch (_) {} process.exit(1); });
