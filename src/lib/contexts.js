import { getContext, setContext } from 'svelte';

export const LAYERCAKE_CONTEXT_KEY = 'LayerCake';
export const LAYERCAKE_RUNES_CONTEXT_KEY = 'LayerCake.runes';
export const CANVAS_CONTEXT_KEY = 'canvas';
export const CANVAS_RUNES_CONTEXT_KEY = 'canvas.runes';
export const GL_CONTEXT_KEY = 'gl';
export const GL_RUNES_CONTEXT_KEY = 'gl.runes';

/**
 * @template T
 * @param {T} context
 */
export function setLayerCakeRunesContext(context) {
	return setContext(LAYERCAKE_RUNES_CONTEXT_KEY, context);
}

/** @template T */
export function getLayerCakeRunesContext() {
	return getContext(LAYERCAKE_RUNES_CONTEXT_KEY);
}

/**
 * @template T
 * @param {T} context
 */
export function setCanvasRunesContext(context) {
	return setContext(CANVAS_RUNES_CONTEXT_KEY, context);
}

/** @template T */
export function getCanvasRunesContext() {
	return getContext(CANVAS_RUNES_CONTEXT_KEY);
}

/**
 * @template T
 * @param {T} context
 */
export function setWebGLRunesContext(context) {
	return setContext(GL_RUNES_CONTEXT_KEY, context);
}

/** @template T */
export function getWebGLRunesContext() {
	return getContext(GL_RUNES_CONTEXT_KEY);
}
