CREATE TYPE "public"."character_type" AS ENUM('pc', 'npc');--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "type" SET DEFAULT 'npc'::character_type;--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "type" SET DATA TYPE character_type USING "type"::character_type;