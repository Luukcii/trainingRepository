CREATE TABLE "war_bet" (
	"movement_id" text NOT NULL,
	"user_id" text NOT NULL,
	"side" text NOT NULL,
	"amount" integer NOT NULL,
	"paid" integer DEFAULT 0 NOT NULL,
	"at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "war_bet_movement_id_user_id_pk" PRIMARY KEY("movement_id","user_id"),
	CONSTRAINT "war_bet_side" CHECK ("war_bet"."side" in ('attacker', 'defender')),
	CONSTRAINT "war_bet_amount" CHECK ("war_bet"."amount" between 1 and 250)
);
--> statement-breakpoint
CREATE TABLE "war_bet_pot" (
	"movement_id" text PRIMARY KEY NOT NULL,
	"winner" text NOT NULL,
	"pot" integer DEFAULT 0 NOT NULL,
	"store_cut" integer DEFAULT 0 NOT NULL,
	"settled_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "war_bet_pot_winner" CHECK ("war_bet_pot"."winner" in ('attacker', 'defender', 'none'))
);
--> statement-breakpoint
CREATE TABLE "war_wallet" (
	"user_id" text PRIMARY KEY NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"paid_day" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "war_wallet_gold" CHECK ("war_wallet"."gold" >= 0)
);
--> statement-breakpoint
CREATE TABLE "war_wallet_entry" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"amount" integer NOT NULL,
	"balance" integer NOT NULL,
	"reason" text NOT NULL,
	"at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "war_bet" ADD CONSTRAINT "war_bet_movement_id_war_movement_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."war_movement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_bet" ADD CONSTRAINT "war_bet_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_bet_pot" ADD CONSTRAINT "war_bet_pot_movement_id_war_movement_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."war_movement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_wallet" ADD CONSTRAINT "war_wallet_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_wallet_entry" ADD CONSTRAINT "war_wallet_entry_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "war_wallet_entry_user_idx" ON "war_wallet_entry" USING btree ("user_id","at");