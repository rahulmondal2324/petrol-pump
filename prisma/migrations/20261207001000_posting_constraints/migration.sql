CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Price" ADD CONSTRAINT "Price_valid_interval"
  CHECK ("until" IS NULL OR "effective" < "until");
ALTER TABLE "Price" ADD CONSTRAINT "Price_outlet_grade_nonoverlap"
  EXCLUDE USING gist ("outletId" WITH =, "productId" WITH =, tstzrange("effective", "until", '[)') WITH &&);
ALTER TABLE "Price" ADD CONSTRAINT "Price_positive" CHECK ("rate" > 0);
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_single_side"
  CHECK (("debit" > 0 AND "credit" = 0) OR ("credit" > 0 AND "debit" = 0));
ALTER TABLE "Tank" ADD CONSTRAINT "Tank_usable_capacity" CHECK ("usable" > 0 AND "usable" <= "capacity");
CREATE FUNCTION assert_balanced_journal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT COALESCE(sum("debit" - "credit"),0) FROM "JournalLine" WHERE "eventId" = NEW."eventId") <> 0 THEN
    RAISE EXCEPTION 'Unbalanced journal';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER "Journal_balanced"
AFTER INSERT OR UPDATE ON "JournalLine" DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION assert_balanced_journal();
