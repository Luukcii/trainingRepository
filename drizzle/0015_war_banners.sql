CREATE TABLE "war_banner" (
	"id" text PRIMARY KEY NOT NULL,
	"faction" text NOT NULL,
	"name" text NOT NULL,
	"words" text DEFAULT '' NOT NULL,
	"design" jsonb NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"territory_id" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "war_banner_territory_id_unique" UNIQUE("territory_id"),
	CONSTRAINT "war_banner_status" CHECK ("war_banner"."status" in ('waiting', 'approved', 'refused'))
);
--> statement-breakpoint
ALTER TABLE "war_banner" ADD CONSTRAINT "war_banner_territory_id_war_territory_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."war_territory"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_banner" ADD CONSTRAINT "war_banner_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "war_banner_faction_idx" ON "war_banner" USING btree ("faction","status");--> statement-breakpoint
CREATE UNIQUE INDEX "war_banner_name_idx" ON "war_banner" USING btree ("faction",lower("name")) WHERE "war_banner"."status" <> 'refused';