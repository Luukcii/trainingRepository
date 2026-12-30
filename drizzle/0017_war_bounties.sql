CREATE TABLE "war_bounty" (
	"id" text PRIMARY KEY NOT NULL,
	"target_id" text,
	"target_name" text NOT NULL,
	"job" text NOT NULL,
	"reward" integer NOT NULL,
	"faction" text,
	"paid_by" text NOT NULL,
	"created_by" text,
	"status" text DEFAULT 'open' NOT NULL,
	"fee" integer DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"closed_at" timestamp,
	CONSTRAINT "war_bounty_reward" CHECK ("war_bounty"."reward" >= 100),
	CONSTRAINT "war_bounty_status" CHECK ("war_bounty"."status" in ('open', 'paid', 'void')),
	CONSTRAINT "war_bounty_paid_by" CHECK ("war_bounty"."paid_by" = 'own' or ("war_bounty"."paid_by" = 'kingdom' and "war_bounty"."faction" is not null))
);
--> statement-breakpoint
CREATE TABLE "war_bounty_claim" (
	"id" text PRIMARY KEY NOT NULL,
	"bounty_id" text NOT NULL,
	"user_id" text NOT NULL,
	"proof" text NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "war_bounty_claim_status" CHECK ("war_bounty_claim"."status" in ('waiting', 'approved', 'refused', 'missed'))
);
--> statement-breakpoint
ALTER TABLE "war_bounty" ADD CONSTRAINT "war_bounty_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_bounty" ADD CONSTRAINT "war_bounty_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_bounty_claim" ADD CONSTRAINT "war_bounty_claim_bounty_id_war_bounty_id_fk" FOREIGN KEY ("bounty_id") REFERENCES "public"."war_bounty"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_bounty_claim" ADD CONSTRAINT "war_bounty_claim_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "war_bounty_status_idx" ON "war_bounty" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "war_bounty_claim_waiting_idx" ON "war_bounty_claim" USING btree ("bounty_id","user_id") WHERE "war_bounty_claim"."status" = 'waiting';--> statement-breakpoint
CREATE UNIQUE INDEX "war_bounty_claim_approved_idx" ON "war_bounty_claim" USING btree ("bounty_id") WHERE "war_bounty_claim"."status" = 'approved';--> statement-breakpoint
CREATE INDEX "war_bounty_claim_user_idx" ON "war_bounty_claim" USING btree ("user_id");