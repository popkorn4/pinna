-- CreateEnum
CREATE TYPE "SubscriptionSource" AS ENUM ('PAID', 'GRANDFATHERED', 'WHITELIST');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE "UserSubscription" ADD COLUMN     "isLifetime" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "source" "SubscriptionSource" NOT NULL DEFAULT 'PAID';

-- CreateTable
CREATE TABLE "CompWhitelist" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "grantedById" TEXT NOT NULL,
    "reason" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompWhitelist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompWhitelist_email_key" ON "CompWhitelist"("email");

-- CreateIndex
CREATE UNIQUE INDEX "CompWhitelist_userId_key" ON "CompWhitelist"("userId");

-- CreateIndex
CREATE INDEX "CompWhitelist_email_idx" ON "CompWhitelist"("email");

-- CreateIndex
CREATE INDEX "CompWhitelist_active_idx" ON "CompWhitelist"("active");

-- AddForeignKey
ALTER TABLE "CompWhitelist" ADD CONSTRAINT "CompWhitelist_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompWhitelist" ADD CONSTRAINT "CompWhitelist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
