ALTER TABLE "war_bet" DROP CONSTRAINT "war_bet_amount";--> statement-breakpoint
ALTER TABLE "war_bet" ADD CONSTRAINT "war_bet_amount" CHECK ("war_bet"."amount" between 1 and 500);