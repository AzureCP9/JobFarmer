ALTER TABLE "jobs"
ALTER COLUMN "seniority" SET DATA TYPE jsonb
USING CASE
    WHEN "seniority" IS NULL THEN NULL
    ELSE jsonb_build_array("seniority")
END;
