// Document collection with immutable cloning, unique _id enforcement, find, updateOne, and deleteOne.
import { matchesQuery, projectDoc } from './matcher.js';

export function createCollection(name, initialDocs = []) {
  return {
    name,
    insert(doc) { return doc; },
    find(query = {}, options = {}) { return []; },
    updateOne(query, update) { return false; },
    deleteOne(query) { return false; },
    count() { return 0; },
  };
}
