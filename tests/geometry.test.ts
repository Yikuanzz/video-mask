import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateContentRect, clamp, pointToUnit, resolveMaskRect } from '../src/core/geometry.ts';
import { videoIdFromUrl } from '../src/core/video.ts';

test('contain accounts for letterboxing and scaling', () => {
  const box = { left: 10, top: 20, width: 800, height: 600 };
  assert.deepEqual(calculateContentRect(box, 1920, 1080), { left: 10, top: 95, width: 800, height: 450 });
  const rect = calculateContentRect(box, 1920, 1080)!;
  assert.deepEqual(resolveMaskRect({ x: .2, y: .75, width: .6, height: .1 }, rect),
    { left: 170, top: 432.5, width: 480, height: 45 });
  assert.deepEqual(pointToUnit(410, 320, rect), { x: .5, y: .5 });
});

test('cover preserves full image coordinates outside the element', () => {
  assert.deepEqual(calculateContentRect({ left: 0, top: 0, width: 400, height: 400 }, 800, 400, 'cover'),
    { left: -200, top: 0, width: 800, height: 400 });
});

test('object position and fill work with different aspect ratios', () => {
  const box = { left: 0, top: 0, width: 400, height: 400 };
  assert.deepEqual(calculateContentRect(box, 800, 400, 'contain', 'left bottom'),
    { left: 0, top: 200, width: 400, height: 200 });
  assert.deepEqual(calculateContentRect(box, 800, 400, 'contain', '50% 25%'),
    { left: 0, top: 50, width: 400, height: 200 });
  assert.deepEqual(calculateContentRect(box, 800, 400, 'fill'), box);
  assert.equal(calculateContentRect(box, 0, 0), null);
});

test('coordinates are clamped to the image', () => {
  assert.equal(clamp(-1), 0);
  assert.equal(clamp(2), 1);
  assert.deepEqual(pointToUnit(-20, 500, { left: 0, top: 0, width: 100, height: 100 }), { x: 0, y: 1 });
});

test('Bilibili parts have stable independent keys', () => {
  assert.equal(videoIdFromUrl('https://www.bilibili.com/video/BV1ab411c7XY/?p=2&foo=1'), 'bilibili:BV1ab411c7XY:p2');
  assert.equal(videoIdFromUrl('https://www.bilibili.com/video/BV1ab411c7XY/'), 'bilibili:BV1ab411c7XY:p1');
  assert.equal(videoIdFromUrl('https://www.bilibili.com/bangumi/play/ep123'), 'bilibili:ep123');
});
