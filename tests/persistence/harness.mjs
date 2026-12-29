// Bundles the real toolbars.ts and panels.ts, with stubs for everything around them.
import * as esbuild from 'esbuild';
import path from 'path';
import vm from 'vm';

const root = process.env.SRC || path.resolve(import.meta.dirname, '../..');

const PRELUDE = `
Array.prototype.safePush = function(...i) { i.forEach(x => this.includes(x) || this.push(x)) };
Array.prototype.remove = function(x) { let i = this.indexOf(x); if (i != -1) this.splice(i, 1) };
Array.prototype.empty = function() { this.length = 0; return this };
Array.prototype.last = function() { return this[this.length-1] };
Array.prototype.allAre = function(cb) { return this.findIndex((x, i) => !cb(x, i)) === -1 };
Math.clamp = (n, a, b) => Math.max(a, Math.min(b, n));
var el = () => ({append(){}, prepend(){}, remove(){}, after(){}, addEventListener(){}, setAttribute(){}, getAttribute(){},
	classList: {add(){}, remove(){}, toggle(){}, contains: () => false}, style: {setProperty(){}, getPropertyValue: () => ''},
	children: [], childNodes: [], querySelectorAll: () => [], querySelector: () => null, clientHeight: 500, clientWidth: 400,
	firstElementChild: {append(){}, addEventListener(){}}, lastElementChild: null});
var $ = () => { let q = {0: el(), find: () => q, children: () => q, detach: () => q, append: () => q, toggleClass: () => q, replaceWith: () => q, has: () => [], toArray: () => []}; return q };
var lastVersion = window.TEST_LAST_VERSION || '5.2.4';
var Blockbench = {isMobile: true, flags: {}, hasFlag(f) { return this.flags[f] }, onUpdateTo(v, cb) { if (lastVersion < v) cb() },
	getIconNode: el, dispatchEvent(){}};
var Interface = {mode: 'edit', createElement: el, getUIMode: () => Interface.mode, work_screen: el(), center_screen: el(), data: {},
	getTopPanel(){}, getBottomPanel(){}, getLeftPanels: () => [], getRightPanels: () => [], calculateSidebarOrder: () => []};
var Project = 0, BarItems = {}, Keybinds = {stored: {}}, TickUpdates = {}, settings = {};
var tl = s => s, guid = () => Math.random().toString(16).slice(2).padEnd(12, '0'), Condition = c => typeof c == 'function' ? c() : c !== false;
var addEventListeners = () => {}, removeEventListeners = () => {}, convertTouchEvent = e => e, resizeWindow = () => {}, updateInterface = () => {};
class Menu { constructor() {} }
class BarItem {
	static prototype_labels = 0;
	constructor(id) { this.id = id; this.toolbars = []; BarItems[id] = this }
	addLabel() {}
	getNode() { return el() }
	pushToolbar(bar, index) { index === undefined ? bar.children.push(this) : bar.children.splice(index, 0, this); this.toolbars.safePush(bar) }
}
`;

const stubs = {
	'../misc': 'export const Prop = {}',
	'./form': 'export class InputForm {}',
	'./interface': 'export const Interface = window.Interface, resizeWindow = () => {}, updateInterface = () => {}, openTouchKeyboardModifierMenu = () => {}',
	'../lib/libs': 'export const Vue = function() {}',
	'../api': 'export const Blockbench = window.Blockbench',
	'./menu': 'export const CustomMenuItem = null',
};

export async function bundle() {
	let has = async file => (await import('fs')).existsSync(path.join(root, file));
	let storage = await has('js/util/config_storage.ts');
	let result = await esbuild.build({
		stdin: {
			contents: `import './js/interface/toolbars'; import './js/interface/panels';` +
				(storage ? `import * as S from './js/util/config_storage'; window.S = S;` : ''),
			resolveDir: root, loader: 'ts',
		},
		bundle: true, write: false, format: 'iife',
		plugins: [{name: 'stubs', setup(build) {
			build.onResolve({filter: /.*/}, args => (args.importer.endsWith('panels.ts') && stubs[args.path]) ? {path: args.path, namespace: 'stub'} : null);
			build.onLoad({filter: /.*/, namespace: 'stub'}, args => ({contents: stubs[args.path], loader: 'js'}));
		}}],
	});
	// Stubs have to exist on window before the modules run
	return PRELUDE + 'Object.assign(window, {Interface, Blockbench, BarItem, BarItems, Menu});\n' + result.outputFiles[0].text;
}

const code = await bundle();

/** One "page load": fresh memory, shared storage */
export function load(store = {}, {lastVersion} = {}) {
	let localStorage = {
		getItem: k => k in store ? store[k] : null,
		setItem: (k, v) => { if (store.__full === k) throw new Error('QuotaExceededError'); store[k] = String(v) },
		removeItem: k => { delete store[k] },
	};
	let context = {localStorage, console: {log(){}, warn(){}, error(){}}, TEST_LAST_VERSION: lastVersion};
	context.window = context;
	vm.createContext(context);
	vm.runInContext(code, context);
	vm.runInContext('window.BarItem = BarItem; window.BarItems = BarItems; window.Panel = Panel; window.Panels = Panels;', context);
	context.JSON = vm.runInContext('JSON', context);
	return context;
}
