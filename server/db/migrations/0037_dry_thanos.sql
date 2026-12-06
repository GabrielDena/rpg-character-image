CREATE TABLE "tile_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tile_id" uuid NOT NULL,
	"col" integer NOT NULL,
	"row" integer NOT NULL,
	"storage_path" text NOT NULL,
	CONSTRAINT "tile_images_tile_cell_unique" UNIQUE("tile_id","col","row")
);
--> statement-breakpoint
ALTER TABLE "tile_images" ADD CONSTRAINT "tile_images_tile_id_tiles_id_fk" FOREIGN KEY ("tile_id") REFERENCES "public"."tiles"("id") ON DELETE cascade ON UPDATE no action;