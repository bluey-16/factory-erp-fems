-- Empty initial migration (Phase B0)
--
-- The B0 Prisma schema intentionally contains NO business models (see
-- docs/architecture/BACKEND_PLAN_REVIEW.md §10, action 3): B0 must not
-- pre-commit the corrected inventory model or any tenancy shape while D-1,
-- D-2, D-3 remain open client decisions.
--
-- Business entities arrive in B2/B3 against reviewed schemas. This migration
-- establishes the schema-version baseline so that `prisma migrate deploy` can
-- run against a clean target database without error.

SELECT 1;
