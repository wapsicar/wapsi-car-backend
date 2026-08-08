# Database migrations

`001_initial_schema.sql` is the current authoritative baseline and is sufficient for a new database. Timestamped migrations document upgrades for installations created from an older baseline; do not reapply a timestamped migration when its columns and indexes already exist in the baseline.

Regenerate the baseline from the configured database with `node database/exportSchema.js` after an approved schema change. Review the resulting DDL before committing it.
