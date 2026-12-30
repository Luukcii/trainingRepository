CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" text NOT NULL,
	"verified" boolean DEFAULT true NOT NULL,
	"failed_verification_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp
);
--> statement-breakpoint
CREATE TABLE "war_approval" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"stat" text NOT NULL,
	"amount" bigint NOT NULL,
	"data" jsonb NOT NULL,
	"summary" text NOT NULL,
	"asked_by" text NOT NULL,
	"status" text NOT NULL,
	"decided_by" text,
	"created_at" timestamp DEFAULT localtimestamp NOT NULL,
	CONSTRAINT "war_approval_status" CHECK ("war_approval"."status" in ('solo', 'waiting', 'approved', 'refused'))
);
--> statement-breakpoint
CREATE TABLE "war_build" (
	"id" text PRIMARY KEY NOT NULL,
	"territory_id" text NOT NULL,
	"name" text NOT NULL,
	"line" text NOT NULL,
	"purse" text NOT NULL,
	"faction" text NOT NULL,
	"gold" integer NOT NULL,
	"stone" integer NOT NULL,
	"lumber" integer NOT NULL,
	"status" text DEFAULT 'building' NOT NULL,
	"created_by" text,
	"starts_at" timestamp DEFAULT localtimestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	CONSTRAINT "war_build_status" CHECK ("war_build"."status" in ('waiting', 'building', 'done', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "war_goods" (
	"holder" text NOT NULL,
	"good" text NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"own" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "war_goods_holder_good_pk" PRIMARY KEY("holder","good"),
	CONSTRAINT "war_goods_amount" CHECK ("war_goods"."amount" >= 0 and "war_goods"."own" between 0 and "war_goods"."amount")
);
--> statement-breakpoint
CREATE TABLE "war_order" (
	"id" text PRIMARY KEY NOT NULL,
	"shop" text NOT NULL,
	"kind" text NOT NULL,
	"faction" text,
	"purse" text NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"faith" integer DEFAULT 0 NOT NULL,
	"troops" integer DEFAULT 0 NOT NULL,
	"territory_id" text,
	"movement_id" text,
	"target_id" text,
	"detail" text DEFAULT '' NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'done' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT localtimestamp NOT NULL,
	"ends_at" timestamp,
	"closed_at" timestamp,
	CONSTRAINT "war_order_status" CHECK ("war_order"."status" in ('asked', 'quoted', 'waiting', 'done', 'refunded'))
);
--> statement-breakpoint
CREATE TABLE "war_pass" (
	"guild_id" text PRIMARY KEY NOT NULL,
	"guild_name" text NOT NULL,
	"owner_id" text,
	"customer" text,
	"subscription" text,
	"status" text DEFAULT 'none' NOT NULL,
	"paid_until" timestamp,
	"updated_at" timestamp DEFAULT localtimestamp NOT NULL,
	CONSTRAINT "war_pass_subscription_unique" UNIQUE("subscription")
);
--> statement-breakpoint
CREATE TABLE "war_price" (
	"good" text PRIMARY KEY NOT NULL,
	"stock" double precision NOT NULL,
	"drift" double precision DEFAULT 0 NOT NULL,
	"hour" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "two_factor_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "gold" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "stone" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "lumber" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "debt" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "paid_day" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "holder_id" text;--> statement-breakpoint
ALTER TABLE "war_territory" ADD COLUMN "sites" jsonb;--> statement-breakpoint
ALTER TABLE "war_wallet" ADD COLUMN "faith" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_wallet" ADD COLUMN "reputation" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "war_wallet" ADD COLUMN "best_reputation" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_build" ADD CONSTRAINT "war_build_territory_id_war_territory_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."war_territory"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_build" ADD CONSTRAINT "war_build_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_order" ADD CONSTRAINT "war_order_territory_id_war_territory_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."war_territory"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_order" ADD CONSTRAINT "war_order_movement_id_war_movement_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."war_movement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_order" ADD CONSTRAINT "war_order_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_order" ADD CONSTRAINT "war_order_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_pass" ADD CONSTRAINT "war_pass_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "two_factor_user_idx" ON "two_factor" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "two_factor_secret_idx" ON "two_factor" USING btree ("secret");--> statement-breakpoint
CREATE INDEX "war_approval_idx" ON "war_approval" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "war_build_place_idx" ON "war_build" USING btree ("territory_id","status");--> statement-breakpoint
CREATE INDEX "war_order_status_idx" ON "war_order" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "war_order_kind_idx" ON "war_order" USING btree ("kind","faction");--> statement-breakpoint
ALTER TABLE "war_territory" ADD CONSTRAINT "war_territory_holder_id_user_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_territory" ADD CONSTRAINT "war_territory_gold" CHECK ("war_territory"."gold" >= 0 and "war_territory"."debt" >= 0 and "war_territory"."stone" >= 0 and "war_territory"."lumber" >= 0);--> statement-breakpoint
ALTER TABLE "war_wallet" ADD CONSTRAINT "war_wallet_faith" CHECK ("war_wallet"."faith" >= 0 and "war_wallet"."reputation" >= 0);