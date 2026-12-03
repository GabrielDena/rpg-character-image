ALTER TABLE "display_state" ADD COLUMN "show_grid" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "display_state" ADD COLUMN "grid_columns" integer DEFAULT 20 NOT NULL;