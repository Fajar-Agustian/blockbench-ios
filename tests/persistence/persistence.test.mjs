import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { load } from './harness.mjs';

const root = process.env.SRC || path.resolve(import.meta.dirname, '../..');
const DEFAULT = ['move', 'resize', '_', 'rotate'];
const json = (store, key) => JSON.parse(store[key] ?? 'null');

/** Load a page and build a toolbar with the given actions available */
function app(store, actions = ['move', 'resize', 'rotate', 'knife'], options) {
	let page = load(store, options);
	actions.forEach(id => new page.BarItem(id));
	page.BARS.setupToolbars = page.BARS.setupToolbars.bind(page.BARS);
	let stored = page.S?.readConfig('toolbars') ?? page.JSON.parse(store.toolbars ?? 'null');
	if (stored) page.BARS.stored = stored;
	page.S?.setConfigBase('toolbars', page.BARS.stored);
	page.bar = new page.Toolbar('t', {id: 't', children: page.JSON.parse(JSON.stringify(DEFAULT))});
	return page;
}
const layout = page => page.bar.children.map(c => typeof c == 'string' ? c[0] : c.id).join(' ');
const reorder = page => { let [a, b] = page.bar.children; page.bar.children.splice(0, 2, b, a); page.bar.update(true).save() };

test('BUG-001: reordering survives restart', () => {
	let store = {};
	reorder(app(store));
	assert.equal(layout(app(store)), 'resize move _ rotate');
});
test('BUG-001: replacing one tool survives restart', () => {
	let store = {}, a = app(store);
	a.bar.remove(a.BarItems.resize).add(a.BarItems.knife, 1).update(true).save();
	assert.equal(layout(app(store)), 'move knife _ rotate');
});
test('repeated changes, then back to default', () => {
	let store = {};
	for (let i = 0; i < 5; i++) reorder(app(store));
	assert.equal(layout(app(store)), 'resize move _ rotate');
	reorder(app(store));
	assert.equal(json(store, 'toolbars').t, undefined, 'default layout is not stored');
});
test('old format loads unchanged', () => {
	let store = {toolbars: JSON.stringify({_known: DEFAULT, t: ['rotate', '_ab12cd34', 'move']})};
	assert.equal(layout(app(store)), 'rotate _ move');
});
test('reset returns to default and clears pending items', () => {
	let store = {toolbars: JSON.stringify({t: ['plugin', 'rotate']})}, a = app(store);
	a.bar.reset();
	assert.equal(layout(a), 'move resize _ rotate');
	assert.equal(json(store, 'toolbars').t, undefined);
});

const WITH_PLUGIN = {toolbars: JSON.stringify({t: ['move', 'plugin', 'rotate', 'resize']})};
test('plugin item keeps position when the toolbar is edited before the plugin loads', () => {
	let store = {...WITH_PLUGIN}, a = app(store);
	a.bar.add(a.BarItems.knife);
	assert.deepEqual(json(store, 'toolbars').t, ['move', 'plugin', 'rotate', 'resize', 'knife']);
});
test('plugin calling add() on load restores the saved position', () => {
	let a = app({...WITH_PLUGIN});
	a.bar.add(new a.BarItem('plugin'));
	assert.equal(layout(a), 'move plugin rotate resize');
});
test('plugin items registered late keep their order', () => {
	let store = {toolbars: JSON.stringify({t: ['move', 'p1', 'p2', 'rotate']})}, a = app(store);
	new a.BarItem('p2'); a.bar.update(true);
	new a.BarItem('p1'); a.bar.update(true);
	assert.equal(layout(a), 'move p1 p2 rotate');
});
test('deleting actions keeps the saved customization, and re-adding restores it', () => {
	let store = {toolbars: JSON.stringify({t: ['p1', 'move', 'p2', 'rotate']})};
	let a = app(store, ['move', 'rotate', 'p1', 'p2']);
	let src = fs.readFileSync(path.join(root, 'js/interface/actions.ts'), 'utf8').replace(/\r\n/g, '\n');
	let body = src.match(/\tdelete\(\) \{\n\t\tthis\.dispatchEvent\('delete'[\s\S]*?\n\t\}/)[0];
	vm.runInContext(`window.del = function del${body.trim().slice(6)}`, a);
	a.Keybinds.actions = a.JSON.parse('[]'), a.Keybinds.structure = {};
	let before = store.toolbars;
	for (let id of ['p1', 'p2']) {
		let item = a.BarItems[id];
		item.dispatchEvent = () => {};
		a.del.call(item);
	}
	assert.equal(layout(a), 'move rotate');
	assert.equal(store.toolbars, before, 'nothing is rewritten');
	a.bar.save();
	assert.deepEqual(json(store, 'toolbars').t, ['p1', 'move', 'p2', 'rotate']);
	new a.BarItem('p2'); new a.BarItem('p1'); a.bar.update(true);
	assert.equal(layout(a), 'p1 move p2 rotate');
});

const panel = (page, id = 'color') => new page.Panel(id, {name: id, toolbars: []});
test('BUG-002: phone panel enable/disable survives restart', () => {
	let store = {}, a = load(store), p = panel(a);
	p.moveTo('hidden');
	assert.equal(panel(load(store)).slot, 'hidden');
});
test('BUG-002: panel height change is saved immediately', () => {
	let store = {panel_customization: JSON.stringify({color: {edit: {slot: 'bottom', height: 300}}})};
	let p = panel(load(store));
	p.position_data.height = 450; p.persist?.();
	assert.equal(panel(load(store)).position_data.height, 450);
});
test('fold is saved without any further UI update', () => {
	let store = {}, p = panel(load(store));
	p.fold(true);
	assert.equal(json(store, 'panel_customization').color.edit.folded, true);
});
test('every mode is kept separately across repeated restarts', () => {
	let store = {};
	for (let [mode, height] of [['edit', 200], ['paint', 500], ['edit', 250]]) {
		let a = load(store); a.Interface.mode = mode;
		let p = panel(a); p.position_data.height = height; p.persist();
	}
	assert.equal(json(store, 'panel_customization').color.edit.height, 250);
	assert.equal(json(store, 'panel_customization').color.paint.height, 500);
});

test('multi-tab: an old tab does not overwrite a newer toolbar change', () => {
	let store = {}, a = app(store), b = app(store);
	reorder(a);
	b.other = new b.Toolbar('u', {id: 'u', children: b.JSON.parse('["move","rotate"]')});
	b.other.add(b.BarItems.knife);
	assert.deepEqual(json(store, 'toolbars').t.slice(0, 2), ['resize', 'move']);
	assert.equal(json(store, 'toolbars').u.length, 3);
});
test('multi-tab: an old tab does not overwrite a newer panel change', () => {
	let store = {panel_customization: JSON.stringify({color: {edit: {height: 300}}, uv: {edit: {height: 300}}})};
	let a = load(store), b = load(store);
	let pa = panel(a); pa.position_data.height = 450; pa.persist();
	let pb = panel(b, 'uv'); pb.position_data.height = 350; pb.persist();
	b.savePanelCustomization();
	let saved = json(store, 'panel_customization');
	assert.equal(saved.color.edit.height, 450);
	assert.equal(saved.uv.edit.height, 350);
});
test('multi-tab: interface_data merges field by field', () => {
	let store = {interface_data: '{"left_bar_width":300,"right_bar_width":300}'}, a = load(store), b = load(store);
	for (let p of [a, b]) p.S.setConfigBase('interface_data', p.S.readConfig('interface_data'));
	a.S.writeConfig('interface_data', {left_bar_width: 400, right_bar_width: 300});
	b.S.writeConfig('interface_data', {left_bar_width: 300, right_bar_width: 500});
	assert.deepEqual(json(store, 'interface_data'), {left_bar_width: 400, right_bar_width: 500});
});

test('multi-tab: an unchanged tab writes nothing when it sees no data', () => {
	let store = {}, a = load(store);
	panel(a);
	a.savePanelCustomization();
	assert.equal(store.panel_customization, undefined);
});

for (let bad of ['{broken', 'null', '[1]', '"text"', '']) {
	test(`startup with invalid data ${JSON.stringify(bad)} backs it up`, () => {
		let store = {toolbars: bad, panel_customization: bad, interface_data: bad};
		let a = load(store);
		a.S.readConfig('toolbars'); a.S.readConfig('interface_data');
		panel(a).persist();
		for (let key of ['toolbars', 'panel_customization', 'interface_data']) assert.equal(store[key + '.corrupt_backup'], bad);
	});
}
test('partially invalid data: only bad entries are dropped', () => {
	let raw = JSON.stringify({color: {edit: {slot: 'nowhere', height: 420, float_size: 'x'}}, uv: 5});
	let store = {panel_customization: raw}, p = panel(load(store));
	assert.equal(p.slot, 'left_bar');
	assert.equal(p.position_data.height, 420);
	assert.equal(store['panel_customization.corrupt_backup'], raw);
});
test('invalid data is never overwritten if the backup fails', () => {
	let store = {panel_customization: '{broken', __full: 'panel_customization.corrupt_backup'};
	panel(load(store)).persist();
	assert.equal(store.panel_customization, '{broken');
});
test('a full storage does not crash', () => {
	let store = {__full: 'panel_customization'};
	assert.doesNotThrow(() => panel(load(store)).persist());
});
test('factory reset is not undone when the page closes', () => {
	let store = {}, a = load(store), p = panel(a);
	p.persist();
	delete store.panel_customization;
	a.Blockbench.flags.no_localstorage_saving = true;
	a.savePanelCustomization();
	assert.equal(store.panel_customization, undefined);
});
test('phone: the 5.0 toolbar migration runs only when upgrading', () => {
	let src = fs.readFileSync(path.join(root, 'js/interface/toolbars.ts'), 'utf8');
	assert.match(src, /isMobile\) Blockbench\.onUpdateTo\('5\.0\.0'/);
});
