// The food state and its rollback copy must commit in a single IndexedDB transaction.
export const foodStateSignature = value => JSON.stringify(value ?? null);

export function writeFoodState(db, next, expected, backupKey = null) {
 if (backupKey === 'state') throw new Error('Invalid food backup key');
 return new Promise((resolve, reject) => {
  const tx = db.transaction('data', 'readwrite');
  const store = tx.objectStore('data');
  let failure;
  tx.oncomplete = () => resolve();
  tx.onabort = () => reject(failure ?? tx.error ?? new Error('Food database save was aborted'));
  const read = store.get('state');
  read.onsuccess = () => {
   try {
    const previous = read.result;
    if (foodStateSignature(previous) !== expected) {
     throw new Error('Food database changed in another tab. Reload and review your changes before saving.');
    }
    if (backupKey && previous !== undefined) store.put(previous, backupKey);
    store.put(next, 'state');
   } catch (error) {
    failure = error;
    tx.abort();
   }
  };
 });
}
