// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { parseGoogleMapsInput as parse, googleMapsEmbedUrl, googleMapsOpenUrl } from '../src/googleLinks';
import { GoogleMapsFrame } from '../src/GoogleMapsFrame';

it('rejects unsafe URLs, deceptive hosts, ports and non-map paths', () => {
  for (const input of ['http://google.com/maps', 'javascript:alert(1)', '//google.com/maps',
    'https://google.com.evil.test/maps', 'https://evil.google.com/maps', 'https://google.com/search?q=maps',
    'https://google.com/maps-evil', 'https://user@google.com/maps', 'https://google.com:444/maps',
    'https://maps.app.goo.gl/abc/evil', 'https://goo.gl/other/abc', 'https://google.com\\@evil.test/maps',
    '<script>alert(1)</script>', '<iframe src="https://evil.test/maps"></iframe>',
    '<iframe src="https://google.com/maps/embed?pb=x"></iframe><script>alert(1)</script>',
    '<iframe src="https://google.com/maps/embed?pb=x" src="https://evil.test"></iframe>']) {
    expect(parse(input), input).toBeNull();
  }
});
it('preserves exact original normal links and unresolved short links without fetching', () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  try {
    for (const url of ['https://maps.app.goo.gl/AbC123?g_st=ic', 'https://goo.gl/maps/AbC123']) {
      expect(parse(url)).toEqual({ url, coordinateSource: 'none' });
      expect(googleMapsOpenUrl({ lat: 1, lng: 2, googleMapsUrl: url })).toBe(url);
    }
    const url = 'https://www.google.com/maps/place/Somewhere/@1,2,14z/data=!3d11.123456789!4d76.987654321?entry=ttu';
    expect(parse(url)).toMatchObject({ latitude: 11.123456789, longitude: 76.987654321, coordinateSource: 'exact' });
    expect(googleMapsOpenUrl({ lat: 0, lng: 0, googleMapsUrl: url })).toBe(url);
    expect(fetch).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});
it('separates camera centers from selected coordinates and checks world bounds', () => {
  expect(parse('https://google.com/maps/@11,76,12z')).toMatchObject({ latitude: 11, longitude: 76, coordinateSource: 'view-center' });
  for (const key of ['q', 'query']) {
    expect(parse(`https://google.com/maps?${key}=-90,180`)).toMatchObject({ latitude: -90, longitude: 180, coordinateSource: 'exact' });
    for (const value of ['91,0', '0,-181']) expect(parse(`https://google.com/maps?${key}=${value}`)).toBeNull();
  }
  expect(parse('https://google.com/maps/@91,0,12z')).toBeNull();
  expect(parse('https://google.com/maps/place/x/data=!3d0!4d181')).toBeNull();
  expect(parse('https://google.com/maps?q=Coffee')).toEqual({ url: 'https://google.com/maps?q=Coffee', coordinateSource: 'none' });
});
it('extracts only iframe src and treats pb as opaque', () => {
  const embed = 'https://www.google.com/maps/embed?pb=!1m18!3d11!4d76&mode=place';
  const html = `<iframe width="600" src="${embed.replace('&', '&amp;')}" onload="alert(1)" allowfullscreen></iframe>`;
  expect(parse(html)).toEqual({ url: embed, embedUrl: embed, coordinateSource: 'none' });
  expect(googleMapsEmbedUrl({ lat: 1, lng: 2, googleMapsEmbedUrl: html })).toBe(embed);
  expect(googleMapsOpenUrl({ lat: 1, lng: 2, googleMapsUrl: embed })).toBe('https://www.google.com/maps/search/?api=1&query=1,2');
  expect(googleMapsEmbedUrl({ lat: 11.123456789, lng: 76, googleMapsEmbedUrl: 'https://evil.test' })).toBe('https://maps.google.com/maps?q=11.123456789,76&z=16&output=embed');
  expect(() => googleMapsEmbedUrl({ lat: NaN, lng: 0 })).toThrow(RangeError);
});
it('switches the iframe and original external link through actual stop buttons', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  const root = createRoot(host);
  const points = [
    { lat: 1, lng: 2, label: 'First', googleMapsUrl: 'https://maps.app.goo.gl/First' },
    { lat: 3, lng: 4, label: 'Second', googleMapsUrl: 'https://goo.gl/maps/Second' },
  ];
  try {
    await act(async () => root.render(React.createElement(GoogleMapsFrame, { points })));
    expect(host.querySelector('iframe')?.title).toBe('Google Maps preview');
    expect(host.querySelector('iframe')?.style.height).toBe('260px');
    expect(host.querySelector('a')?.getAttribute('href')).toBe(points[0]!.googleMapsUrl);
    await act(async () => host.querySelectorAll('button')[1]!.click());
    expect(host.querySelector('iframe')?.getAttribute('src')).toBe(googleMapsEmbedUrl(points[1]!));
    expect(host.querySelector('a')?.getAttribute('href')).toBe(points[1]!.googleMapsUrl);
    expect(host.querySelector('a')?.rel).toBe('noopener noreferrer');
    expect(host.querySelectorAll('button')[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(host.textContent).toContain('Read-only preview');
  } finally { await act(async () => root.unmount()); }
});

it('previews embed-only links without inventing coordinates and leaves short links external', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); const root = createRoot(host);
  const embed = 'https://www.google.com/maps/embed?pb=test';
  try {
    await act(async () => root.render(React.createElement(GoogleMapsFrame, {points:[],googleMapsUrl:embed})));
    expect(host.querySelector('iframe')?.getAttribute('src')).toBe(embed);
    const short = 'https://maps.app.goo.gl/Test';
    await act(async () => root.render(React.createElement(GoogleMapsFrame, {points:[],googleMapsUrl:short})));
    expect(host.querySelector('iframe')).toBeNull();
    expect(host.querySelector('a')?.getAttribute('href')).toBe(short);
    await act(async () => root.render(React.createElement(GoogleMapsFrame, {points:[],googleMapsUrl:'https://evil.test',googleMapsEmbedUrl:'javascript:alert(1)'})));
    expect(host.querySelector('iframe')).toBeNull(); expect(host.querySelector('a')).toBeNull();
  } finally { await act(async () => root.unmount()); }
});

it('accepts copied pin coordinates and Indian Google Maps place URLs', () => {
  expect(parse('11.0168, 76.9558')).toEqual({url:'https://www.google.com/maps/search/?api=1&query=11.0168,76.9558',latitude:11.0168,longitude:76.9558,coordinateSource:'exact'});
  for (const value of ['91,76','11,181','NaN,76']) expect(parse(value)).toBeNull();
  expect(parse('https://www.google.co.in/maps/place/x/data=!3d11.0168!4d76.9558')).toMatchObject({latitude:11.0168,longitude:76.9558,coordinateSource:'exact'});
  expect(parse('https://maps.google.com/?q=loc:11.0168,76.9558')).toMatchObject({latitude:11.0168,longitude:76.9558,coordinateSource:'exact'});
  expect(parse('https://www.google.co.in.evil.test/maps?q=11,76')).toBeNull();
});
