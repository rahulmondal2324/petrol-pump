ALTER TABLE "WebsiteEnquiry" ADD COLUMN "priority" TEXT NOT NULL DEFAULT 'NORMAL', ADD COLUMN "assignedTo" TEXT, ADD COLUMN "resolvedAt" TIMESTAMPTZ(3);
CREATE TABLE "AdminAudit" ("id" TEXT NOT NULL PRIMARY KEY, "outletId" TEXT NOT NULL REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "actor" TEXT NOT NULL, "module" TEXT NOT NULL, "action" TEXT NOT NULL, "recordId" TEXT, "detail" JSONB NOT NULL DEFAULT '{}', "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "AdminAudit_outletId_created_idx" ON "AdminAudit"("outletId","created");
CREATE INDEX "AdminAudit_outletId_module_created_idx" ON "AdminAudit"("outletId","module","created");
CREATE TABLE "EnquiryHistory" ("id" TEXT NOT NULL PRIMARY KEY, "enquiryId" TEXT NOT NULL REFERENCES "WebsiteEnquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "actor" TEXT NOT NULL, "oldStatus" TEXT NOT NULL, "newStatus" TEXT NOT NULL, "note" TEXT NOT NULL, "reply" TEXT, "created" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "EnquiryHistory_enquiryId_created_idx" ON "EnquiryHistory"("enquiryId","created");
CREATE TABLE "PasswordReset" ("hash" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE, "expires" TIMESTAMPTZ(3) NOT NULL);
CREATE INDEX "PasswordReset_userId_idx" ON "PasswordReset"("userId");
