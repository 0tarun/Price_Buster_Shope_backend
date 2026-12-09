const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const categoryRoutes = require('../routes/v1/categories');

test('resolves valid category paths and rejects malformed paths', async (t) => {
  const originalFind = Category.find;
  const id = new mongoose.Types.ObjectId();
  const documents = [{
    _id: id,
    name: 'Beauty',
    slug: 'beauty',
    path: 'beauty',
    level: 1,
    parentId: null,
    isActive: true,
    image: { publicId: 'categories/beauty' },
  }];
  Category.find = () => ({
    sort() { return this; },
    lean: async () => documents,
  });

  const app = express();
  app.use('/categories', categoryRoutes);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    Category.find = originalFind;
  });

  const root = `http://127.0.0.1:${server.address().port}/categories`;
  const resolved = await fetch(`${root}/resolve?path=beauty`);
  assert.equal(resolved.status, 200);
  const body = await resolved.json();
  assert.equal(body.category.path, 'beauty');
  assert.deepEqual(body.trail.map((item) => item.path), ['beauty']);

  const traversal = await fetch(`${root}/resolve?path=..%2Fbeauty`);
  assert.equal(traversal.status, 400);
  const unknown = await fetch(`${root}/resolve?path=beauty%2Fmissing`);
  assert.equal(unknown.status, 404);
});
