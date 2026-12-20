# Child record storage and privacy / শিশুর রেকর্ড ও গোপনীয়তা
An independent versioned IndexedDB store holds random local identifiers, structured assessment observations and referral records. It never reads or updates Food Composition, Meal Planner, calendar, recipe, or stock stores. Child records, revisions, and referral statuses stay in this browser and are not transmitted. Use synthetic data on shared/demo devices. Browser storage and backup JSON are **not encrypted medical records**. Anyone who can access this browser profile or downloaded backup may access this information. Treat exact dates, even without a name, as sensitive.

খাবার পরিকল্পনার তথ্য না বদলে শিশু পুষ্টির রেকর্ড আলাদা IndexedDB-তে থাকে। নাম, ফোন, জাতীয় পরিচয়পত্র বা ঠিকানা দেবেন না। এই ব্রাউজার স্টোরেজ ও ব্যাকআপ এনক্রিপ্ট করা চিকিৎসা রেকর্ড নয়। অন্যের সঙ্গে ব্যবহার করা ডিভাইস বা ডেমোতে শুধু কৃত্রিম তথ্য ব্যবহার করুন। পরিচয়বিহীন হলেও জন্মতারিখ ও স্বাস্থ্যের তথ্য সংবেদনশীল। ব্যাকআপ ডাউনলোড ও শেয়ার করা আলাদা সিদ্ধান্ত।

## Operations
- New visits append assessments; a correction saves the prior revision. It is not a new encounter.
- Observed feeding uses only verified WHO–UNICEF questionnaire response codes; it cannot store menus, guessed observations, or free-form notes.
- Export an identifiable/pseudonymous backup only with explicit consent; the result is plain JSON. Import previews counts, validates contents and child/assessment/reassessment links, rejects duplicate identifiers without overwrite, and requires explicit consent before applying.
- Mutations use one revision-checked read/write transaction. If an earlier page revision is submitted after another tab saves, reload input and confirm before re-applying. Denied/quota-full/failed writes are not considered saved.
- Confirm deletion to remove this child's assessments, referrals and histories from the local registry. Browser-level recovery, prior downloads or copies are not erased by this action.
- Referral generation does not establish attendance, recovery or discharge. Record attendance only when explicitly confirmed by the operator, with date and destination category. Professional review status is operator-recorded, not a digital signature or authentication of a clinician.
- Storage schema deliberately excludes unrestricted narrative fields. Destination category and optional official facility code are storable; don't enter phone numbers. A facility name or verbal context can be discussed at handover without placing it in the database.
- App-local writes validate numbers and units as storage sanity tolerances; these are **not WHO plausibility or classification rules**. Clinical and population interpretation are separate layers.
- Version 1 registry and backup are bounded to 10,000 records per category and 8 MB per envelope; this local store is not suitable as a multi-site national health record system.
