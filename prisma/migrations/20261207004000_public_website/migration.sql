CREATE TABLE "WebsiteEntry" (
 "id" TEXT NOT NULL PRIMARY KEY, "outletId" TEXT NOT NULL REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "kind" TEXT NOT NULL, "slug" TEXT NOT NULL, "title" TEXT NOT NULL, "body" TEXT NOT NULL, "image" TEXT,
 "published" BOOLEAN NOT NULL DEFAULT false, "sortOrder" INTEGER NOT NULL DEFAULT 0,
 "startsAt" TIMESTAMPTZ(3), "endsAt" TIMESTAMPTZ(3), "data" JSONB NOT NULL DEFAULT '{}',
 "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated" TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT "WebsiteEntry_valid_period" CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "startsAt" < "endsAt")
);
CREATE UNIQUE INDEX "WebsiteEntry_outletId_kind_slug_key" ON "WebsiteEntry"("outletId","kind","slug");
CREATE INDEX "WebsiteEntry_outletId_kind_published_idx" ON "WebsiteEntry"("outletId","kind","published");
CREATE TABLE "WebsiteEnquiry" (
 "id" TEXT NOT NULL PRIMARY KEY, "reference" TEXT NOT NULL UNIQUE, "outletId" TEXT NOT NULL REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "kind" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "phone" TEXT NOT NULL, "subject" TEXT NOT NULL, "message" TEXT NOT NULL,
 "data" JSONB NOT NULL DEFAULT '{}', "status" TEXT NOT NULL DEFAULT 'NEW', "reply" TEXT, "repliedAt" TIMESTAMPTZ(3),
 "attachmentName" TEXT, "attachmentType" TEXT, "attachment" BYTEA,
 "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "WebsiteEnquiry_outletId_kind_status_created_idx" ON "WebsiteEnquiry"("outletId","kind","status","created");
CREATE TABLE "WebsiteMedia" (
 "id" TEXT NOT NULL PRIMARY KEY, "outletId" TEXT NOT NULL REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "filename" TEXT NOT NULL, "mime" TEXT NOT NULL, "alt" TEXT NOT NULL, "content" BYTEA NOT NULL, "checksum" TEXT NOT NULL,
 "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "WebsiteMedia_outletId_checksum_key" ON "WebsiteMedia"("outletId","checksum");
CREATE TABLE "WebsiteMail" (
 "id" TEXT NOT NULL PRIMARY KEY, "enquiryId" TEXT NOT NULL REFERENCES "WebsiteEnquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "purpose" TEXT NOT NULL, "recipient" TEXT NOT NULL, "subject" TEXT NOT NULL, "body" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'QUEUED',
 "attempts" INTEGER NOT NULL DEFAULT 0, "nextAttempt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMPTZ(3)
);
CREATE INDEX "WebsiteMail_status_nextAttempt_idx" ON "WebsiteMail"("status","nextAttempt");
