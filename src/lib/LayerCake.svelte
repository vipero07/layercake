<!--
	@component
	Layer Cake component
 -->
<script>
	import { onMount, setContext } from 'svelte';
	import { toStore } from 'svelte/store';

	import makeAccessor from './utils/makeAccessor.js';
	import filterObject from './utils/filterObject.js';
	import debounce from './utils/debounce.js';

	import calcScaleExtents from './helpers/calcScaleExtents.js';
	import calcDomain from './helpers/calcDomain.js';
	import createScale from './helpers/createScale.js';
	import createGetter from './helpers/createGetter.js';
	import getRange from './helpers/getRange.js';
	import printDebug from './helpers/printDebug.js';

	import defaultScales from './settings/defaultScales.js';
	import getCompleteDomain from './utils/getCompleteDomain.js';
	import { LAYERCAKE_CONTEXT_KEY, setLayerCakeRunesContext } from './contexts.js';

	const printDebug_debounced = debounce(printDebug, 200);

	/* --------------------------------------------
	 * Parameters
	 * Values that computed properties are based on and that
	 * can be easily extended from config values
	 *
	 */
	/**
	 * @typedef {string|number|Function|Array<string|number|Function>|undefined} AccessorInput
	 * @typedef {[min: number|null, max: number|null]|Array<string|number>|Function|undefined} DomainInput
	 * @typedef {[min: number, max: number]|Function|Array<string|number>|undefined} RangeInput
	 * @typedef {[leftPixels: number, rightPixels: number]|undefined} ScalePaddingInput
	 * @typedef {{
	 * 	x?: AccessorInput,
	 * 	y?: AccessorInput,
	 * 	z?: AccessorInput,
	 * 	r?: AccessorInput,
	 * 	xDomain?: DomainInput,
	 * 	yDomain?: DomainInput,
	 * 	zDomain?: DomainInput,
	 * 	rDomain?: DomainInput,
	 * 	xRange?: RangeInput,
	 * 	yRange?: RangeInput,
	 * 	zRange?: RangeInput,
	 * 	rRange?: RangeInput
	 * }} ConfigState
	 */
	/**
	 * @typedef {Object} Props
	 * @property {boolean} [ssr]
	 * @property {boolean} [pointerEvents]
	 * @property {string} [position]
	 * @property {boolean} [percentRange]
	 * @property {number} [width]
	 * @property {number} [height]
	 * @property {number} [containerWidth]
	 * @property {number} [containerHeight]
	 * @property {Element|undefined} [element]
	 * @property {AccessorInput} [x]
	 * @property {AccessorInput} [y]
	 * @property {AccessorInput} [z]
	 * @property {AccessorInput} [r]
	 * @property {Array<Object>|Object} [data]
	 * @property {DomainInput} [xDomain]
	 * @property {DomainInput} [yDomain]
	 * @property {DomainInput} [zDomain]
	 * @property {DomainInput} [rDomain]
	 * @property {boolean|number} [xNice]
	 * @property {boolean|number} [yNice]
	 * @property {boolean|number} [zNice]
	 * @property {boolean} [rNice]
	 * @property {ScalePaddingInput} [xPadding]
	 * @property {ScalePaddingInput} [yPadding]
	 * @property {ScalePaddingInput} [zPadding]
	 * @property {ScalePaddingInput} [rPadding]
	 * @property {Function} [xScale]
	 * @property {Function} [yScale]
	 * @property {Function} [zScale]
	 * @property {Function} [rScale]
	 * @property {RangeInput} [xRange] Override the default x range of `[0, width]` by setting an array or function with argument `({ width, height }`.
	 * @property {RangeInput} [yRange] Override the default y range of `[0, height]` by setting an array or function with argument `({ width, height }`.
	 * @property {RangeInput} [zRange] Override the default z range of `[0, width]` by setting an array or function with argument `({ width, height }`.
	 * @property {RangeInput} [rRange] Override the default r range of `[1, 25]` by setting an array or function with argument `({ width, height }`.
	 * @property {boolean} [xReverse]
	 * @property {boolean|undefined} [yReverse]
	 * @property {boolean} [zReverse]
	 * @property {boolean} [rReverse]
	 * @property {boolean} [xDomainSort]
	 * @property {boolean} [yDomainSort]
	 * @property {boolean} [zDomainSort]
	 * @property {boolean} [rDomainSort]
	 * @property {{top?: number, right?: number, bottom?: number, left?: number}} [padding]
	 * @property {Array<Object|Array<any>>|undefined} [flatData]
	 * @property {Object} [custom]
	 * @property {boolean} [debug]
	 * @property {boolean} [verbose]
	 * @property {import('svelte').Snippet<[any]>} [children]
	 */

	/** @type {Props} */
	let {
		ssr = false,
		pointerEvents = true,
		position = 'relative',
		percentRange = false,
		width = undefined,
		height = undefined,
		containerWidth = $bindable(width || 100),
		containerHeight = $bindable(height || 100),
		element = $bindable(undefined),
		x = undefined,
		y = undefined,
		z = undefined,
		r = undefined,
		data = [],
		xDomain = undefined,
		yDomain = undefined,
		zDomain = undefined,
		rDomain = undefined,
		xNice = false,
		yNice = false,
		zNice = false,
		rNice = false,
		xPadding = undefined,
		yPadding = undefined,
		zPadding = undefined,
		rPadding = undefined,
		xScale = defaultScales.x,
		yScale = defaultScales.y,
		zScale = defaultScales.z,
		rScale = defaultScales.r,
		xRange = undefined,
		yRange = undefined,
		zRange = undefined,
		rRange = undefined,
		xReverse = false,
		yReverse = undefined,
		zReverse = false,
		rReverse = false,
		xDomainSort = false,
		yDomainSort = false,
		zDomainSort = false,
		rDomainSort = false,
		padding = {},
		flatData = undefined,
		custom = {},
		debug = false,
		verbose = true,
		children
	} = $props();

	/**
	 * Make this reactive
	 */
	let yReverseValue = $derived(
		typeof yReverse === 'undefined'
			? typeof (/** @type {{ bandwidth?: Function }} */ (yScale).bandwidth) === 'function'
				? false
				: true
			: yReverse
	);

	/* --------------------------------------------
	 * Keep track of whether the component has mounted
	 * This is used to emit warnings once we have measured
	 * the container object and it doesn't have proper dimensions
	 */
	let isMounted = false;
	onMount(() => {
		isMounted = true;
	});

	/* --------------------------------------------
	 * Preserve a copy of our passed in settings before we modify them
	 * Return this to the user's context so they can reference things if need be
	 * Add the active keys since those aren't on our settings object.
	 * This is mostly an escape-hatch
	 */
	/** @type {ConfigState} */
	let config = $state({});

	(() => {
		if (x) config.x = x;
		if (y) config.y = y;
		if (z) config.z = z;
		if (r) config.r = r;
		if (xDomain) config.xDomain = xDomain;
		if (yDomain) config.yDomain = yDomain;
		if (zDomain) config.zDomain = zDomain;
		if (rDomain) config.rDomain = rDomain;
		if (xRange) config.xRange = xRange;
		if (yRange) config.yRange = yRange;
		if (zRange) config.zRange = zRange;
		if (rRange) config.rRange = rRange;
	})();

	$effect.pre(() => {
		if (x) config.x = x;
	});
	$effect.pre(() => {
		if (y) config.y = y;
	});
	$effect.pre(() => {
		if (z) config.z = z;
	});
	$effect.pre(() => {
		if (r) config.r = r;
	});
	$effect.pre(() => {
		if (xDomain) config.xDomain = xDomain;
	});
	$effect.pre(() => {
		if (yDomain) config.yDomain = yDomain;
	});
	$effect.pre(() => {
		if (zDomain) config.zDomain = zDomain;
	});
	$effect.pre(() => {
		if (rDomain) config.rDomain = rDomain;
	});
	$effect.pre(() => {
		if (xRange) config.xRange = xRange;
	});
	$effect.pre(() => {
		if (yRange) config.yRange = yRange;
	});
	$effect.pre(() => {
		if (zRange) config.zRange = zRange;
	});
	$effect.pre(() => {
		if (rRange) config.rRange = rRange;
	});

	/* --------------------------------------------
	 * Make state versions of each parameter
	 * Prefix these with `_` to keep things organized
	 */
	/** @param {AccessorInput} accessor */
	const toAccessor = accessor => makeAccessor(/** @type {any} */ (accessor));

	let _percentRange = $state(percentRange);
	let _containerWidth = $state(containerWidth);
	let _containerHeight = $state(containerHeight);
	let _data = $state(data);
	let _flatData = $state(flatData || data);
	let _padding = $state(padding);
	let _x = $state(toAccessor(x));
	let _y = $state(toAccessor(y));
	let _z = $state(toAccessor(z));
	let _r = $state(toAccessor(r));
	/** @type {DomainInput} */
	let _xDomain = $state(xDomain);
	/** @type {DomainInput} */
	let _yDomain = $state(yDomain);
	/** @type {DomainInput} */
	let _zDomain = $state(zDomain);
	/** @type {DomainInput} */
	let _rDomain = $state(rDomain);
	let _xNice = $state(xNice);
	let _yNice = $state(yNice);
	let _zNice = $state(zNice);
	let _rNice = $state(rNice);
	let _xReverse = $state(xReverse);
	let _yReverse = $state(yReverseValue);
	let _zReverse = $state(zReverse);
	let _rReverse = $state(rReverse);
	/** @type {ScalePaddingInput} */
	let _xPadding = $state(xPadding);
	/** @type {ScalePaddingInput} */
	let _yPadding = $state(yPadding);
	/** @type {ScalePaddingInput} */
	let _zPadding = $state(zPadding);
	/** @type {ScalePaddingInput} */
	let _rPadding = $state(rPadding);
	/** @type {RangeInput} */
	let _xRange = $state(xRange);
	/** @type {RangeInput} */
	let _yRange = $state(yRange);
	/** @type {RangeInput} */
	let _zRange = $state(zRange);
	/** @type {RangeInput} */
	let _rRange = $state(rRange);
	let _xScale = $state(xScale);
	let _yScale = $state(yScale);
	let _zScale = $state(zScale);
	let _rScale = $state(rScale);
	let _xDomainSort = $state(xDomainSort);
	let _yDomainSort = $state(yDomainSort);
	let _zDomainSort = $state(zDomainSort);
	let _rDomainSort = $state(rDomainSort);
	let _config = $state(config);
	let _custom = $state(custom);

	$effect.pre(() => {
		_percentRange = percentRange;
	});
	$effect.pre(() => {
		_containerWidth = containerWidth;
	});
	$effect.pre(() => {
		_containerHeight = containerHeight;
	});
	$effect.pre(() => {
		_data = data;
	});
	$effect.pre(() => {
		_flatData = flatData || data;
	});
	$effect.pre(() => {
		_padding = padding;
	});
	$effect.pre(() => {
		_x = toAccessor(x);
	});
	$effect.pre(() => {
		_y = toAccessor(y);
	});
	$effect.pre(() => {
		_z = toAccessor(z);
	});
	$effect.pre(() => {
		_r = toAccessor(r);
	});
	$effect.pre(() => {
		_xDomain = xDomain;
	});
	$effect.pre(() => {
		_yDomain = yDomain;
	});
	$effect.pre(() => {
		_zDomain = zDomain;
	});
	$effect.pre(() => {
		_rDomain = rDomain;
	});
	$effect.pre(() => {
		_xNice = xNice;
	});
	$effect.pre(() => {
		_yNice = yNice;
	});
	$effect.pre(() => {
		_zNice = zNice;
	});
	$effect.pre(() => {
		_rNice = rNice;
	});
	$effect.pre(() => {
		_xReverse = xReverse;
	});
	$effect.pre(() => {
		_yReverse = yReverseValue;
	});
	$effect.pre(() => {
		_zReverse = zReverse;
	});
	$effect.pre(() => {
		_rReverse = rReverse;
	});
	$effect.pre(() => {
		_xPadding = xPadding;
	});
	$effect.pre(() => {
		_yPadding = yPadding;
	});
	$effect.pre(() => {
		_zPadding = zPadding;
	});
	$effect.pre(() => {
		_rPadding = rPadding;
	});
	$effect.pre(() => {
		_xRange = xRange;
	});
	$effect.pre(() => {
		_yRange = yRange;
	});
	$effect.pre(() => {
		_zRange = zRange;
	});
	$effect.pre(() => {
		_rRange = rRange;
	});
	$effect.pre(() => {
		_xScale = xScale;
	});
	$effect.pre(() => {
		_yScale = yScale;
	});
	$effect.pre(() => {
		_zScale = zScale;
	});
	$effect.pre(() => {
		_rScale = rScale;
	});
	$effect.pre(() => {
		_custom = custom;
	});
	$effect.pre(() => {
		_config = config;
	});

	/* --------------------------------------------
	 * Create derived values
	 * Suffix these with `_d`
	 */
	let activeGetters_d = $derived.by(() => {
		const obj = {};
		if (_x) {
			obj.x = _x;
		}
		if (_y) {
			obj.y = _y;
		}
		if (_z) {
			obj.z = _z;
		}
		if (_r) {
			obj.r = _r;
		}
		return obj;
	});

	let padding_d = $derived.by(() => {
		const defaultPadding = { top: 0, right: 0, bottom: 0, left: 0 };
		return Object.assign(defaultPadding, _padding);
	});

	let box_d = $derived.by(() => {
		const b = {};
		b.top = padding_d.top;
		b.right = _containerWidth - padding_d.right;
		b.bottom = _containerHeight - padding_d.bottom;
		b.left = padding_d.left;
		b.width = b.right - b.left;
		b.height = b.bottom - b.top;
		if (verbose === true) {
			if (b.width <= 0 && isMounted === true) {
				console.warn(
					'[LayerCake] Target div has zero or negative width. Did you forget to set an explicit width in CSS on the container?'
				);
			}
			if (b.height <= 0 && isMounted === true) {
				console.warn(
					'[LayerCake] Target div has zero or negative height. Did you forget to set an explicit height in CSS on the container?'
				);
			}
		}
		return b;
	});

	let width_d = $derived(box_d.width);
	let height_d = $derived(box_d.height);

	/* --------------------------------------------
	 * Calculate extents by taking the extent of the data
	 * and filling that in with anything set by the user
	 * Note that this is different from an "extent" passed
	 * in as a domain, which can be a partial domain
	 */
	let extents_d = $derived.by(() => {
		const scaleLookup = {
			x: { scale: _xScale, sort: _xDomainSort },
			y: { scale: _yScale, sort: _yDomainSort },
			r: { scale: _rScale, sort: _rDomainSort },
			z: { scale: _zScale, sort: _zDomainSort }
		};

		/**
		 * Skip any extents that the user already set a min and max for
		 */
		const extents = Object.fromEntries(
			[
				['x', getCompleteDomain(_xDomain)],
				['y', getCompleteDomain(_yDomain)],
				['z', getCompleteDomain(_zDomain)],
				['r', getCompleteDomain(_rDomain)]
			].filter(([_, v]) => v !== false)
		);

		const getters = filterObject(activeGetters_d, extents);
		const activeScales = Object.fromEntries(
			Object.keys(getters).map(k => {
				const key = /** @type {'x'|'y'|'z'|'r'} */ (k);
				return [key, scaleLookup[key]];
			})
		);

		if (Object.keys(getters).length > 0) {
			const calculatedExtents = calcScaleExtents(_flatData, getters, activeScales);
			return { ...calculatedExtents, ...extents };
		} else {
			return extents;
		}
	});

	const xDomainCalc = calcDomain('x');
	const yDomainCalc = calcDomain('y');
	const zDomainCalc = calcDomain('z');
	const rDomainCalc = calcDomain('r');

	let xDomain_d = $derived(xDomainCalc([extents_d, _xDomain]));
	let yDomain_d = $derived(yDomainCalc([extents_d, _yDomain]));
	let zDomain_d = $derived(zDomainCalc([extents_d, _zDomain]));
	let rDomain_d = $derived(rDomainCalc([extents_d, _rDomain]));

	const xScaleCreator = createScale('x');
	const yScaleCreator = createScale('y');
	const zScaleCreator = createScale('z');
	const rScaleCreator = createScale('r');

	let xScale_d = $derived(
		xScaleCreator([
			_xScale,
			extents_d,
			xDomain_d,
			_xPadding,
			_xNice,
			_xReverse,
			width_d,
			height_d,
			_xRange,
			_percentRange
		])
	);
	let xGet_d = $derived(createGetter([_x, xScale_d]));

	let yScale_d = $derived(
		yScaleCreator([
			_yScale,
			extents_d,
			yDomain_d,
			_yPadding,
			_yNice,
			_yReverse,
			width_d,
			height_d,
			_yRange,
			_percentRange
		])
	);
	let yGet_d = $derived(createGetter([_y, yScale_d]));

	let zScale_d = $derived(
		zScaleCreator([
			_zScale,
			extents_d,
			zDomain_d,
			_zPadding,
			_zNice,
			_zReverse,
			width_d,
			height_d,
			_zRange,
			_percentRange
		])
	);
	let zGet_d = $derived(createGetter([_z, zScale_d]));

	let rScale_d = $derived(
		rScaleCreator([
			_rScale,
			extents_d,
			rDomain_d,
			_rPadding,
			_rNice,
			_rReverse,
			width_d,
			height_d,
			_rRange,
			_percentRange
		])
	);
	let rGet_d = $derived(createGetter([_r, rScale_d]));

	// Create new _Domains in case we ran `.nice()` over our domain on scale initialization
	let xDomain_d_possibly_nice = $derived(xScale_d.domain());
	let yDomain_d_possibly_nice = $derived(yScale_d.domain());
	let zDomain_d_possibly_nice = $derived(zScale_d.domain());
	let rDomain_d_possibly_nice = $derived(rScale_d.domain());

	let xRange_d = $derived(getRange([xScale_d]));
	let yRange_d = $derived(getRange([yScale_d]));
	let zRange_d = $derived(getRange([zScale_d]));
	let rRange_d = $derived(getRange([rScale_d]));

	let aspectRatio_d = $derived(width_d / height_d);

	/**
	 * @template T
	 * @typedef {() => T} ContextGetter
	 */

	/**
	 * @template T
	 * @typedef {(value: T) => void} ContextSetter
	 */

	/**
	 * @template T
	 * @param {ContextGetter<T>} getter
	 */
	const storeReadable = getter => toStore(getter);

	/**
	 * @template T
	 * @param {ContextGetter<T>} getter
	 * @param {ContextSetter<T>} setter
	 */
	const storeWritable = (getter, setter) => toStore(getter, setter);

	const legacyContext = {
		activeGetters: storeReadable(() => activeGetters_d),
		width: storeReadable(() => width_d),
		height: storeReadable(() => height_d),
		percentRange: storeWritable(
			() => _percentRange,
			value => {
				_percentRange = value;
			}
		),
		aspectRatio: storeReadable(() => aspectRatio_d),
		containerWidth: storeWritable(
			() => _containerWidth,
			value => {
				_containerWidth = value;
			}
		),
		containerHeight: storeWritable(
			() => _containerHeight,
			value => {
				_containerHeight = value;
			}
		),
		x: storeWritable(
			() => _x,
			value => {
				_x = value;
			}
		),
		y: storeWritable(
			() => _y,
			value => {
				_y = value;
			}
		),
		z: storeWritable(
			() => _z,
			value => {
				_z = value;
			}
		),
		r: storeWritable(
			() => _r,
			value => {
				_r = value;
			}
		),
		custom: storeWritable(
			() => _custom,
			value => {
				_custom = value;
			}
		),
		data: storeWritable(
			() => _data,
			value => {
				_data = value;
			}
		),
		xNice: storeWritable(
			() => _xNice,
			value => {
				_xNice = value;
			}
		),
		yNice: storeWritable(
			() => _yNice,
			value => {
				_yNice = value;
			}
		),
		zNice: storeWritable(
			() => _zNice,
			value => {
				_zNice = value;
			}
		),
		rNice: storeWritable(
			() => _rNice,
			value => {
				_rNice = value;
			}
		),
		xDomainSort: storeWritable(
			() => _xDomainSort,
			value => {
				_xDomainSort = value;
			}
		),
		yDomainSort: storeWritable(
			() => _yDomainSort,
			value => {
				_yDomainSort = value;
			}
		),
		zDomainSort: storeWritable(
			() => _zDomainSort,
			value => {
				_zDomainSort = value;
			}
		),
		rDomainSort: storeWritable(
			() => _rDomainSort,
			value => {
				_rDomainSort = value;
			}
		),
		xReverse: storeWritable(
			() => _xReverse,
			value => {
				_xReverse = value;
			}
		),
		yReverse: storeWritable(
			() => _yReverse,
			value => {
				_yReverse = value;
			}
		),
		zReverse: storeWritable(
			() => _zReverse,
			value => {
				_zReverse = value;
			}
		),
		rReverse: storeWritable(
			() => _rReverse,
			value => {
				_rReverse = value;
			}
		),
		xPadding: storeWritable(
			() => _xPadding,
			value => {
				_xPadding = value;
			}
		),
		yPadding: storeWritable(
			() => _yPadding,
			value => {
				_yPadding = value;
			}
		),
		zPadding: storeWritable(
			() => _zPadding,
			value => {
				_zPadding = value;
			}
		),
		rPadding: storeWritable(
			() => _rPadding,
			value => {
				_rPadding = value;
			}
		),
		padding: storeReadable(() => padding_d),
		flatData: storeWritable(
			() => _flatData,
			value => {
				_flatData = value;
			}
		),
		extents: storeReadable(() => extents_d),
		xDomain: storeReadable(() => xDomain_d_possibly_nice),
		yDomain: storeReadable(() => yDomain_d_possibly_nice),
		zDomain: storeReadable(() => zDomain_d_possibly_nice),
		rDomain: storeReadable(() => rDomain_d_possibly_nice),
		xRange: storeReadable(() => xRange_d),
		yRange: storeReadable(() => yRange_d),
		zRange: storeReadable(() => zRange_d),
		rRange: storeReadable(() => rRange_d),
		config: storeWritable(
			() => _config,
			value => {
				_config = value;
			}
		),
		xScale: storeReadable(() => xScale_d),
		xGet: storeReadable(() => xGet_d),
		yScale: storeReadable(() => yScale_d),
		yGet: storeReadable(() => yGet_d),
		zScale: storeReadable(() => zScale_d),
		zGet: storeReadable(() => zGet_d),
		rScale: storeReadable(() => rScale_d),
		rGet: storeReadable(() => rGet_d)
	};

	setContext(LAYERCAKE_CONTEXT_KEY, legacyContext);

	/**
	 * @template T
	 * @param {ContextGetter<T>} getter
	 * @param {ContextSetter<T>} [setter]
	 * @returns {PropertyDescriptor}
	 */
	function createRuneDescriptor(getter, setter) {
		/** @type {PropertyDescriptor} */
		const descriptor = {
			enumerable: true,
			get: getter
		};
		if (setter) {
			descriptor.set = setter;
		}
		return descriptor;
	}

	const layerCakeRunesContext = {};
	Object.defineProperties(layerCakeRunesContext, {
		activeGetters: createRuneDescriptor(() => activeGetters_d),
		width: createRuneDescriptor(() => width_d),
		height: createRuneDescriptor(() => height_d),
		percentRange: createRuneDescriptor(
			() => _percentRange,
			value => {
				_percentRange = value;
			}
		),
		aspectRatio: createRuneDescriptor(() => aspectRatio_d),
		containerWidth: createRuneDescriptor(
			() => _containerWidth,
			value => {
				_containerWidth = value;
			}
		),
		containerHeight: createRuneDescriptor(
			() => _containerHeight,
			value => {
				_containerHeight = value;
			}
		),
		x: createRuneDescriptor(
			() => _x,
			value => {
				_x = value;
			}
		),
		y: createRuneDescriptor(
			() => _y,
			value => {
				_y = value;
			}
		),
		z: createRuneDescriptor(
			() => _z,
			value => {
				_z = value;
			}
		),
		r: createRuneDescriptor(
			() => _r,
			value => {
				_r = value;
			}
		),
		custom: createRuneDescriptor(
			() => _custom,
			value => {
				_custom = value;
			}
		),
		data: createRuneDescriptor(
			() => _data,
			value => {
				_data = value;
			}
		),
		xNice: createRuneDescriptor(
			() => _xNice,
			value => {
				_xNice = value;
			}
		),
		yNice: createRuneDescriptor(
			() => _yNice,
			value => {
				_yNice = value;
			}
		),
		zNice: createRuneDescriptor(
			() => _zNice,
			value => {
				_zNice = value;
			}
		),
		rNice: createRuneDescriptor(
			() => _rNice,
			value => {
				_rNice = value;
			}
		),
		xDomainSort: createRuneDescriptor(
			() => _xDomainSort,
			value => {
				_xDomainSort = value;
			}
		),
		yDomainSort: createRuneDescriptor(
			() => _yDomainSort,
			value => {
				_yDomainSort = value;
			}
		),
		zDomainSort: createRuneDescriptor(
			() => _zDomainSort,
			value => {
				_zDomainSort = value;
			}
		),
		rDomainSort: createRuneDescriptor(
			() => _rDomainSort,
			value => {
				_rDomainSort = value;
			}
		),
		xReverse: createRuneDescriptor(
			() => _xReverse,
			value => {
				_xReverse = value;
			}
		),
		yReverse: createRuneDescriptor(
			() => _yReverse,
			value => {
				_yReverse = value;
			}
		),
		zReverse: createRuneDescriptor(
			() => _zReverse,
			value => {
				_zReverse = value;
			}
		),
		rReverse: createRuneDescriptor(
			() => _rReverse,
			value => {
				_rReverse = value;
			}
		),
		xPadding: createRuneDescriptor(
			() => _xPadding,
			value => {
				_xPadding = value;
			}
		),
		yPadding: createRuneDescriptor(
			() => _yPadding,
			value => {
				_yPadding = value;
			}
		),
		zPadding: createRuneDescriptor(
			() => _zPadding,
			value => {
				_zPadding = value;
			}
		),
		rPadding: createRuneDescriptor(
			() => _rPadding,
			value => {
				_rPadding = value;
			}
		),
		padding: createRuneDescriptor(() => padding_d),
		flatData: createRuneDescriptor(
			() => _flatData,
			value => {
				_flatData = value;
			}
		),
		extents: createRuneDescriptor(() => extents_d),
		xDomain: createRuneDescriptor(() => xDomain_d_possibly_nice),
		yDomain: createRuneDescriptor(() => yDomain_d_possibly_nice),
		zDomain: createRuneDescriptor(() => zDomain_d_possibly_nice),
		rDomain: createRuneDescriptor(() => rDomain_d_possibly_nice),
		xRange: createRuneDescriptor(() => xRange_d),
		yRange: createRuneDescriptor(() => yRange_d),
		zRange: createRuneDescriptor(() => zRange_d),
		rRange: createRuneDescriptor(() => rRange_d),
		config: createRuneDescriptor(
			() => _config,
			value => {
				_config = value;
			}
		),
		xScale: createRuneDescriptor(() => xScale_d),
		xGet: createRuneDescriptor(() => xGet_d),
		yScale: createRuneDescriptor(() => yScale_d),
		yGet: createRuneDescriptor(() => yGet_d),
		zScale: createRuneDescriptor(() => zScale_d),
		zGet: createRuneDescriptor(() => zGet_d),
		rScale: createRuneDescriptor(() => rScale_d),
		rGet: createRuneDescriptor(() => rGet_d)
	});
	setLayerCakeRunesContext(layerCakeRunesContext);

	$effect.pre(() => {
		if (box_d && debug === true && (ssr === true || typeof window !== 'undefined')) {
			// Call this as a debounce so that it doesn't get called multiple times as these vars get filled in
			printDebug_debounced({
				data: _data,
				flatData: typeof flatData !== 'undefined' ? _flatData : null,
				boundingBox: box_d,
				activeGetters: activeGetters_d,
				x: config.x,
				y: config.y,
				z: config.z,
				r: config.r,
				xScale: xScale_d,
				yScale: yScale_d,
				zScale: zScale_d,
				rScale: rScale_d
			});
		}
	});
</script>

{#if ssr === true || typeof window !== 'undefined'}
	<div
		bind:this={element}
		class="layercake-container"
		style:position
		style:top={position === 'absolute' ? '0' : null}
		style:right={position === 'absolute' ? '0' : null}
		style:bottom={position === 'absolute' ? '0' : null}
		style:left={position === 'absolute' ? '0' : null}
		style:pointer-events={pointerEvents === false ? 'none' : null}
		bind:clientWidth={containerWidth}
		bind:clientHeight={containerHeight}
	>
		{@render children?.({
			element,
			width: width_d,
			height: height_d,
			aspectRatio: aspectRatio_d,
			containerWidth: _containerWidth,
			containerHeight: _containerHeight,
			activeGetters: activeGetters_d,
			percentRange: _percentRange,
			x: _x,
			y: _y,
			z: _z,
			r: _r,
			custom: _custom,
			data: _data,
			xNice: _xNice,
			yNice: _yNice,
			zNice: _zNice,
			rNice: _rNice,
			xDomainSort: _xDomainSort,
			yDomainSort: _yDomainSort,
			zDomainSort: _zDomainSort,
			rDomainSort: _rDomainSort,
			xReverse: _xReverse,
			yReverse: _yReverse,
			zReverse: _zReverse,
			rReverse: _rReverse,
			xPadding: _xPadding,
			yPadding: _yPadding,
			zPadding: _zPadding,
			rPadding: _rPadding,
			padding: padding_d,
			flatData: _flatData,
			extents: extents_d,
			xDomain: xDomain_d,
			yDomain: yDomain_d,
			zDomain: zDomain_d,
			rDomain: rDomain_d,
			xRange: xRange_d,
			yRange: yRange_d,
			zRange: zRange_d,
			rRange: rRange_d,
			config: _config,
			xScale: xScale_d,
			xGet: xGet_d,
			yScale: yScale_d,
			yGet: yGet_d,
			zScale: zScale_d,
			zGet: zGet_d,
			rScale: rScale_d,
			rGet: rGet_d
		})}
	</div>
{/if}

<style>
	.layercake-container,
	.layercake-container :global(*) {
		box-sizing: border-box;
	}
	.layercake-container {
		width: 100%;
		height: 100%;
	}
</style>
