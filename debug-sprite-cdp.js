const http = require('http');
const WebSocket = require('ws');

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

const getJSON = url => new Promise((resolve, reject) => {
    http.get(url, response => {
        let data = '';
        response.on('data', chunk => {
            data += chunk;
        });
        response.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
});

const run = async () => {
    const pages = await getJSON('http://127.0.0.1:9222/json');
    const page = pages.find(candidate => candidate.type === 'page');
    if (!page) throw new Error('No Chrome page found');

    const socket = new WebSocket(page.webSocketDebuggerUrl);
    const pending = new Map();
    const events = [];
    let messageId = 0;

    socket.on('message', rawMessage => {
        const message = JSON.parse(rawMessage);
        if (message.id && pending.has(message.id)) {
            const {resolve, reject} = pending.get(message.id);
            pending.delete(message.id);
            if (message.error) reject(message.error);
            else resolve(message.result);
        } else if (message.method) {
            events.push(message);
        }
    });

    await new Promise((resolve, reject) => {
        socket.once('open', resolve);
        socket.once('error', reject);
    });

    const send = (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++messageId;
        pending.set(id, {resolve, reject});
        socket.send(JSON.stringify({id, method, params}));
    });
    const evaluate = expression => send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
    }).then(result => result.result.value);

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Network.enable');
    await delay(5000);

    console.log('url', await evaluate('location.href'));
    console.log('choose button', await evaluate(`
        (() => {
            const button = Array.from(document.querySelectorAll('button')).find(element => {
                const label = element.getAttribute('aria-label') || '';
                return label === 'Choose a Sprite' || label.includes('شکلکی را انتخاب');
            });
            if (!button) return false;
            button.click();
            return true;
        })()
    `));
    await delay(1500);
    console.log('library items', await evaluate(`
        Array.from(document.querySelectorAll('[class*="library-item_library-item"]'))
            .map(element => ({
                aria: element.getAttribute('aria-label'),
                text: element.textContent.trim()
            }))
            .slice(0, 10)
    `));
    console.log('click Abby', await evaluate(`
        (() => {
            const candidates = Array.from(document.querySelectorAll('[role="button"]'));
            const item = candidates.find(element =>
                element.textContent.trim() === 'Abby'
            );
            if (!item) return false;
            item.click();
            return true;
        })()
    `));
    await delay(8000);
    console.log('modal open', await evaluate('Boolean(document.querySelector(".ReactModalPortal [role=dialog]"))'));
    console.log('sprite tiles', await evaluate(`
        Array.from(document.querySelectorAll('[class*="sprite-selector-item_sprite-name"]'))
            .map(element => element.textContent.trim())
    `));

    const consoleMessages = events
        .filter(event => event.method === 'Runtime.consoleAPICalled' &&
            ['error', 'warning'].includes(event.params.type))
        .map(event => event.params.args
            .map(argument => argument.value || argument.description || '')
            .join(' '))
        .filter(message =>
            message.includes('asset') ||
            message.includes('Sprite Upload Error') ||
            message.includes('Failed to add sprite')
        );
    const exceptions = events
        .filter(event => event.method === 'Runtime.exceptionThrown')
        .map(event => event.params.exceptionDetails.text);
    const assetResponses = events
        .filter(event => event.method === 'Network.responseReceived' &&
            [
                '809d9b47347a6af2860e7a3a35bce057.svg',
                '920f14335615fff9b8c55fccb8971984.svg',
                '34a175600dc009a521eb46fdbbbeeb67.svg',
                '45de34b47a2ce22f6f5d28bb35a44ff5.svg',
                '83a9787d4cb6f3b7632b4ddfebf74367.wav'
            ].some(fileName => event.params.response.url.endsWith(fileName)))
        .map(event => ({
            status: event.params.response.status,
            type: event.params.type,
            url: event.params.response.url
        }));
    const loadingFailures = events
        .filter(event => event.method === 'Network.loadingFailed')
        .map(event => event.params);
    console.log(JSON.stringify({
        consoleMessages,
        exceptions,
        assetResponses,
        loadingFailures
    }, null, 2));
    socket.close();
};

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
