import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { isPlainObject, parseJsonField } from './transport';

const SNAPSHOT_REF_RE = /^@?(?:s(?:0|[1-9][0-9]*):)?e(?:0|[1-9][0-9]*)$/;

const ALLOWED_DIRECT_TYPES = new Set([
	'tap',
	'fill',
	'swipe',
	'type',
	'key',
	'clear',
	'back',
	'home',
	'recent',
	'openApp',
	'stopApp',
	'openUrl',
	'setClipboard',
	'wait',
	'screenshot',
	'state',
]);

export type DirectActionType =
	| 'state'
	| 'screenshot'
	| 'tap'
	| 'fill'
	| 'type'
	| 'swipe'
	| 'key'
	| 'back'
	| 'home'
	| 'recent'
	| 'clear'
	| 'openApp'
	| 'stopApp'
	| 'openUrl'
	| 'setClipboard'
	| 'wait';

export type TargetMode = 'ref' | 'text' | 'desc' | 'res' | 'coordinates';

export interface DirectActionBuilderInput {
	actionType: DirectActionType;
	targetMode: TargetMode;
	ref: string;
	seq?: number;
	selectorValue: string;
	matchIndex?: number;
	x: number;
	y: number;
	text: string;
	clearField: boolean;
	stealth: boolean;
	startX: number;
	startY: number;
	endX: number;
	endY: number;
	durationMs: number;
	keyName: string;
	appId: string;
	activity: string;
	openUrl: string;
	clipboardText: string;
	waitMs: number;
}

export function validateSnapshotRef(ref: string): string {
	const trimmed = ref.trim();
	if (!SNAPSHOT_REF_RE.test(trimmed)) {
		throw new Error(
			`Invalid snapshot ref "${ref}". Use 0-based snapshot refs such as "e0", "@e0", or "s1:e0".`,
		);
	}
	return trimmed;
}

export function validateDirectActionObject(action: unknown, positionLabel?: string): IDataObject {
	const prefix = positionLabel ? `Direct action ${positionLabel}: ` : 'Direct action: ';
	if (!isPlainObject(action)) {
		throw new Error(`${prefix}must be a JSON object.`);
	}
	const type = action.type;
	if (typeof type !== 'string' || !ALLOWED_DIRECT_TYPES.has(type)) {
		throw new Error(
			`${prefix}unsupported action type "${String(type)}".`,
		);
	}

	if (type === 'tap') {
		const hasRef = typeof action.ref === 'string' && action.ref.trim().length > 0;
		const hasSelector =
			(typeof action.text === 'string' && action.text.trim().length > 0) ||
			(typeof action.desc === 'string' && action.desc.trim().length > 0) ||
			(typeof action.res === 'string' && action.res.trim().length > 0);
		const hasCoords = typeof action.x === 'number' && typeof action.y === 'number';

		if (hasRef) {
			validateSnapshotRef(String(action.ref));
		}
		if (action.index !== undefined) {
			if (!hasSelector) {
				throw new Error(
					`${prefix}bare index tap targeting is not supported. Use a 0-based snapshot ref ("e0") or combine 0-based index with text, desc, or res.`,
				);
			}
			if (typeof action.index !== 'number' || !Number.isInteger(action.index) || action.index < 0) {
				throw new Error(`${prefix}selector index must be a 0-based non-negative integer.`);
			}
		}
		if (!hasRef && !hasSelector && !hasCoords) {
			throw new Error(
				`${prefix}tap requires a snapshot ref ("e0"), a selector (text, desc, or res), or coordinates (x and y).`,
			);
		}
	}

	if (type === 'fill') {
		if (typeof action.ref === 'string' && action.ref.trim().length > 0) {
			validateSnapshotRef(action.ref);
		} else if (isPlainObject(action.selector)) {
			const sel = action.selector;
			const keys = ['text', 'desc', 'res'].filter(
				(k) => typeof sel[k] === 'string' && String(sel[k]).trim().length > 0,
			);
			if (keys.length !== 1) {
				throw new Error(
					`${prefix}fill selector requires exactly one of text, desc, or res.`,
				);
			}
			if (
				sel.index !== undefined &&
				(typeof sel.index !== 'number' || !Number.isInteger(sel.index) || sel.index < 0)
			) {
				throw new Error(`${prefix}fill selector index must be a 0-based non-negative integer.`);
			}
		} else {
			throw new Error(`${prefix}fill requires a snapshot ref ("e0") or a declarative selector.`);
		}
		if (typeof action.text !== 'string' || action.text.length === 0) {
			throw new Error(`${prefix}fill requires non-empty text.`);
		}
	}

	return action as IDataObject;
}

export function parseDirectActionsJson(
	ctx: IExecuteFunctions,
	itemIndex: number,
	rawJson: unknown,
): IDataObject | IDataObject[] {
	const parsed = parseJsonField(ctx, itemIndex, rawJson, 'Direct Actions JSON');
	if (parsed === undefined) {
		throw new NodeOperationError(
			ctx.getNode(),
			'Direct Actions JSON is required when using JSON mode.',
			{ itemIndex },
		);
	}

	try {
		if (Array.isArray(parsed)) {
			if (parsed.length === 0 || parsed.length > 100) {
				throw new Error('Direct actions array must contain between 1 and 100 actions.');
			}
			return parsed.map((entry, idx) => validateDirectActionObject(entry, `#${idx}`));
		}
		return validateDirectActionObject(parsed);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new NodeOperationError(ctx.getNode(), message, { itemIndex });
	}
}

export function buildDirectActionFromFields(
	ctx: IExecuteFunctions,
	itemIndex: number,
	input: DirectActionBuilderInput,
): IDataObject {
	const fail = (message: string): never => {
		throw new NodeOperationError(ctx.getNode(), message, { itemIndex });
	};

	const assertNonNegativeInt = (value: number | undefined, label: string): number | undefined => {
		if (value === undefined || Number.isNaN(value)) return undefined;
		if (!Number.isInteger(value) || value < 0) {
			fail(`${label} must be a 0-based non-negative integer.`);
		}
		return value;
	};

	switch (input.actionType) {
		case 'state':
		case 'screenshot':
		case 'back':
		case 'home':
		case 'recent':
		case 'clear':
			return { type: input.actionType };

		case 'tap': {
			const stealthOpt = input.stealth ? { stealth: true } : {};
			switch (input.targetMode) {
				case 'ref': {
					let ref: string;
					try {
						ref = validateSnapshotRef(input.ref);
					} catch (error) {
						return fail(error instanceof Error ? error.message : String(error));
					}
					const seq = assertNonNegativeInt(input.seq, 'Snapshot Sequence');
					return {
						type: 'tap',
						ref,
						...(seq !== undefined ? { seq } : {}),
						...stealthOpt,
					};
				}
				case 'text':
				case 'desc':
				case 'res': {
					const val = input.selectorValue.trim();
					if (val.length === 0) {
						return fail(`Selector ${input.targetMode} value is required for tap.`);
					}
					const index = assertNonNegativeInt(input.matchIndex, 'Match Index');
					return {
						type: 'tap',
						[input.targetMode]: val,
						...(index !== undefined ? { index } : {}),
						...stealthOpt,
					};
				}
				case 'coordinates': {
					if (!Number.isFinite(input.x) || input.x < 0 || !Number.isFinite(input.y) || input.y < 0) {
						return fail('Tap coordinates x and y must be finite numbers of 0 or more.');
					}
					return {
						type: 'tap',
						x: input.x,
						y: input.y,
						...stealthOpt,
					};
				}
				default: {
					const _exhaustive: never = input.targetMode;
					return _exhaustive;
				}
			}
		}

		case 'fill': {
			if (input.text.length === 0) {
				return fail('Text to fill is required.');
			}
			const common: IDataObject = {
				type: 'fill',
				text: input.text,
				clear: input.clearField,
				...(input.stealth ? { stealth: true } : {}),
			};
			if (input.targetMode === 'ref') {
				let ref: string;
				try {
					ref = validateSnapshotRef(input.ref);
				} catch (error) {
					return fail(error instanceof Error ? error.message : String(error));
				}
				const seq = assertNonNegativeInt(input.seq, 'Snapshot Sequence');
				return {
					...common,
					ref,
					...(seq !== undefined ? { seq } : {}),
				};
			}
			if (input.targetMode === 'text' || input.targetMode === 'desc' || input.targetMode === 'res') {
				const val = input.selectorValue.trim();
				if (val.length === 0) {
					return fail(`Selector ${input.targetMode} value is required for fill.`);
				}
				const index = assertNonNegativeInt(input.matchIndex, 'Match Index');
				return {
					...common,
					selector: {
						[input.targetMode]: val,
						...(index !== undefined ? { index } : {}),
					},
				};
			}
			return fail('Fill requires a snapshot ref ("e0") or a declarative selector (text, desc, or res).');
		}

		case 'type': {
			if (input.text.length === 0) {
				return fail('Text to type is required.');
			}
			return {
				type: 'type',
				text: input.text,
				...(input.clearField ? { clear: true } : {}),
				...(input.stealth ? { stealth: true } : {}),
			};
		}

		case 'swipe': {
			const coords = [input.startX, input.startY, input.endX, input.endY];
			if (coords.some((c) => !Number.isFinite(c) || c < 0)) {
				return fail('Swipe coordinates must be finite numbers of 0 or more.');
			}
			return {
				type: 'swipe',
				startX: input.startX,
				startY: input.startY,
				endX: input.endX,
				endY: input.endY,
				durationMs: input.durationMs,
				...(input.stealth ? { stealth: true } : {}),
			};
		}

		case 'key': {
			const key = input.keyName.trim();
			if (key.length === 0) {
				return fail('Key name is required.');
			}
			return { type: 'key', key };
		}

		case 'openApp': {
			const app = input.appId.trim();
			if (app.length === 0) {
				return fail('App package or bundle ID is required.');
			}
			const activity = input.activity.trim();
			return {
				type: 'openApp',
				app,
				...(activity.length > 0 ? { activity } : {}),
			};
		}

		case 'stopApp': {
			const app = input.appId.trim();
			if (app.length === 0) {
				return fail('App package or bundle ID is required.');
			}
			return { type: 'stopApp', app };
		}

		case 'openUrl': {
			const url = input.openUrl.trim();
			if (url.length === 0) {
				return fail('URL is required for openUrl.');
			}
			const app = input.appId.trim();
			return {
				type: 'openUrl',
				url,
				...(app.length > 0 ? { app } : {}),
			};
		}

		case 'setClipboard':
			return { type: 'setClipboard', text: input.clipboardText };

		case 'wait': {
			if (!Number.isInteger(input.waitMs) || input.waitMs < 1 || input.waitMs > 30000) {
				return fail('Wait duration must be an integer between 1 and 30000 ms.');
			}
			return { type: 'wait', ms: input.waitMs };
		}

		default: {
			const _exhaustive: never = input.actionType;
			return _exhaustive;
		}
	}
}
