ALTER TABLE "adventures" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "backgrounds" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "character_groups" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "character_images" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "item_categories" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "saved_scenes" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "tracking_cards" ADD COLUMN "deleted_at" timestamp;