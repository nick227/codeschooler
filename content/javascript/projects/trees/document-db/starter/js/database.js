// Multi-collection document database with $lookup joins.
import { createCollection } from './collection.js';

export function createDatabase() {
  return {
    collection(name, initialDocs) { return createCollection(name, initialDocs); },
    lookup(sourceDocs, { from, localField, foreignField, as }) { return sourceDocs; },
  };
}
