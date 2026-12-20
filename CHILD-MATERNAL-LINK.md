# Optional local mother–child links

A maternal profile is an app-generated opaque shell for care coordination, not a
population group and not a clinical record. No identifying fields, dates,
assessments, measurements, free text or nutrient targets are stored in the
maternal record. More than one child may link to a profile (e.g. siblings);
a child has at most one active association. A user explicitly confirms
permission before each new link. The only retained permission metadata is a
versioned scope string. Unlinking leaves the optional shell; deleting a shell
removes its links without changing child records. This is neither identity
verification nor proof of legal consent. Use only in a trusted browser profile;
pseudonymous data are still linkable and not encrypted.

## Mount and cache
1. Copy the new `child-maternal-link.js` and `child-maternal-link-ui.js` beside
   `child-nutrition-ui.js`; add both paths and bump the release cache identity
   in the service worker. The new files have no network dependencies.
2. In the child workspace import `maternalLinkPanel` from
   `./child-maternal-link-ui.js`. Render it for an existing saved child only,
   outside the date-of-birth and assessment gating so that an unknown date does
   not prevent managing the link. Example:
   ```js
   const coordination = maternalLinkPanel({
     childId: currentChild()?.id, demo: demo || !store, language: lang(),
   });
   if (coordination) panel.append(coordination);
   ```
   Supply the exact existing language getter and function names. Leave the
   existing generic maternal planning shortcut independent.
3. The local database keeps all existing registry data at key `current` in
   object store `registry`, version 1. Maternal links use a distinct key
   `maternal-links-v1` in the same object store. Normal maternal writes validate
   the current child registry IDs and write their own key within one exclusive
   IndexedDB transaction. To physically cascade child deletion, hook the
   existing `deleteChild` transaction: after checking confirmation and child
   revision, queue `objectStore.get(MATERNAL_LINK_KEY)` in that transaction. In
   `onsuccess`, if present, validate and write
   `objectStore.put(removeMaternalChild(request.result, childId), MATERNAL_LINK_KEY)`.
   Errors abort the whole transaction, with no partial child deletion. Do not
   perform cascade as a second transaction. Reads additionally hide missing
   child IDs if a legacy build previously deleted a child without this hook.
4. Do not include the alternate key in existing child JSON backup/report,
   nutrition calculations, analytics, logs or operations. Default restore does
   not transfer maternal links between devices. There is no cloud sync.

## Verification
Run `node --test child-maternal-link-tests.mjs` from the directory containing
both files. The optional Chromium smoke uses a synthetic child, a fresh localhost
origin, and never reads production records. From the staging directory:
```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM=/path/to/chromium node child-maternal-browser-smoke.mjs
```
Set `MATERNAL_CHILD_BASE` to the absolute app directory if not using the
workspace's original review baseline. The smoke exercises standalone linking and
UI; the integrated child-delete cascade needs a separate entrypoint regression.

The integrated cascade was independently run against the Part A integration
checkout. From the workspace root, reproduce:
```sh
MATERNAL_TEST_CASCADE=1 MATERNAL_CHILD_BASE="$PWD/np-part-a/integration" \
  PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM=/path/to/chromium \
  node np-part-a/maternal/child-maternal-browser-smoke.mjs
```
The fixture proves actual removal from IndexedDB, not merely filtering,
preservation of a linked sibling, denial without deletion confirmation, and
atomic rollback of child deletion when maternal link data are invalid.
