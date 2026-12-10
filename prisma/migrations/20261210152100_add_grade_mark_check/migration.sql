-- Enforce the assessment mark range in the database as well as in the server action.
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_mark_range" CHECK ("mark" >= 0 AND "mark" <= 100);
