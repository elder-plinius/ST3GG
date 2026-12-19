
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const agent = script('st3gg-image-agent.js');
const auth = script('st3gg-openrouter-auth.js');
const disk = new Map(), tabs = new Set();
const sessionKey = 'st3gg_openrouter_session';
const browserKey = 'st3gg_openrouter_browser';
const legacyKey = 'openrouter_api_key';

function storage(map, changed = () => {}) {
    return {
        getItem: key => map.get(key) ?? null,
        setItem(key, value) { map.set(key, String(value)); changed(key); },
        removeItem(key) { if (map.delete(key)) changed(key); }
    };
}
class Control extends EventTarget {
    children = [];
    style = {};
    classList = { add() {}, remove() {}, contains() { return false; } };
    isConnected = true;
    append(...children) { this.children.push(...children); }
    setAttribute() {}
    click() { this.dispatchEvent(new Event('click')); }
}
function tab(copy = new Map()) {
    const input = new Control(), model = { value:'fixture/image' }, controls = new Control();
    const document = new EventTarget();
    document.getElementById = id => ({'aiagent-api-key':input,'aiagent-image-model':model,'aiagent-openrouter-auth':controls}[id]);
    document.querySelectorAll = () => [];
    document.createElement = () => new Control();
    const events = new EventTarget();
    const change = key => {
        for (const other of tabs) if (other !== events) {
            queueMicrotask(() => other.dispatchEvent(Object.assign(new Event('storage'), { key })));
        }
    };
    const context = vm.createContext({
        crypto, Event, CustomEvent, document, URL, TextEncoder, AbortController, AbortSignal,
        addEventListener: events.addEventListener.bind(events), clearInterval, setInterval, btoa,
        isSecureContext: true, location: new URL('https://st3gg.test/'),
        localStorage: storage(disk, change), sessionStorage: storage(copy)
    });
    context.window = context;
    vm.runInContext(agent, context, {filename:'st3gg-image-agent.js'});
    tabs.add(events);
    return { api:context.ST3GGImageAgent, context, events, copy, controls, input };
}
(async () => {
    disk.set(legacyKey, 'sk-or-legacy-fixture');
    const a = tab(new Map([[legacyKey,'sk-or-legacy-session']]));
    assert.equal(a.api.settings().apiKey, '');
    assert.equal(disk.has(legacyKey), false);
    assert.equal(a.copy.has(legacyKey), false);
    disk.set('st3gg_openrouter_revision', 'previous-session');
    const previous = tab(new Map([[sessionKey, JSON.stringify({ key:'sk-or-session', revision:'previous-session' })]]));
    assert.equal(previous.api.settings().apiKey, 'sk-or-session');
    assert.equal(disk.has(browserKey), false);
    a.api.configure({apiKey:'sk-or-first'});
    assert.equal(JSON.parse(disk.get(browserKey)).key, 'sk-or-first');
    const staleDisconnect = new Map(previous.copy);
    const b = tab(new Map(a.copy));
    assert.equal(b.api.settings().apiKey,'sk-or-first');
    assert.equal(tab().api.settings().apiKey,'sk-or-first');
    a.api.configure({apiKey:''});
    assert.equal(b.api.settings().apiKey,'');
    assert.equal(b.copy.has(sessionKey),false);
    assert.equal(tab(staleDisconnect).api.settings().apiKey,'');
    assert.equal(JSON.parse(disk.get(browserKey)).key, '');
    assert.equal(tab().api.settings().apiKey, '');

    a.api.configure({apiKey:'sk-or-second'});
    const staleRotation = new Map(a.copy);
    const c = tab(new Map(a.copy));
    a.api.configure({apiKey:'sk-or-third'});
    assert.equal(c.api.settings().apiKey,'sk-or-third');
    assert.equal(tab(staleRotation).api.settings().apiKey,'sk-or-third');
    assert.equal(disk.get(browserKey).includes('sk-or-second'), false);
    assert.equal(tab(new Map(a.copy)).api.settings().apiKey,'sk-or-third');

    const popup = { location:{replace:value=>{ popup.url=value; }}, close(){} };
    const oauth = tab();
    oauth.context.open = () => popup;
    let completeExchange;
    oauth.context.fetch = async () => new Promise(resolve => { completeExchange=resolve; });
    vm.runInContext(auth,oauth.context,{filename:'st3gg-openrouter-auth.js'});
    oauth.controls.children[0].children[0].click();
    for(let i=0;i<100&&!popup.url;i++) await new Promise(resolve => setTimeout(resolve,5));
    assert(popup.url);
    const event = Object.assign(new Event('message'), {
        origin:'https://st3gg.test', source:popup,
        data:{type:'st3gg-openrouter-callback',code:'fixture-code',state:new URL(popup.url).searchParams.get('state')}
    });
    oauth.events.dispatchEvent(event);
    assert(completeExchange);
    a.api.configure({apiKey:''});
    completeExchange({ok:true,json:async()=>({key:'sk-or-delayed-fixture'})});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(oauth.api.settings().apiKey,'');
    assert.equal(oauth.copy.has(sessionKey),false);
    assert([...disk.values()].every(value=>!value.includes('sk-or-')));
    console.log('PASS: remembered keys survive new visits; Disconnect and rotation replace the shared record; stale reloads and a delayed OAuth reply cannot restore a cleared key.');
})().catch(error=>{console.error(error);process.exitCode=1;});
