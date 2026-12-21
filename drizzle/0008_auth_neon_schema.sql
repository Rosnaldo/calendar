-- Auth tables move from public to neon_auth, where Neon Auth keeps the users
-- added in its dashboard. On prod Neon Auth already created them (and owns
-- them), so each table is created only if missing and nothing existing there
-- is altered.
CREATE SCHEMA IF NOT EXISTS "neon_auth";
--> statement-breakpoint
DO $$
BEGIN
  IF to_regclass('neon_auth.user') IS NULL THEN
    CREATE TABLE "neon_auth"."user" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" text NOT NULL,
      "email" text NOT NULL,
      "emailVerified" boolean DEFAULT false NOT NULL,
      "image" text,
      "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "user_email_unique" UNIQUE("email")
    );
  END IF;

  IF to_regclass('neon_auth.session') IS NULL THEN
    CREATE TABLE "neon_auth"."session" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "expiresAt" timestamp with time zone NOT NULL,
      "token" text NOT NULL,
      "ipAddress" text,
      "userAgent" text,
      "userId" uuid NOT NULL,
      "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "session_token_unique" UNIQUE("token"),
      CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "neon_auth"."user"("id") ON DELETE cascade ON UPDATE no action
    );
    CREATE INDEX "session_user_idx" ON "neon_auth"."session" USING btree ("userId");
  END IF;

  IF to_regclass('neon_auth.account') IS NULL THEN
    CREATE TABLE "neon_auth"."account" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "accountId" text NOT NULL,
      "providerId" text NOT NULL,
      "userId" uuid NOT NULL,
      "accessToken" text,
      "refreshToken" text,
      "idToken" text,
      "accessTokenExpiresAt" timestamp with time zone,
      "refreshTokenExpiresAt" timestamp with time zone,
      "scope" text,
      "password" text,
      "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "neon_auth"."user"("id") ON DELETE cascade ON UPDATE no action
    );
    CREATE INDEX "account_user_idx" ON "neon_auth"."account" USING btree ("userId");
  END IF;

  IF to_regclass('neon_auth.verification') IS NULL THEN
    CREATE TABLE "neon_auth"."verification" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "identifier" text NOT NULL,
      "value" text NOT NULL,
      "expiresAt" timestamp with time zone NOT NULL,
      "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
      "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
    );
    CREATE INDEX "verification_identifier_idx" ON "neon_auth"."verification" USING btree ("identifier");
  END IF;
END $$;
--> statement-breakpoint
-- Keeps the users authorized so far (`npm run user` gave them uuid ids). Their
-- Google account is linked again by e-mail on the next login; sessions and
-- pending verifications are not kept, so everyone logs in again. A failure
-- here (such as a different column layout on prod) only skips the copy.
DO $$
BEGIN
  IF to_regclass('public.user') IS NOT NULL THEN
    INSERT INTO "neon_auth"."user" ("id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt")
    SELECT u."id"::uuid, u."name", u."email", u."email_verified", u."image", u."created_at", u."updated_at"
    FROM "public"."user" u
    WHERE u."id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND NOT EXISTS (SELECT 1 FROM "neon_auth"."user" n WHERE lower(n."email") = lower(u."email"));
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'Users not copied to neon_auth: %', SQLERRM;
END $$;
--> statement-breakpoint
DROP TABLE IF EXISTS "public"."account" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "public"."session" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "public"."verification" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "public"."user" CASCADE;
