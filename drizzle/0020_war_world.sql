CREATE TABLE "war_world" (
	"day" integer PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"territory_id" text,
	"starts_at" timestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	"open" boolean DEFAULT false NOT NULL,
	"wet_until" timestamp,
	"tried_at" timestamp
);
