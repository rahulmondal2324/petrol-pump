CREATE TABLE "LoginThrottle" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "window" TIMESTAMPTZ(3) NOT NULL
);
