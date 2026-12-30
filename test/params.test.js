'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const q = require('../quickcommands.js').quickcommands({parent:{db:{},webserver:{meshes:{}}}});

test('named fields reuse values and preserve ordinary commands', () => {
    const source = "[[?Логин]] [[?Ресурс]] [[?Логин]]";
    assert.deepEqual(q.qcExpand(source).names, ['Логин','Ресурс']);
    assert.equal(q.qcExpand(source,['CORP\\ivanov','Аудит 2022']).text, 'CORP\\ivanov Аудит 2022 CORP\\ivanov');
    assert.equal(q.qcExpand('net use', []).text,'net use');
});
test('reject malformed fields, blank values, operators and wildcards', () => {
    for (const value of ['', ' ', 'x\ny', 'x&y','x;y','x|y','x"','x\'','*','x$','-Force','x'.repeat(129)]) {
        assert.ok(q.qcExpand('[[?Поле]]',[value]).error);
    }
    for (const src of ['[[?]]','[[?broken','[[?<tag>]]']) assert.ok(q.qcExpand(src).error);
});
function fixture() {
    const buttons = [{},{focus(){}},{}], inputs = [], elements = {};
    const dlg = {
        querySelector(key) { return elements[key] ||= {appendChild(){}}; },
        querySelectorAll(){ return buttons; },
        showModal(){this.open=true;}, close(){this.open=false;}, remove(){}
    };
    const document = {getElementById(){},body:{appendChild(){}},createElement(tag){
        if(tag==='dialog')return dlg;
        const el={appendChild(){},focus(){}};
        if(tag==='input')inputs.push(el);
        return el;
    }};
    const calls = [], node = {_id:'n',name:'test',conn:1};
    const Q = {qcEsc:q.qcEsc,qcExpand:q.qcExpand,qcRunNow:c=>calls.push(c),qcBulkRun:c=>calls.push(c),qcDialog:()=>calls.push('blocked')};
    const prompt = vm.runInNewContext('('+q.qcPrompt.toString()+')',{document,currentNode:node,getNodeFromId:()=>node,pluginHandler:{quickcommands:Q}});
    const cmd={command:"'[[?Имя]]'",name:'Test',shell:'ps',confirm:true};
    function start(local=true,ids=['n']){prompt(cmd,ids,local);}
    function submit(){elements.form.onsubmit({preventDefault(){}});}
    return {start,submit,cmd,calls,node,inputs,buttons,elements};
}
test('preview before dispatch, template unchanged, double click ignored', () => {
    for(const local of [true,false]){
        const f=fixture(); f.start(local); f.inputs[0].value='Аудит 2022';
        f.submit(); assert.equal(f.calls.length,0); assert.equal(f.elements.pre.textContent,"'Аудит 2022'");
        f.submit(); f.submit(); assert.equal(f.calls.length,1); assert.equal(f.calls[0].command,"'Аудит 2022'");
        assert.equal(f.cmd.command,"'[[?Имя]]'");
    }
});
test('cancel, target change and multi-device selection cannot send a command', () => {
    const a=fixture(); a.start(); a.inputs[0].value='test'; a.submit(); a.buttons[0].onclick(); a.submit(); assert.deepEqual(a.calls,[]);
    const b=fixture(); b.start(); b.inputs[0].value='test'; b.submit(); b.node._id='changed'; b.submit(); assert.deepEqual(b.calls,[]);
    const c=fixture(); c.start(false,['n','other']); assert.deepEqual(c.calls,['blocked']);
});
