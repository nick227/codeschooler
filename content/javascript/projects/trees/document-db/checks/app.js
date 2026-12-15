import { createCollection } from '../js/collection.js';
import { createDatabase } from '../js/database.js';
import { getByPath, matchesQuery, projectDoc } from '../js/matcher.js';

export function testMatcherOperators() {
  const doc = { _id: 'u1', name: 'Ada', age: 32, tags: ['pro', 'js'], address: { city: 'Seattle' } };
  return {
    city: getByPath(doc, 'address.city'),
    dotMatch: matchesQuery(doc, { 'address.city': 'Seattle', age: { $gte: 30, $lt: 40 } }),
    inMatch: matchesQuery(doc, { age: { $in: [20, 32] }, tags: { $contains: 'pro' } }),
    missMatch: matchesQuery(doc, { age: { $gt: 40 } }),
  };
}

export function testProjection() {
  const doc = { _id: 'u1', name: 'Ada', secret: 'xyz', role: 'engineer' };
  return {
    include: projectDoc(doc, { name: 1 }),
    includeNoId: projectDoc(doc, { _id: 0, name: 1 }),
    exclude: projectDoc(doc, { secret: 0 }),
  };
}

export function testCollectionCrudAndSort() {
  const col = createCollection('users', [
    { _id: 'u1', name: 'Ada', age: 32 },
    { _id: 'u2', name: 'Lin', age: 27 },
  ]);
  const inserted = col.insert({ name: 'Grace', age: 38 });
  let dupThrew = false;
  try { col.insert({ _id: 'u1', name: 'Dup' }); } catch { dupThrew = true; }
  col.updateOne({ _id: 'u2' }, { $set: { age: 28 } });
  const sorted = col.find({}, { sort: { age: -1 }, limit: 2, projection: { _id: 0, name: 1, age: 1 } });
  const deleted = col.deleteOne({ _id: 'u1' });
  return {
    hasAutoId: Boolean(inserted._id),
    dupThrew,
    sorted,
    deleted,
    countAfter: col.count(),
  };
}

export function testDatabaseLookup() {
  const db = createDatabase();
  db.collection('users', [
    { _id: 'u1', name: 'Ada' },
    { _id: 'u2', name: 'Grace' },
  ]);
  db.collection('orders', [
    { _id: 'o1', userId: 'u1', total: 50 },
    { _id: 'o2', userId: 'u9', total: 20 },
  ]);
  const orders = db.collection('orders').find({}, { sort: { _id: 1 } });
  const joined = db.lookup(orders, { from: 'users', localField: 'userId', foreignField: '_id', as: 'customer' });
  return {
    o1Customer: joined[0].customer[0]?.name,
    o2Count: joined[1].customer.length,
  };
}
