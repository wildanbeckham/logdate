import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickWallPhotos } from '../src/memory-wall.js';

test('random wall keeps each photo linked to its complete album without changing source data', () => {
  const memories = Array.from({ length: 12 }, (_, i) => ({ id: String(i), media: [{ url: `${i}.jpg`, type: 'image' }, { url: `${i}.mp4`, type: 'video' }] }));
  const before = structuredClone(memories);
  const result = pickWallPhotos(memories, () => .99);
  assert.equal(result.length, 8);
  assert.equal(new Set(result.map(photo => photo.memory.id)).size, 8);
  for (const photo of result) {
    assert.equal(photo.index, 1);
    assert.equal(photo.memory, memories.find(memory => memory.id === photo.memory.id));
    assert.equal(photo.memory.media.length, 2);
  }
  assert.deepEqual(memories, before);
  assert.deepEqual(pickWallPhotos([], () => 0), []);
  assert.deepEqual(pickWallPhotos([{ id: 'empty', media: [] }]), []);
  assert.equal(pickWallPhotos(memories.slice(0, 1), () => 0)[0].index, 0);
  assert.notDeepEqual(pickWallPhotos(memories, () => 0).map(p => p.memory.id), result.map(p => p.memory.id));
});
