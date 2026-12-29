CREATE TABLE "war_trick" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"faction" text NOT NULL,
	"territory_id" text,
	"movement_id" text,
	"detail" text DEFAULT '' NOT NULL,
	"tier" text,
	"gold" integer NOT NULL,
	"area" text[] DEFAULT '{}' NOT NULL,
	"caught" text[] DEFAULT '{}' NOT NULL,
	"created_by" text,
	"starts_at" timestamp DEFAULT localtimestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	CONSTRAINT "war_trick_kind" CHECK ("war_trick"."kind" in ('void', 'beast', 'plague', 'toll', 'loki', 'aegis', 'wrath', 'ward', 'sabotage', 'smuggling', 'watchtower')),
	CONSTRAINT "war_trick_target" CHECK (num_nonnulls("war_trick"."territory_id", "war_trick"."movement_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "war_trick" ADD CONSTRAINT "war_trick_territory_id_war_territory_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."war_territory"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_trick" ADD CONSTRAINT "war_trick_movement_id_war_movement_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."war_movement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_trick" ADD CONSTRAINT "war_trick_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "war_trick_place_idx" ON "war_trick" USING btree ("territory_id","kind","ends_at");