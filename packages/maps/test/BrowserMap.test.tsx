// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BrowserMap } from '../src/BrowserMap';
import { DEFAULT_CENTER, DEFAULT_STYLE_URL, isValidCoordinate, normalizePick } from '../src/coordinates';

const state = vi.hoisted(() => ({ maps: [] as any[], markers: [] as any[] }));
vi.mock('maplibre-gl', () => {
  class Map {
    handlers: Record<string, Function> = {};
    removed = false;
    source: any;
    boxZoom = { enable: vi.fn(), disable: vi.fn() };
    doubleClickZoom = this.boxZoom; dragPan = this.boxZoom; dragRotate = this.boxZoom;
    keyboard = this.boxZoom; scrollZoom = this.boxZoom; touchZoomRotate = this.boxZoom; touchPitch = this.boxZoom;
    constructor(public options: any) { state.maps.push(this); }
    on(name: string, callback: Function) { this.handlers[name] = callback; }
    loaded() { return false; }
    isStyleLoaded() { return true; }
    resize = vi.fn(); remove() { this.removed = true; }
    getSource() { return this.source; }
    addSource(_id: string, source: any) { this.source = { ...source, setData: vi.fn(data => this.source.data = data) }; }
    addLayer = vi.fn(); fitBounds = vi.fn(); jumpTo = vi.fn();
  }
  class Marker {
    position: any; removed = false; handlers: Record<string, Function> = {};
    constructor(public options: any) { state.markers.push(this); }
    setLngLat(value: any) { this.position = { lng: value[0], lat: value[1] }; return this; }
    getLngLat() { return this.position; }
    addTo() { return this; }
    setDraggable = vi.fn(() => this);
    on(name: string, callback: Function) { this.handlers[name] = callback; return this; }
    remove() { this.removed = true; }
  }
  return { Map, Marker, LngLatBounds: class { extend() { return this; } } };
});
let root: Root;
let host: HTMLDivElement;
const disconnect = vi.fn();
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  state.maps.length = 0; state.markers.length = 0;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnect; });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
async function render(props: React.ComponentProps<typeof BrowserMap> = {}) {
  await act(async () => { root.render(<BrowserMap {...props} />); });
}
async function load() { await act(async () => state.maps.at(-1).handlers.load()); }
it('exports the agreed defaults and validates GPS coordinates without rounding', () => {
  expect(DEFAULT_CENTER).toEqual([76.9558, 11.0168]);
  expect(DEFAULT_STYLE_URL).toBe('https://tiles.openfreemap.org/styles/liberty');
  expect(isValidCoordinate([180, -90])).toBe(true);
  for (const c of [[NaN, 1], [181, 0], [0, 91], [1]]) expect(isValidCoordinate(c)).toBe(false);
  expect(normalizePick(76.95581234567, 11.01681234567)).toEqual({ lng: 76.95581234567, lat: 11.01681234567 });
});
it('updates pins and route without recreating map; removes stale pins and fake geometry', async () => {
  await render({ points: [{ id: 'a', lng: 76, lat: 11 }], route: [[76, 11], [77, 12]] }); await load();
  const map = state.maps[0]; const marker = state.markers[0];
  await render({ points: [{ id: 'a', lng: 78, lat: 13 }], route: [] });
  expect(state.maps).toHaveLength(1); expect(state.markers).toHaveLength(1);
  expect(marker.position).toEqual({ lng: 78, lat: 13 });
  expect(map.source.data.features).toEqual([]);
  const fits = map.fitBounds.mock.calls.length;
  await render({ points: [{ id: 'a', lng: 78, lat: 13 }], route: [] });
  expect(map.fitBounds).toHaveBeenCalledTimes(fits);
  await render({ points: [{ id: 'invalid', lng: 999, lat: 0 }] });
  expect(marker.removed).toBe(true); expect(map.jumpTo).toHaveBeenLastCalledWith({ center: [...DEFAULT_CENTER], zoom: 12 });
});
it('uses latest callbacks, emits final exact coordinates and disables read-only picking', async () => {
  const first = vi.fn(); const next = vi.fn();
  const points = [{ id: 'a', lng: 76, lat: 11, label: '<safe>' }];
  await render({ points, interactive: true, onPick: first }); await load();
  await render({ points, interactive: true, onPick: next });
  const marker = state.markers[0];
  marker.position = { lng: 76.123456789, lat: 11.123456789 };
  marker.handlers.dragend();
  expect(next).toHaveBeenCalledExactlyOnceWith(marker.position); expect(first).not.toHaveBeenCalled();
  expect(marker.handlers.drag).toBeUndefined();
  await render({ points, interactive: false, onPick: next });
  state.maps[0].handlers.click({ lngLat: { lng: 1, lat: 2 } }); marker.handlers.dragend();
  expect(next).toHaveBeenCalledTimes(1);
});
it('retries errors and disposes observers, markers and maps', async () => {
  await render({ points: [{ id: 'a', lng: 76, lat: 11 }] }); await load();
  const old = state.maps[0];
  await act(async () => old.handlers.error());
  expect(host.textContent).toContain('Map unavailable');
  await act(async () => (host.querySelector('[role="alert"] button') as HTMLButtonElement).click());
  expect(old.removed).toBe(true); expect(state.markers[0].removed).toBe(true);
  expect(disconnect).toHaveBeenCalled(); expect(state.maps).toHaveLength(2);
  expect(state.maps[1].options.attributionControl).toEqual({ compact: false });
  await act(async () => root.unmount()); expect(state.maps[1].removed).toBe(true);
});
it('cancels a pending async import when unmounted', async () => {
  act(() => { root.render(<BrowserMap />); });
  await act(async () => root.unmount());
  expect(state.maps).toHaveLength(0);
});

it('survives StrictMode setup/cleanup replay without leaking a map', async () => {
  await act(async () => { root.render(<React.StrictMode><BrowserMap /></React.StrictMode>); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  expect(state.maps).toHaveLength(1);
  await load();
  await act(async () => root.unmount());
  expect(state.maps[0].removed).toBe(true);
});


it('allows navigation without moving saved pins and toggles picking without recreating the map', async () => {
  const points = [{ id: 'saved', lng: 76, lat: 11 }];
  await render({ points, interactive: true }); await load();
  const map = state.maps[0]; const marker = state.markers[0];
  const element = marker.options.element as HTMLButtonElement;
  const fits = map.fitBounds.mock.calls.length;
  expect(map.dragPan.enable).toHaveBeenCalled();
  expect(marker.options.draggable).toBe(false);
  expect(marker.setDraggable).toHaveBeenLastCalledWith(false);
  expect(element.disabled).toBe(true);
  expect(element.style.cursor).toBe('default');
  const pick = vi.fn();
  await render({ points, interactive: true, onPick: pick });
  expect(marker.setDraggable).toHaveBeenLastCalledWith(true);
  expect(element.disabled).toBe(false);
  expect(element.style.cursor).toBe('grab');
  const replacement = vi.fn();
  await render({ points, interactive: true, onPick: replacement });
  marker.handlers.dragend();
  expect(replacement).toHaveBeenCalledExactlyOnceWith({ lng: 76, lat: 11 });
  expect(pick).not.toHaveBeenCalled();
  await render({ points, interactive: true });
  expect(marker.setDraggable).toHaveBeenLastCalledWith(false);
  expect(element.disabled).toBe(true);
  expect(element.style.cursor).toBe('default');
  marker.handlers.dragend();
  expect(replacement).toHaveBeenCalledTimes(1);
  expect(state.maps).toHaveLength(1); expect(state.markers).toHaveLength(1);
  expect(map.fitBounds).toHaveBeenCalledTimes(fits);
});
