/* Self-contained, isolated browser checks. Node 22+, installed Chrome. No dependencies or paid requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const http = require('node:http');
(async () => {
    const root = path.resolve(__dirname, '..'), profile = await fs.mkdtemp(path.join(os.tmpdir(), 'st3gg-local-data-'));
    const server = http.createServer(async (req, res) => {
        try {
            const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
            if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
            res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream');
            res.end(await fs.readFile(file));
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise(resolve => server.listen(process.env.LOCAL_DATA_REGRESSION ? 8775 : 0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}/index.html`;
    const browser = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${process.env.LOCAL_DATA_REGRESSION ? 9337 : 0}`, `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true });
    let socket, checks = 0;
    try {
        const port = await new Promise((resolve, reject) => {
            let log = ''; const timer = setTimeout(() => reject(Error('Chrome startup timed out')), 20000);
            browser.on('error', reject); browser.stderr.on('data', chunk => { log += chunk; const match = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
        });
        const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
        await new Promise(resolve => { socket.onopen = resolve; });
        let next = 0, onLoad, regression = false; const pending = new Map(), errors = [], remote = [];
        socket.onmessage = event => {
            const message = JSON.parse(event.data);
            if(message.method==='Page.loadEventFired')onLoad?.();
            if (message.method === 'Page.javascriptDialogOpening' && !regression) void call('Page.handleJavaScriptDialog', { accept: true }).catch(()=>{});
            if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
            if (message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url) && !message.params.request.url.startsWith(`http://127.0.0.1:${server.address().port}/`)) remote.push(message.params.request.url);
            if (message.id) { const result = pending.get(message.id); if (!result) return; pending.delete(message.id); clearTimeout(result.timer); message.error ? result.reject(Error(message.error.message)) : result.resolve(message.result); }
        };
        function call(method, params = {}) { return new Promise((resolve, reject) => { const id = ++next, timer = setTimeout(() => reject(Error('Timeout: ' + method)), 30000); pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params })); }); }
        async function evaluate(expression) { const code = `(async()=>{${expression.includes(';') ? expression : 'return (' + expression + ')'}})()`; const result = await call('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value; }
        async function wait(expression) { for (let i = 0; i < 160; i++) { if (await evaluate(expression)) return; await new Promise(resolve => setTimeout(resolve, 100)); } throw Error('Not reached: ' + expression + '\n' + await evaluate('window.ST3GGSession?.status')); }
        async function reload() { const loaded=new Promise(resolve=>{onLoad=resolve});await call('Page.reload');await loaded;onLoad=null;await wait('window.ST3GGSession?.ready'); }
        async function check(expression, label) { const ok=await evaluate(expression);if(!ok)console.log('DEBUG',await evaluate('({status:ST3GGSession.status,field:document.getElementById("encode-text").value})'),errors);assert(ok, label); console.log('PASS', label); checks++; }
        await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
        await call('Page.navigate', { url }); await wait('window.ST3GGSession?.ready');
        await check('ST3GGSession.status === "Automatic local saving ready"', 'Fresh session starts without an empty project');
        await evaluate(`const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('st3gg-image-library',1);req.onupgradeneeded=()=>req.result.createObjectStore('images',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});await new Promise(resolve=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put({id:'legacy',name:'legacy.png',bytes:new Uint8Array([0,255,1]),created:1});tx.oncomplete=resolve;});db.close();`);
        await reload();
        await check('(await PolyImageLibrary.list()).some(item=>item.name==="legacy.png" && item.bytes[1]===255)', 'Existing carrier library migrates without losing bytes');
        await evaluate(`document.getElementById('encode-text').value='Session secret ✓';document.getElementById('encode-text').dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('carrier-size').value='512';generateCarrier('noise');`);
        await wait('ST3GGSession.active?.revision >= 1 && ST3GGSession.status === "Saved on this device"');
        await evaluate(`await ST3GGSession.saveAs('Persistence fixture'); window.fixtureProject=ST3GGSession.active.id;`);
        await check('(await ST3GGLocalStore.list("projects")).length===2', 'Save as creates a separate project');
        await evaluate(`activatePolyglot({navigate:false,announce:false});const run=PolyFlow.session.capture();run.root.prompt='A saved image prompt';run.config.brief='Saved brief';run.root.entries.push({name:'notes.txt',kind:'file',bytes:new TextEncoder().encode('Exact attachment ✓')});run.root.image=new Uint8Array(await (await fetch('assets/polyglot/previews/tree.png')).arrayBuffer());PolyFlow.render();await ST3GGSession.flush();`);
        await check('ST3GGSession.status === "Saved on this device"', 'Layer tree, prompt and binary assets save');
        await evaluate(`window.fixtureRootId=PolyFlow.session.capture().root.id;window.savedId=ST3GGSession.active.id;`);
        await reload();
        await check('document.getElementById("encode-text").value === "Session secret ✓"', 'Draft restores after reload');
        await check('state.carrierCanvas?.width===512', 'Generated carrier canvas restores');
        await check('PolyFlow.session.capture().root.prompt === "A saved image prompt" && PolyFlow.session.capture().config.brief === "Saved brief"', 'Layer prompt and configuration restore');
        await check('new TextDecoder().decode(PolyFlow.session.capture().root.entries.find(e=>e.name==="notes.txt").bytes)==="Exact attachment ✓"', 'Attachment bytes survive reload');
        await check('PolyFlow.session.capture().root.entries.filter(e=>e.child).every(e=>e.child.parent===PolyFlow.session.capture().root)', 'Tree parent references survive serialization');
        await check('PolyCore.layer().id>Math.max(...PolyFlow.session.capture().root.entries.filter(e=>e.child).map(e=>e.child.id))', 'New layers cannot collide with recovered IDs');
        await evaluate(`await ST3GGInputPorts.loadInput('decode-image-input',new File([PolyFlow.session.capture().root.image],'carrier.png',{type:'image/png'}));await ST3GGSession.flush();`);
        await reload();
        await check('state.decodePngData?.length>0 && state.decodeCanvas && !state.extractedData', 'Decode restores original bytes without running extraction');
        await evaluate(`document.getElementById('encode-method').value='PNGCHUNK';ST3GGSession.changed();await ST3GGSession.flush();`);
        await reload();
        await check('document.getElementById("encode-method").value==="PNGCHUNK" && !document.getElementById("pngchunk-options").classList.contains("hidden")', 'Restored technique selection also restores its visible controls');
        await evaluate(`document.getElementById('encode-method').value='LSB';updateMethodOptions();const audio=new AudioBuffer({numberOfChannels:1,length:160,sampleRate:16000});audio.getChannelData(0)[7]=0.125;state.audioBuffer=audio;state.encodeMediaType='audio';ST3GGSession.changed();await ST3GGSession.flush();`);
        await reload();
        await check('state.audioBuffer?.getChannelData(0)[7]===0.125 && state.encodeMediaType==="audio"', 'Audio working buffers restore without playback');
        await evaluate(`state.audioBuffer=null;switchToImageMode('encode');`);
        await evaluate(`document.getElementById('encode-text').value='Real encoding after restore';await doEncode();await ST3GGSession.flush();`);
        await check('ST3GGTransfers.sources().some(x=>x.id==="encode.output")', 'Existing encode still works after restore');
        await reload();
        await check('ST3GGTransfers.sources().some(x=>x.id==="encode.output" && x.value.blob.size>0)', 'Reusable outputs survive reload');
        await evaluate(`const plain={password:'do not retain',apiKey:'never export',prompt:'keep this'};const packed=await ST3GGLocalStore.pack(plain);window.codecResult=await ST3GGLocalStore.unpack(packed.data);`);
        await check('codecResult.password===null && codecResult.apiKey===null && codecResult.prompt==="keep this"', 'Password policy strips structured credentials');
        await evaluate(`const packed=await ST3GGLocalStore.pack({a:new Uint8Array([0,255,1]),b:new Uint8Array([0,255,1])});window.assetCount=packed.assets.length;window.binaryResult=await ST3GGLocalStore.unpack(packed.data,id=>packed.assets.find(a=>a.id===id));`);
        await check('assetCount===1 && binaryResult.a[1]===255 && binaryResult.b[2]===1', 'Binary assets deduplicate without changing bytes');
        await evaluate(`const shared={name:'shared'};const a={bytes:new Uint8Array([1]),shared};const b={shared};const packed=await ST3GGLocalStore.pack([a,b]);window.graphResult=await ST3GGLocalStore.unpack(packed.data,id=>packed.assets.find(a=>a.id===id));`);
        await check('graphResult[0].shared===graphResult[1].shared', 'Shared object graphs restore in definition order');
        await evaluate(`const packed=await ST3GGLocalStore.pack({asset:'ordinary user text'});window.referenceCount=ST3GGLocalStore.references(packed.data).size;`);
        await check('referenceCount===0', 'Ordinary project fields cannot be mistaken for binary references');
        await evaluate(`const run=PolyFlow.session.capture(),entry=run.root.entries.find(e=>e.name==='notes.txt');const draft={entry,nodeId:run.root.id,name:entry.name,text:'Unapplied draft',initial:'Exact attachment ✓',creating:false};run.drafts.push([entry,draft]);run.activeFile=draft;run.view='file';PolyFlow.session.restore(run);await ST3GGSession.flush();`);
        await reload();
        await check('PolyFlow.session.capture().activeFile?.text==="Unapplied draft" && new TextDecoder().decode(PolyFlow.session.capture().root.entries.find(e=>e.name==="notes.txt").bytes)==="Exact attachment ✓"', 'Unapplied file drafts restore separately from archive contents');
        await evaluate(`window.beforeBudget=(await ST3GGLocalStore.get('projects',ST3GGSession.active.id)).revision;await ST3GGSession.configure({budgetMB:0.00001});try{await ST3GGSession.flush()}catch(e){window.budgetError=e.message}`);
        await check('budgetError.includes("budget") && (await ST3GGLocalStore.get("projects",ST3GGSession.active.id)).revision===beforeBudget', 'Budget failure rolls back the project save');
        await evaluate(`await ST3GGSession.configure({budgetMB:0});await ST3GGSession.flush();`);
        await check('ST3GGLocalData.limits(81,{quota:1000,usage:1},100/1024/1024).includes("approaching") && ST3GGLocalData.limits(96,{quota:1000,usage:1},100/1024/1024).includes("nearly full")', 'Storage warnings trigger at 80 and 95 percent');
        await evaluate(`window.projectBeforeTemporary=ST3GGSession.active.id;window.revBeforeTemporary=ST3GGSession.active.revision;ST3GGSession.temporary(true);document.getElementById('encode-text').value='Temporary only';ST3GGSession.changed();await ST3GGSession.flush();`);
        await check('(await ST3GGLocalStore.get("projects",projectBeforeTemporary)).revision===revBeforeTemporary', 'Temporary session does not persist edits');
        await reload();
        await check('document.getElementById("encode-text").value!=="Temporary only"', 'Temporary content is absent on next visit');
        await evaluate(`window.fixtureDownload=null;HTMLAnchorElement.prototype.click=function(){window.fixtureDownload=fetch(this.href).then(r=>r.blob()).then(blob=>new File([blob],this.download,{type:blob.type}));};await ST3GGSession.exportProject(ST3GGSession.active.id);window.exported=await window.fixtureDownload;await ST3GGSession.importProject(exported);`);
        await check('ST3GGSession.active.name.endsWith("(imported)") && PolyFlow.session.capture().root.prompt==="A saved image prompt"', 'Project ZIP import preserves editable structure as a separate copy');
        await evaluate(`window.beforeBadImport=(await ST3GGLocalStore.list('projects')).length;try{await ST3GGSession.importProject(new File(['bad'],'bad.zip'))}catch(e){window.badImport=true}`);
        await check('badImport && (await ST3GGLocalStore.list("projects")).length===beforeBadImport', 'Malformed imports leave saved projects untouched');
        await evaluate(`const record=await ST3GGLocalStore.get('projects',ST3GGSession.active.id);try{await ST3GGLocalStore.save(record,[],record.revision-1)}catch(e){window.conflict=e.message}`);
        await check('conflict.includes("another tab")', 'Stale project revision cannot overwrite newer data');
        await evaluate(`await ST3GGSession.recordGeneration({prompt:'History prompt',model:'fixture',bytes:new Uint8Array([5,6,7]),status:'complete'});`);
        await check('(await ST3GGLocalStore.list("history")).some(item=>item.name==="fixture")', 'Generation history persists locally');
        await evaluate(`await ST3GGSession.exportProject(ST3GGSession.active.id);await ST3GGSession.importProject(await window.fixtureDownload);`);
        await check('(await ST3GGLocalStore.list("history")).filter(item=>item.project===ST3GGSession.active.id).length===1', 'Project exports include associated generation history');
        await evaluate(`ST3GGImageAgent.configure({apiKey:'sk-or-storage-test'});ST3GGLocalData.open();await ST3GGLocalData.refresh();`);
        await evaluate('window.historyCount=(await ST3GGLocalStore.list("history")).length;');
        await wait('document.getElementById("local-data-inventory").textContent.includes("Generation history ("+historyCount+")")');
        await check('document.getElementById("local-data-inventory").textContent.includes("Generation history ("+historyCount+")")', 'Local data shows projects, files and generation records');
        await check('document.getElementById("local-data-inventory").textContent.includes("Credential stored (hidden)") && !document.getElementById("local-data-inventory").textContent.includes("sk-or-storage-test")', 'Local data hides the fork’s remembered OpenRouter credential');
        await evaluate(`const bc=new BroadcastChannel('st3gg-local-data');bc.postMessage({project:ST3GGSession.active.id});setTimeout(()=>bc.close(),100);`);
        await wait('!ST3GGSession.canSave');
        await check('ST3GGSession.status.includes("another tab")', 'Cross-tab changes pause stale autosaving');
        await reload();
        await check('ST3GGSession.canSave', 'Reload reconciles another tab’s saved changes');
        if (process.env.LOCAL_DATA_SCREENSHOTS) {
            await evaluate('ST3GGLocalData.open();');
            await wait('document.getElementById("local-data-inventory").textContent.includes("Projects")');
            await fs.mkdir(process.env.LOCAL_DATA_SCREENSHOTS,{recursive:true});
            for(const width of [1440,390]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('document.getElementById("local-data-panel").scrollIntoView()');const shot=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile(path.join(process.env.LOCAL_DATA_SCREENSHOTS,`local-data-${width}.png`),Buffer.from(shot.data,'base64'));}
        }
        await evaluate(`window.deletedId=ST3GGSession.active.id;await ST3GGSession.remove('projects',deletedId);document.getElementById('encode-text').value='Do not resurrect deleted project';ST3GGSession.changed();await ST3GGSession.flush();`);
        await check('!(await ST3GGLocalStore.get("projects",deletedId))', 'Deleting current project stops autosave from resurrecting it');
        await evaluate(`await ST3GGSession.clearAll();document.getElementById('encode-text').value='After clear';ST3GGSession.changed();await ST3GGSession.flush();`);
        await check('(await ST3GGLocalStore.list("projects")).length===0 && (await ST3GGLocalStore.list("assets")).length===0 && (await ST3GGLocalStore.list("history")).length===0', 'Clear all removes projects, history and unreferenced assets');
        await reload();
        await check('!ST3GGSession.settings.enabled && document.getElementById("encode-text").value!=="After clear"', 'Clear all remains cleared after reload');
        await check('JSON.parse(localStorage.getItem("st3gg_openrouter_browser")).key === "" && !ST3GGImageAgent.settings().apiKey', 'Clear all keeps the disconnect revision without retaining the key');
        await evaluate("await PolyImageLibrary.save('explicit.png', new Uint8Array([0, 255, 1]), 'image/png');");
        await check('(await PolyImageLibrary.list()).some(item=>item.name==="explicit.png" && item.bytes[1]===255)', 'Explicit carrier saves still work with autosave turned off');
        await evaluate('await PolyImageLibrary.clear();');
        await check('(await ST3GGLocalStore.list("assets")).length===0', 'Clearing the library deletes the last reference to the saved asset');
        const deniedHook=await call('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'indexedDB',{value:{open(){throw new DOMException('Storage denied','SecurityError')}}});`});
        await reload();
        await check('!ST3GGSession.canSave && ST3GGSession.status.includes("unavailable")', 'Unavailable browser storage is visible and never reported as saved');
        assert.deepEqual(errors, [], 'No uncaught browser errors'); assert.deepEqual(remote, [], 'Persistence never contacted a remote service');
        console.log(`PASS ${checks} browser checks; no remote requests or uncaught errors`);
        if(process.env.LOCAL_DATA_REGRESSION){
            regression=true;
            // A fresh tab with normal storage runs the existing application checks.
            await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:deniedHook.identifier});
            await call('Page.navigate',{url:'about:blank'});
            for(const test of ['workflow-browser.cjs','analysis-browser.cjs','feedback-browser.cjs','navigation-browser.cjs'])await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path.join(__dirname,test)],{cwd:root,stdio:'inherit',windowsHide:true});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(test+' failed: '+code)));});
        }
    } finally { socket?.close(); browser.kill(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
