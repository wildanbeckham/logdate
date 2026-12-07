import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINANCE_TYPES, MAX_UPLOAD_BYTES, PHOTO_TYPES, uploadProblem } from '../src/images.js';

const file = (name, type, size) => ({ name, type, size });

test('photos only for memories, photos or PDF for finance, 500 KB for files the browser cannot shrink', () => {
  assert.equal(uploadProblem(file('a.jpg', 'image/jpeg', 4_000_000), PHOTO_TYPES), '', 'large JPEGs are shrunk before upload');
  assert.match(uploadProblem(file('v.mp4', 'video/mp4', 1000), PHOTO_TYPES), /hanya foto/);
  assert.match(uploadProblem(file('b.pdf', 'application/pdf', 1000), PHOTO_TYPES), /hanya foto/);
  assert.equal(uploadProblem(file('b.pdf', 'application/pdf', MAX_UPLOAD_BYTES), FINANCE_TYPES), '');
  assert.match(uploadProblem(file('b.pdf', 'application/pdf', MAX_UPLOAD_BYTES + 1), FINANCE_TYPES), /maksimal 500 KB/);
  assert.match(uploadProblem(file('c.gif', 'image/gif', MAX_UPLOAD_BYTES + 1), PHOTO_TYPES), /maksimal 500 KB/);
});
