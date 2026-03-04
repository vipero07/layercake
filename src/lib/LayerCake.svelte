<!--
	@component
	Layer Cake component
 -->
<script>
	import { setContext, onMount } from 'svelte';
	import { writable, derived as derived_store } from 'svelte/store';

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
			? typeof /** @type {{ bandwidth?: Function }} */ (yScale).bandwidth === 'function'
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
	const config = $state({});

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
	 * Make store versions of each parameter
	 * Prefix these with `_` to keep things organized
	 */
	/** @param {AccessorInput} accessor */
	const toAccessor = accessor => makeAccessor(/** @type {any} */ (accessor));

	const _percentRange = writable(percentRange);
	const _containerWidth = writable(containerWidth);
	const _containerHeight = writable(containerHeight);
	const _data = writable(data);
	const _flatData = writable(flatData || data);
	const _padding = writable(padding);
	const _x = writable(toAccessor(x));
	const _y = writable(toAccessor(y));
	const _z = writable(toAccessor(z));
	const _r = writable(toAccessor(r));
	/** @type {import('svelte/store').Writable<DomainInput>} */
	const _xDomain = writable(xDomain);
	/** @type {import('svelte/store').Writable<DomainInput>} */
	const _yDomain = writable(yDomain);
	/** @type {import('svelte/store').Writable<DomainInput>} */
	const _zDomain = writable(zDomain);
	/** @type {import('svelte/store').Writable<DomainInput>} */
	const _rDomain = writable(rDomain);
	const _xNice = writable(xNice);
	const _yNice = writable(yNice);
	const _zNice = writable(zNice);
	const _rNice = writable(rNice);
	const _xReverse = writable(xReverse);
	const _yReverse = writable(yReverseValue);
	const _zReverse = writable(zReverse);
	const _rReverse = writable(rReverse);
	/** @type {import('svelte/store').Writable<ScalePaddingInput>} */
	const _xPadding = writable(xPadding);
	/** @type {import('svelte/store').Writable<ScalePaddingInput>} */
	const _yPadding = writable(yPadding);
	/** @type {import('svelte/store').Writable<ScalePaddingInput>} */
	const _zPadding = writable(zPadding);
	/** @type {import('svelte/store').Writable<ScalePaddingInput>} */
	const _rPadding = writable(rPadding);
	/** @type {import('svelte/store').Writable<RangeInput>} */
	const _xRange = writable(xRange);
	/** @type {import('svelte/store').Writable<RangeInput>} */
	const _yRange = writable(yRange);
	/** @type {import('svelte/store').Writable<RangeInput>} */
	const _zRange = writable(zRange);
	/** @type {import('svelte/store').Writable<RangeInput>} */
	const _rRange = writable(rRange);
	const _xScale = writable(xScale);
	const _yScale = writable(yScale);
	const _zScale = writable(zScale);
	const _rScale = writable(rScale);
	const _xDomainSort = writable(xDomainSort);
	const _yDomainSort = writable(yDomainSort);
	const _zDomainSort = writable(zDomainSort);
	const _rDomainSort = writable(rDomainSort);
	const _config = writable(config);
	const _custom = writable(custom);

	$effect.pre(() => {
		$_percentRange = percentRange;
	});
	$effect.pre(() => {
		$_containerWidth = containerWidth;
	});
	$effect.pre(() => {
		$_containerHeight = containerHeight;
	});
	$effect.pre(() => {
		$_data = data;
	});
	$effect.pre(() => {
		$_flatData = flatData || data;
	});
	$effect.pre(() => {
		$_padding = padding;
	});
	$effect.pre(() => {
		$_x = toAccessor(x);
	});
	$effect.pre(() => {
		$_y = toAccessor(y);
	});
	$effect.pre(() => {
		$_z = toAccessor(z);
	});
	$effect.pre(() => {
		$_r = toAccessor(r);
	});
	$effect.pre(() => {
		$_xDomain = xDomain;
	});
	$effect.pre(() => {
		$_yDomain = yDomain;
	});
	$effect.pre(() => {
		$_zDomain = zDomain;
	});
	$effect.pre(() => {
		$_rDomain = rDomain;
	});
	$effect.pre(() => {
		$_xNice = xNice;
	});
	$effect.pre(() => {
		$_yNice = yNice;
	});
	$effect.pre(() => {
		$_zNice = zNice;
	});
	$effect.pre(() => {
		$_rNice = rNice;
	});
	$effect.pre(() => {
		$_xReverse = xReverse;
	});
	$effect.pre(() => {
		$_yReverse = yReverseValue;
	});
	$effect.pre(() => {
		$_zReverse = zReverse;
	});
	$effect.pre(() => {
		$_rReverse = rReverse;
	});
	$effect.pre(() => {
		$_xPadding = xPadding;
	});
	$effect.pre(() => {
		$_yPadding = yPadding;
	});
	$effect.pre(() => {
		$_zPadding = zPadding;
	});
	$effect.pre(() => {
		$_rPadding = rPadding;
	});
	$effect.pre(() => {
		$_xRange = xRange;
	});
	$effect.pre(() => {
		$_yRange = yRange;
	});
	$effect.pre(() => {
		$_zRange = zRange;
	});
	$effect.pre(() => {
		$_rRange = rRange;
	});
	$effect.pre(() => {
		$_xScale = xScale;
	});
	$effect.pre(() => {
		$_yScale = yScale;
	});
	$effect.pre(() => {
		$_zScale = zScale;
	});
	$effect.pre(() => {
		$_rScale = rScale;
	});
	$effect.pre(() => {
		$_custom = custom;
	});
	$effect.pre(() => {
		$_config = config;
	});

	/* --------------------------------------------
	 * Create derived values
	 * Suffix these with `_d`
	 */
	const activeGetters_d = derived_store([_x, _y, _z, _r], ([$x, $y, $z, $r]) => {
		const obj = {};
		if ($x) {
			obj.x = $x;
		}
		if ($y) {
			obj.y = $y;
		}
		if ($z) {
			obj.z = $z;
		}
		if ($r) {
			obj.r = $r;
		}
		return obj;
	});

	const padding_d = derived_store([_padding, _containerWidth, _containerHeight], ([$padding]) => {
		const defaultPadding = { top: 0, right: 0, bottom: 0, left: 0 };
		return Object.assign(defaultPadding, $padding);
	});

	const box_d = derived_store(
		[_containerWidth, _containerHeight, padding_d],
		([$containerWidth, $containerHeight, $padding]) => {
			const b = {};
			b.top = $padding.top;
			b.right = $containerWidth - $padding.right;
			b.bottom = $containerHeight - $padding.bottom;
			b.left = $padding.left;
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
		}
	);

	const width_d = derived_store([box_d], ([$box]) => {
		return $box.width;
	});

	const height_d = derived_store([box_d], ([$box]) => {
		return $box.height;
	});

	/* --------------------------------------------
	 * Calculate extents by taking the extent of the data
	 * and filling that in with anything set by the user
	 * Note that this is different from an "extent" passed
	 * in as a domain, which can be a partial domain
	 */
	const extents_d = derived_store(
		[
			_flatData,
			activeGetters_d,
			_xScale,
			_yScale,
			_rScale,
			_zScale,
			_xDomain,
			_yDomain,
			_zDomain,
			_rDomain,
			_xDomainSort,
			_yDomainSort,
			_zDomainSort,
			_rDomainSort
		],
		([
			$flatData,
			$activeGetters,
			$_xScale,
			$_yScale,
			$_rScale,
			$_zScale,
			$xDomain,
			$yDomain,
			$zDomain,
			$rDomain,
			$_xDomainSort,
			$_yDomainSort,
			$_zDomainSort,
			$_rDomainSort
		]) => {
			const scaleLookup = {
				x: { scale: $_xScale, sort: $_xDomainSort },
				y: { scale: $_yScale, sort: $_yDomainSort },
				r: { scale: $_rScale, sort: $_rDomainSort },
				z: { scale: $_zScale, sort: $_zDomainSort }
			};

			/**
			 * Skip any extents that the user already set a min and max for
			 */
			const extents = Object.fromEntries(
				[
					['x', getCompleteDomain($xDomain)],
					['y', getCompleteDomain($yDomain)],
					['z', getCompleteDomain($zDomain)],
					['r', getCompleteDomain($rDomain)]
				].filter(([_, v]) => v !== false)
			);

			const getters = filterObject($activeGetters, extents);
			const activeScales = Object.fromEntries(
				Object.keys(getters).map(k => {
					const key = /** @type {'x'|'y'|'z'|'r'} */ (k);
					return [key, scaleLookup[key]];
				})
			);

			if (Object.keys(getters).length > 0) {
				const calculatedExtents = calcScaleExtents($flatData, getters, activeScales);
				return { ...calculatedExtents, ...extents };
			} else {
				return extents;
			}
		}
	);

	const xDomain_d = derived_store([extents_d, _xDomain], calcDomain('x'));
	const yDomain_d = derived_store([extents_d, _yDomain], calcDomain('y'));
	const zDomain_d = derived_store([extents_d, _zDomain], calcDomain('z'));
	const rDomain_d = derived_store([extents_d, _rDomain], calcDomain('r'));

	const xScale_d = derived_store(
		[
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
		],
		createScale('x')
	);
	const xGet_d = derived_store([_x, xScale_d], createGetter);

	const yScale_d = derived_store(
		[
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
		],
		createScale('y')
	);
	const yGet_d = derived_store([_y, yScale_d], createGetter);

	const zScale_d = derived_store(
		[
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
		],
		createScale('z')
	);
	const zGet_d = derived_store([_z, zScale_d], createGetter);

	const rScale_d = derived_store(
		[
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
		],
		createScale('r')
	);
	const rGet_d = derived_store([_r, rScale_d], createGetter);

	// Create new _Domains in case we ran `.nice()` over our domain on scale initialization
	const xDomain_d_possibly_nice = derived_store(xScale_d, $xScale_d => $xScale_d.domain());
	const yDomain_d_possibly_nice = derived_store(yScale_d, $yScale_d => $yScale_d.domain());
	const zDomain_d_possibly_nice = derived_store(zScale_d, $zScale_d => $zScale_d.domain());
	const rDomain_d_possibly_nice = derived_store(rScale_d, $rScale_d => $rScale_d.domain());

	const xRange_d = derived_store([xScale_d], getRange);
	const yRange_d = derived_store([yScale_d], getRange);
	const zRange_d = derived_store([zScale_d], getRange);
	const rRange_d = derived_store([rScale_d], getRange);

	const aspectRatio_d = derived_store([width_d, height_d], ([$width, $height]) => {
		return $width / $height;
	});

	const context = {
		activeGetters: activeGetters_d,
		width: width_d,
		height: height_d,
		percentRange: _percentRange,
		aspectRatio: aspectRatio_d,
		containerWidth: _containerWidth,
		containerHeight: _containerHeight,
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
		xDomain: xDomain_d_possibly_nice,
		yDomain: yDomain_d_possibly_nice,
		zDomain: zDomain_d_possibly_nice,
		rDomain: rDomain_d_possibly_nice,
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
	};

	setContext('LayerCake', context);

	$effect.pre(() => {
		if ($box_d && debug === true && (ssr === true || typeof window !== 'undefined')) {
			// Call this as a debounce so that it doesn't get called multiple times as these vars get filled in
			printDebug_debounced({
				data: $_data,
				flatData: typeof flatData !== 'undefined' ? $_flatData : null,
				boundingBox: $box_d,
				activeGetters: $activeGetters_d,
				x: config.x,
				y: config.y,
				z: config.z,
				r: config.r,
				xScale: $xScale_d,
				yScale: $yScale_d,
				zScale: $zScale_d,
				rScale: $rScale_d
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
			width: $width_d,
			height: $height_d,
			aspectRatio: $aspectRatio_d,
			containerWidth: $_containerWidth,
			containerHeight: $_containerHeight,
			activeGetters: $activeGetters_d,
			percentRange: $_percentRange,
			x: $_x,
			y: $_y,
			z: $_z,
			r: $_r,
			custom: $_custom,
			data: $_data,
			xNice: $_xNice,
			yNice: $_yNice,
			zNice: $_zNice,
			rNice: $_rNice,
			xDomainSort: $_xDomainSort,
			yDomainSort: $_yDomainSort,
			zDomainSort: $_zDomainSort,
			rDomainSort: $_rDomainSort,
			xReverse: $_xReverse,
			yReverse: $_yReverse,
			zReverse: $_zReverse,
			rReverse: $_rReverse,
			xPadding: $_xPadding,
			yPadding: $_yPadding,
			zPadding: $_zPadding,
			rPadding: $_rPadding,
			padding: $padding_d,
			flatData: $_flatData,
			extents: $extents_d,
			xDomain: $xDomain_d,
			yDomain: $yDomain_d,
			zDomain: $zDomain_d,
			rDomain: $rDomain_d,
			xRange: $xRange_d,
			yRange: $yRange_d,
			zRange: $zRange_d,
			rRange: $rRange_d,
			config: $_config,
			xScale: $xScale_d,
			xGet: $xGet_d,
			yScale: $yScale_d,
			yGet: $yGet_d,
			zScale: $zScale_d,
			zGet: $zGet_d,
			rScale: $rScale_d,
			rGet: $rGet_d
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
