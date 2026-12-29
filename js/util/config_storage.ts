/**
 * Safe persistence for the user's UI configuration in localStorage.
 * The stored JSON format is the same as in previous versions.
 *
 * - Invalid data is backed up to `<key>.corrupt_backup` before anything overwrites it.
 * - Writes only apply what this tab changed, so another tab's changes are kept.
 */

type Sanitizer = (data: any) => any;

const isObject = (value: any) => value !== null && typeof value == 'object' && !Array.isArray(value);
const clone = (value: any) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

function isEqual(a: any, b: any): boolean {
	if (a === b) return true;
	if (a === null || b === null || typeof a != 'object' || typeof b != 'object') return false;
	if (Array.isArray(a) != Array.isArray(b)) return false;
	let keys = Object.keys(a);
	return keys.length == Object.keys(b).length && keys.every(key => key in b && isEqual(a[key], b[key]));
}

function sanitizeToolbars(data: any) {
	if (!isObject(data)) return;
	let result = {};
	for (let id in data) {
		if (Array.isArray(data[id])) result[id] = data[id].filter(item => typeof item == 'string');
	}
	return result;
}

const isNumberPair = (value: any) => Array.isArray(value) && value.length == 2 && value.every(n => n === null || typeof n == 'number');
const optional = (type: string) => (value: any) => value === null || typeof value == type;
const PANEL_FIELDS: Record<string, (value: any) => boolean> = {
	slot: value => ['left_bar', 'right_bar', 'top', 'bottom', 'float', 'hidden'].includes(value),
	float_position: isNumberPair,
	float_size: isNumberPair,
	height: optional('number'),
	sidebar_index: optional('number'),
	attached_index: optional('number'),
	folded: optional('boolean'),
	fixed_height: optional('boolean'),
	attached_to: optional('string'),
	open_tab: optional('string'),
};

function sanitizePanels(data: any) {
	if (!isObject(data)) return;
	let result = {};
	for (let panel_id in data) {
		if (!isObject(data[panel_id])) continue;
		result[panel_id] = {};
		for (let mode in data[panel_id]) {
			let fields = data[panel_id][mode];
			if (!isObject(fields)) continue;
			let clean = result[panel_id][mode] = {};
			for (let key in fields) {
				if (!PANEL_FIELDS[key] || PANEL_FIELDS[key](fields[key])) clean[key] = fields[key];
			}
		}
	}
	return result;
}

function sanitizeInterface(data: any) {
	if (!isObject(data)) return;
	let numbers = ['left_bar_width', 'right_bar_width', 'quad_view_x', 'quad_view_y', 'timeline_head', 'start_screen_width'];
	let cleanNumbers = (object: any) => {
		let result = {...object};
		numbers.forEach(key => {
			if (key in result && !optional('number')(result[key])) delete result[key];
		})
		return result;
	}
	let result: any = cleanNumbers(data);
	if ('modes' in result) {
		let modes = {};
		if (isObject(result.modes)) {
			for (let id in result.modes) {
				if (isObject(result.modes[id])) modes[id] = cleanNumbers(result.modes[id]);
			}
		}
		result.modes = modes;
	}
	return result;
}

const SANITIZERS: Record<string, Sanitizer> = {
	toolbars: sanitizeToolbars,
	panel_customization: sanitizePanels,
	interface_data: sanitizeInterface,
};

/** What this tab last loaded or wrote, per key */
const bases: Record<string, any> = {};
/** Keys with invalid data that could not be backed up. Never overwritten */
const blocked: Record<string, boolean> = {};

function backup(key: string, raw: string) {
	let backup_key = `${key}.corrupt_backup`;
	try {
		let previous = localStorage.getItem(backup_key);
		if (previous !== raw) {
			if (previous !== null) localStorage.setItem(`${backup_key}_previous`, previous);
			localStorage.setItem(backup_key, raw);
		}
		delete blocked[key];
		console.warn(`Invalid data in "${key}". A copy was saved to "${backup_key}".`);
	} catch (err) {
		blocked[key] = true;
		console.error(`Invalid data in "${key}" could not be backed up, it will not be overwritten.`, err);
	}
}

/** Read and validate a configuration. Returns null if there is none or it is unreadable. */
export function readConfig(key: string): any {
	let raw: string | null;
	try {
		raw = localStorage.getItem(key);
	} catch (err) {
		console.error(err);
		return null;
	}
	if (raw === null) return null;
	let parsed: any, clean: any;
	try {
		parsed = JSON.parse(raw);
		clean = SANITIZERS[key](parsed);
	} catch (err) {}
	if (clean === undefined || !isEqual(clean, parsed)) backup(key, raw);
	return clean ?? null;
}

export function setConfigBase(key: string, data: any) {
	bases[key] = clone(data);
}

function merge(base: any, local: any, stored: any): any {
	if (isEqual(local, base)) return stored;
	if (!isObject(local) || !isObject(stored)) return local;
	let result = {};
	for (let key of new Set([...Object.keys(stored), ...Object.keys(local)])) {
		let value = merge(base?.[key], local[key], stored[key]);
		if (value !== undefined) result[key] = value;
	}
	return result;
}

/**
 * Write a configuration.
 * @param touched Paths explicitly changed by the user, which always take the local value
 */
export function writeConfig(key: string, data: any, touched: string[][] = []): boolean {
	// Set during factory reset, so that closing the page does not restore the old data
	if (typeof Blockbench != 'undefined' && Blockbench.hasFlag('no_localstorage_saving')) return false;

	let local = clone(data);
	let stored = readConfig(key);
	if (blocked[key]) return false;

	// Nothing changed in this tab, so there is nothing to add. Writing anyway could replace
	// data from another tab that is not visible here yet
	if (stored === null && !touched.length && isEqual(local, bases[key])) return true;

	let result = stored === null ? local : merge(bases[key], local, stored) ?? local;
	for (let path of touched) {
		let source = local, target = result;
		for (let segment of path.slice(0, -1)) {
			source = source?.[segment];
			target = target[segment] ??= {};
		}
		let last = path[path.length-1];
		if (source?.[last] === undefined) delete target[last];
		else target[last] = source[last];
	}
	if (key == 'toolbars') {
		result._known = [...new Set([...(stored?._known ?? []), ...(local._known ?? [])])];
	}

	let serialized = JSON.stringify(result);
	try {
		if (localStorage.getItem(key) !== serialized) {
			try {
				localStorage.setItem(key, serialized);
			} catch (err) {
				// Free up space and retry
				localStorage.removeItem('backup_model');
				localStorage.setItem(key, serialized);
			}
		}
	} catch (err) {
		console.warn(`Could not save "${key}"`, err);
		return false;
	}
	bases[key] = local;
	return true;
}
