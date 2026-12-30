const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../quickcommands.js').quickcommands({parent:{db:{},webserver:{meshes:{}}}});

test('CMD defaults to UTF-8 but respects explicit code pages', () => {
    const cmd = {shell:'cmd', command:'wmic printer list brief'};
    assert.equal(plugin.qcCmds(cmd), '@chcp 65001 >nul\r\n' + cmd.command);
    cmd.command = 'CHCP 866 >nul & echo test';
    assert.equal(plugin.qcCmds(cmd), cmd.command);
});

test('Windows banner and doubled CR are removed without splitting table columns', () => {
    const row = 'Принтер 1'.padEnd(96) + 'N456';
    const raw = 'Microsoft Windows [Version 10.0]\r\n(c) � Microsoft �\r\n\r\nC:\\Agent>@chcp 65001 >nul\r\n' + row + '\r\r\n';
    assert.equal(plugin.qcOutputText({shell:'cmd'},raw), row + '\n');
    assert.equal(plugin.qcOutputText({shell:'sh'},raw),raw);
});

test('PowerShell preserves Cyrillic script bytes and sets UTF-8 output', () => {
    const command = "Write-Output 'Привет'";
    const payload = plugin.qcCmds({shell:'ps',command});
    assert.match(payload,/OutputEncoding.*UTF8Encoding/);
    assert.equal(Buffer.from(payload.match(/FromBase64String\('([^']+)'/)[1],'base64').toString(),command);
});

test('Unix and agent commands stay unchanged', () => {
    for (const shell of ['sh','agent']) assert.equal(plugin.qcCmds({shell,command:'ps'}),'ps');
});
