# Growth backup recovery checklist

The private Growth backup is a read-only point-in-time snapshot of six allowlisted datasets. It supplements the separate booking and customer-notes exports; it is not a full database or authentication backup.

- Download the snapshot only from the authenticated owner dashboard. Store the file in protected, preferably encrypted storage; do not upload to the public repository or share publicly.
- Use the dashboard's local validation control to check structure, row counts and checksum. A matching checksum detects accidental corruption, not malicious changes by someone able to recompute it.
- Retain the matching booking and customer-notes backups plus repository commit/migration history. No account credentials, invitation tokens, subscription token digests or payment credentials are included.
- During recovery, use a separate authorized development database and dummy data first. Rebuild schema/migrations and policies, validate identity references, compare counts and test access restrictions before considering production changes.
- Do not restore or re-enable historical campaign sends automatically. Keep all campaigns paused and sending disabled. Preserve withdrawals and blocked contact permissions; require fresh consent where current consent cannot be independently verified. Reissue invitation/confirmation links securely through approved workflows rather than restoring access artifacts.
- Do not run a restore over production without verified backups, a rollback plan, explicit owner approval and a successful isolated restore rehearsal. No restore operation is included in this feature.
