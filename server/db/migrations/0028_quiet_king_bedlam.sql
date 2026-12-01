ALTER TABLE "display_state" ADD COLUMN "singleton" boolean DEFAULT true NOT NULL;--> statement-breakpoint
CREATE INDEX "adventures_system_id_idx" ON "adventures" USING btree ("system_id");--> statement-breakpoint
CREATE INDEX "backgrounds_adventure_id_idx" ON "backgrounds" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "character_group_members_group_id_idx" ON "character_group_members" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "character_group_members_character_id_idx" ON "character_group_members" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "character_groups_adventure_id_idx" ON "character_groups" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "character_images_character_id_idx" ON "character_images" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "characters_adventure_id_idx" ON "characters" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "item_categories_adventure_id_idx" ON "item_categories" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "items_adventure_id_idx" ON "items" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "locations_adventure_id_idx" ON "locations" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "saved_scenes_adventure_id_idx" ON "saved_scenes" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "tracking_cards_adventure_id_idx" ON "tracking_cards" USING btree ("adventure_id");--> statement-breakpoint
ALTER TABLE "display_state" ADD CONSTRAINT "display_state_singleton_unique" UNIQUE("singleton");--> statement-breakpoint
ALTER TABLE "display_state" ADD CONSTRAINT "display_state_singleton_check" CHECK ("display_state"."singleton" = true);