/**
 * dsh-html-artifact — host half.
 *
 * The plugin has no host-side behaviour: rendering happens entirely in the
 * browser half (exports "./client"). This module exists so the Loader has a
 * valid Cordis plugin to activate; the client-module scan keys off that Loader
 * entry to serve the browser bundle.
 */
export const name = 'dsh-html-artifact'

export function apply() {}
