// Database tables, defined in code. Drizzle turns these into SQL migrations.
// The first four are the tables Better Auth needs; rateLimit stores login-attempt counts.
// invite holds Max's sign-up links. The rest hold what members do: posts, reviews, friends, messages, profiles, blocks.
import { sql } from "drizzle-orm";
import { pgTable, text, boolean, timestamp, integer, bigint, doublePrecision, jsonb, index, uniqueIndex, primaryKey, check, customType } from "drizzle-orm/pg-core";

// Raw bytes (for pictures). Sent to Postgres in its hex form, read back into a Buffer.
const bytea = customType<{ data: Buffer; driverData: string | Uint8Array }>({
  dataType: () => "bytea",
  toDriver: (value) => "\\x" + value.toString("hex"),
  fromDriver: (value) => (typeof value === "string" ? Buffer.from(value.replace(/^\\x/, ""), "hex") : Buffer.from(value)),
});

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // "admin" opens /admin; "member" is the invite-only community; "player" is a faction-war account made through Discord
  role: text("role").notNull().default("member"),
  // Faction-war accounts: log in with their Discord username (Better Auth's username plugin owns these two).
  username: text("username").unique(),
  displayUsername: text("display_username"),
  discordId: text("discord_id").unique(), // proven by the bot: the person who ran /war join
  warFaction: text("war_faction"), // "svaroth" | "kogahara" | "valdyruus", chosen once; null until chosen
  warTitle: text("war_title"), // staff position shown on /war/staff (keys in the war site's content/war/titles.ts); set by the admin only
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false), // a code from their phone is needed to log in (Better Auth's twoFactor plugin)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Two-factor login: the secret an authenticator app shares with us, and the backup codes. Both encrypted.
export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").notNull().default(true),
    failedVerificationCount: integer("failed_verification_count").notNull().default(0),
    lockedUntil: timestamp("locked_until"),
  },
  (t) => [index("two_factor_user_idx").on(t.userId), index("two_factor_secret_idx").on(t.secret)],
);

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"), // a hash, never the real password
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// One row per invite link. We store a hash of the token, like a password: a leaked table can't be used to sign up.
export const invite = pgTable("invite", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  usedBy: text("used_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const guestbookEntry = pgTable(
  "guestbook_entry",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("guestbook_entry_created_at_idx").on(t.createdAt)],
);

// A logbook: one row per thing a member does. The admin activity box reads it, newest first.
export const activity = pgTable(
  "activity",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // e.g. "signed_in", "guestbook_post"
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("activity_created_at_idx").on(t.createdAt)],
);

// One review per member per project. approval is 0–100 (%); the database itself refuses anything else.
export const review = pgTable(
  "review",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectSlug: text("project_slug").notNull(),
    approval: integer("approval").notNull(),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("review_user_project_idx").on(t.userId, t.projectSlug),
    index("review_project_idx").on(t.projectSlug),
    check("review_approval_range", sql`${t.approval} BETWEEN 0 AND 100`),
  ],
);

// A friend request; status becomes "accepted" when the other person says yes. One row per pair.
export const friendship = pgTable(
  "friendship",
  {
    id: text("id").primaryKey(),
    requesterId: text("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    addresseeId: text("addressee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"), // "pending" | "accepted"
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("friendship_pair_idx").on(t.requesterId, t.addresseeId),
    index("friendship_addressee_idx").on(t.addresseeId),
    check("friendship_not_self", sql`${t.requesterId} <> ${t.addresseeId}`),
  ],
);

// A direct message between two members. readAt stays empty until the receiver opens the chat.
export const message = pgTable(
  "message",
  {
    id: text("id").primaryKey(),
    fromId: text("from_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toId: text("to_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    readAt: timestamp("read_at"),
  },
  (t) => [
    index("message_pair_idx").on(t.fromId, t.toId, t.createdAt),
    index("message_unread_idx").on(t.toId, t.readAt),
  ],
);

// When each member's browser last said "still here". Recent = online.
export const presence = pgTable("presence", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  lastSeenAt: timestamp("last_seen_at").notNull(),
});

// A member's uploaded picture, already re-drawn by our server as a small WebP. One per member per kind.
export const upload = pgTable(
  "upload",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "emblem" | "banner"
    data: bytea("data").notNull(),
    size: integer("size").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("upload_user_kind_idx").on(t.userId, t.kind)],
);

// Each member's player card. banner/emblem/color are keys from src/content/player-card.ts, never raw CSS.
// An uploaded picture, when set, replaces the preset banner or emblem.
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  callsign: text("callsign").notNull().default(""),
  bio: text("bio").notNull().default(""),
  banner: text("banner").notNull().default("stone"),
  emblem: text("emblem").notNull().default("shield"),
  color: text("color").notNull().default("gold"),
  emblemUploadId: text("emblem_upload_id").references(() => upload.id, { onDelete: "set null" }),
  bannerUploadId: text("banner_upload_id").references(() => upload.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// blockerId doesn't want contact with blockedId: no requests, no messages, hidden from each other.
export const block = pgTable(
  "block",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("block_pair_idx").on(t.blockerId, t.blockedId),
    index("block_blocked_idx").on(t.blockedId),
    check("block_not_self", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);

// ── Faction war ────────────────────────────────────────────────────────────────────────────────
// The live record of the war. The Discord bot writes these; the war map reads them.
// Kingdom and territory ids are the ones in the war site's src/content/war/map.ts (Luukcii/FactionWar).
// The war's code lives there now; its tables stay here because this repo owns every migration.

// One row per kingdom: its treasury and scores.
export const warFaction = pgTable("war_faction", {
  id: text("id").primaryKey(), // "svaroth" | "kogahara" | "valdyruus"
  gold: bigint("gold", { mode: "number" }).notNull().default(75000),
  troops: integer("troops").notNull().default(0),
  stone: integer("stone").notNull().default(0),
  lumber: integer("lumber").notNull().default(0),
  faith: integer("faith").notNull().default(0),
  fame: integer("fame").notNull().default(0),
  trade: bigint("trade", { mode: "number" }).notNull().default(0), // Black Market sales toward the Trade victory
  ap: integer("ap").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// One row per territory: who holds it now and what's on it.
export const warTerritory = pgTable(
  "war_territory",
  {
    id: text("id").primaryKey(),
    owner: text("owner"), // a kingdom id, or null for neutral ground
    tier: text("tier").notNull().default("town-hall"),
    troops: integer("troops").notNull().default(0),
    buildings: jsonb("buildings").$type<string[]>().notNull().default([]),
    obstacles: jsonb("obstacles").$type<string[]>().notNull().default([]),
    // The territory's own purse (30 Dec). A capital keeps its Gold in its kingdom's treasury, war_faction.gold, instead.
    gold: bigint("gold", { mode: "number" }).notNull().default(0),
    stone: integer("stone").notNull().default(0), // each territory's own pile too; a capital's is in war_faction
    lumber: integer("lumber").notNull().default(0),
    debt: integer("debt").notNull().default(0), // upkeep it owes; it makes half until this is paid
    paidDay: integer("paid_day").notNull().default(1), // the last war day whose income it got
    holderId: text("holder_id").references(() => user.id, { onDelete: "set null" }), // the player who runs it
    sites: jsonb("sites").$type<string[]>(), // resource sites; null = staff haven't written them down yet
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("war_territory_tier", sql`${t.tier} in ('town-hall', 'castle', 'fortress')`),
    check("war_territory_gold", sql`${t.gold} >= 0 and ${t.debt} >= 0 and ${t.stone} >= 0 and ${t.lumber} >= 0`),
  ],
);

// Envoys, Attacks, ambushes and raids. "secret" ones never reach the public map.
export const warMovement = pgTable(
  "war_movement",
  {
    id: text("id").primaryKey(), // short code players type in Discord, e.g. "K7Q2M"
    kind: text("kind").notNull(),
    faction: text("faction").notNull(),
    fromId: text("from_id").notNull(),
    toId: text("to_id").notNull(),
    cargo: text("cargo").notNull().default(""),
    troops: integer("troops").notNull().default(0),
    departsAt: timestamp("departs_at").notNull().defaultNow(),
    arrivesAt: timestamp("arrives_at").notNull(),
    status: text("status").notNull().default("moving"),
    secret: boolean("secret").notNull().default(false),
    createdBy: text("created_by").notNull(), // Discord user id of whoever recorded it
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("war_movement_status_idx").on(t.status),
    check("war_movement_kind", sql`${t.kind} in ('envoy', 'attack', 'ambush', 'raid')`),
    check("war_movement_status", sql`${t.status} in ('moving', 'arrived', 'won', 'lost', 'cancelled')`),
  ],
);

// The war's logbook: every change the bot records, newest first on the map.
export const warEvent = pgTable(
  "war_event",
  {
    id: text("id").primaryKey(),
    at: timestamp("at").notNull().defaultNow(),
    faction: text("faction"),
    kind: text("kind").notNull(),
    summary: text("summary").notNull(),
    actor: text("actor").notNull(), // Discord user id
    secret: boolean("secret").notNull().default(false),
  },
  (t) => [index("war_event_at_idx").on(t.at)],
);

// The noble houses: every banner made for a kingdom (29 Dec, a draft Max is still shaping). Only api/banners.py
// (Python) changes these. Houses last from war to war; "End the war" only takes their banners down.
export const warBanner = pgTable(
  "war_banner",
  {
    id: text("id").primaryKey(),
    faction: text("faction").notNull(),
    name: text("name").notNull(),
    words: text("words").notNull().default(""),
    design: jsonb("design").notNull(), // keys from content/war/banner-parts.ts, never a picture
    status: text("status").notNull().default("waiting"),
    territoryId: text("territory_id").unique().references(() => warTerritory.id, { onDelete: "set null" }), // where it flies, if anywhere
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }), // staff only: makers can hold secret titles
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("war_banner_faction_idx").on(t.faction, t.status),
    uniqueIndex("war_banner_name_idx").on(t.faction, sql`lower(${t.name})`).where(sql`${t.status} <> 'refused'`),
    check("war_banner_status", sql`${t.status} in ('waiting', 'approved', 'refused')`),
  ],
);

// Vaelith's dirty tricks: obstacles, Smuggling, Sabotage and the Store's Ward. Only api/tricks.py (Python) changes
// these. Each row belongs to a territory or an Envoy, so "End the war" clears them by itself.
export const warTrick = pgTable(
  "war_trick",
  {
    id: text("id").primaryKey(), // made by the page: a double tap sends the same one, so it is paid once
    kind: text("kind").notNull(),
    faction: text("faction").notNull(), // who bought it (or 'mercenaries'): secret to everyone but them and staff
    territoryId: text("territory_id").references(() => warTerritory.id, { onDelete: "cascade" }),
    movementId: text("movement_id").references(() => warMovement.id, { onDelete: "cascade" }),
    detail: text("detail").notNull().default(""),
    tier: text("tier"), // the territory's tier when it was cast
    gold: integer("gold").notNull(),
    area: text("area").array().notNull().default([]), // Loki's Shroud: every territory it covers
    caught: text("caught").array().notNull().default([]), // Envoys it has already slowed
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at").notNull().default(sql`localtimestamp`),
    endsAt: timestamp("ends_at").notNull(),
  },
  (t) => [
    index("war_trick_place_idx").on(t.territoryId, t.kind, t.endsAt),
    check("war_trick_kind", sql`${t.kind} in ('void', 'beast', 'plague', 'toll', 'loki', 'aegis', 'wrath', 'ward', 'sabotage', 'smuggling', 'watchtower')`),
    check("war_trick_target", sql`num_nonnulls(${t.territoryId}, ${t.movementId}) = 1`),
  ],
);

// World events (30 Dec): one row for each war day's roll, "none" too, so nobody can roll again. Only api/_world.py changes these.
// The kinds, and what each does, are in api/world.json.
export const warWorld = pgTable("war_world", {
  day: integer("day").primaryKey(),
  kind: text("kind").notNull(),
  territoryId: text("territory_id"), // empty when it's everywhere
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at").notNull(), // while it's open: the earliest it can end
  open: boolean("open").notNull().default(false), // a flood whose end nobody knows yet
  wetUntil: timestamp("wet_until"),
  triedAt: timestamp("tried_at"),
});

// Players' own Gold and the betting pot (29 Dec). Only api/bets.py (Python) changes these; they are listed here so
// "End the war" can empty them and so trainingRepository can make the migration.
export const warWallet = pgTable(
  "war_wallet",
  {
    userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
    gold: integer("gold").notNull().default(0),
    paidDay: integer("paid_day").notNull().default(1), // the last war day whose 50 Gold was paid
    faith: integer("faith").notNull().default(0), // Faith this player earned and still holds; it also counts in their kingdom's total
    reputation: integer("reputation").notNull().default(0), // Mercenaries
    bestReputation: integer("best_reputation").notNull().default(0), // a rank, once reached, is kept
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [check("war_wallet_gold", sql`${t.gold} >= 0`), check("war_wallet_faith", sql`${t.faith} >= 0 and ${t.reputation} >= 0`)],
);

// Every change to a wallet, with its reason: the receipt for each piece of Gold.
export const warWalletEntry = pgTable(
  "war_wallet_entry",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    balance: integer("balance").notNull(),
    reason: text("reason").notNull(),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [index("war_wallet_entry_user_idx").on(t.userId, t.at)],
);

// One bet per player per game.
export const warBet = pgTable(
  "war_bet",
  {
    movementId: text("movement_id").notNull().references(() => warMovement.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    side: text("side").notNull(),
    amount: integer("amount").notNull(),
    paid: integer("paid").notNull().default(0),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.movementId, t.userId] }),
    check("war_bet_side", sql`${t.side} in ('attacker', 'defender')`),
    check("war_bet_amount", sql`${t.amount} between 1 and 500`),
  ],
);

// A paid-out pot. The row is the receipt that stops a game paying twice.
export const warBetPot = pgTable(
  "war_bet_pot",
  {
    movementId: text("movement_id").primaryKey().references(() => warMovement.id, { onDelete: "cascade" }),
    winner: text("winner").notNull(),
    pot: integer("pot").notNull().default(0),
    storeCut: integer("store_cut").notNull().default(0),
    settledAt: timestamp("settled_at").notNull().defaultNow(),
  },
  (t) => [check("war_bet_pot_winner", sql`${t.winner} in ('attacker', 'defender', 'none')`)],
);

// The Bounty Board: Gold on a player's head, for a job written out by whoever posts it. The Gold leaves the poster the
// moment it goes up and waits here. All the rules are in the war site's api/bounties.py.
export const warBounty = pgTable(
  "war_bounty",
  {
    id: text("id").primaryKey(), // made by the form, so a double tap posts once
    targetId: text("target_id").references(() => user.id, { onDelete: "set null" }), // the row outlives the account, so the Gold can still go back
    targetName: text("target_name").notNull(),
    job: text("job").notNull(),
    reward: integer("reward").notNull(),
    faction: text("faction"), // the poster's kingdom, for its Trade victory; null = a Mercenary
    paidBy: text("paid_by").notNull(), // own = the poster's wallet, kingdom = that kingdom's treasury
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }), // staff only: never shown to players
    status: text("status").notNull().default("open"),
    fee: integer("fee").notNull().default(0), // what the Black Market kept
    note: text("note").notNull().default(""), // why staff voided it
    createdAt: timestamp("created_at").notNull().defaultNow(),
    closedAt: timestamp("closed_at"),
  },
  (t) => [
    check("war_bounty_reward", sql`${t.reward} >= 100`),
    check("war_bounty_status", sql`${t.status} in ('open', 'paid', 'void')`),
    check("war_bounty_paid_by", sql`${t.paidBy} = 'own' or (${t.paidBy} = 'kingdom' and ${t.faction} is not null)`),
    index("war_bounty_status_idx").on(t.status, t.createdAt),
  ],
);

// Someone says they did the job. Many can wait at once; the first one staff approve takes it all.
export const warBountyClaim = pgTable(
  "war_bounty_claim",
  {
    id: text("id").primaryKey(),
    bountyId: text("bounty_id").notNull().references(() => warBounty.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    proof: text("proof").notNull(),
    link: text("link").notNull().default(""), // a screenshot or clip, https only
    status: text("status").notNull().default("waiting"), // missed = someone else was first, or it was voided
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    check("war_bounty_claim_status", sql`${t.status} in ('waiting', 'approved', 'refused', 'missed')`),
    uniqueIndex("war_bounty_claim_waiting_idx").on(t.bountyId, t.userId).where(sql`${t.status} = 'waiting'`),
    uniqueIndex("war_bounty_claim_approved_idx").on(t.bountyId).where(sql`${t.status} = 'approved'`), // one winner, whatever happens
    index("war_bounty_claim_user_idx").on(t.userId),
  ],
);

// Small settings, like the current war day.
export const warSetting = pgTable("war_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// One row per question asked with /war ask: who and when (for the hourly limit) and what it cost.
// The question itself is not kept: we only store what the limits and the bill need.
export const godQuestion = pgTable(
  "god_question",
  {
    id: text("id").primaryKey(),
    discordId: text("discord_id").notNull(),
    at: timestamp("at").notNull().defaultNow(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0), // full-price input
    cachedTokens: integer("cached_tokens").notNull().default(0), // the rulebook, read back from the cache (~10% price)
    outputTokens: integer("output_tokens").notNull().default(0),
  },
  (t) => [index("god_question_discord_at_idx").on(t.discordId, t.at), index("god_question_at_idx").on(t.at)],
);

// Every command staff type through God, lookups included, and anyone trying a staff command without permission
// (Max, 9 Nov). Shown to staff on each staff profile and in the staff-log channel. The text of a /war ask chat is
// never stored, and players' own commands aren't logged.
export const staffCommand = pgTable(
  "staff_command",
  {
    id: text("id").primaryKey(),
    discordId: text("discord_id").notNull(),
    at: timestamp("at").notNull().defaultNow(),
    command: text("command").notNull(), // as typed, e.g. "/war status kingdom: valdyruus"
    allowed: boolean("allowed").notNull().default(true), // false = refused: they aren't staff
  },
  (t) => [index("staff_command_discord_at_idx").on(t.discordId, t.at), index("staff_command_at_idx").on(t.at)],
);

// Ongoing conversations with God or Odin (the Reply button), so they remember what was said.
// Short-lived: deleted 30 minutes after the last message (ask.ts), and only the last few turns are kept.
export const godChat = pgTable(
  "god_chat",
  {
    id: text("id").primaryKey(), // also in the Reply button, so only this chat can be continued
    discordId: text("discord_id").notNull(), // only this person may continue it
    turns: jsonb("turns").$type<{ role: "user" | "assistant"; text: string }[]>().notNull().default([]),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("god_chat_updated_idx").on(t.updatedAt)],
);

// UNUSED since 8 Nov (God now makes the account directly, see the war site's lib/war/accounts.ts). Kept because dropping a
// table needs the owner's OK. Was: one-time faction-war sign-up links. The Discord bot made one when a player typed /war join, so the
// Discord account is proven. Like invites, the database keeps only the token's fingerprint (hash).
export const warJoinToken = pgTable(
  "war_join_token",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    discordId: text("discord_id").notNull(),
    discordUsername: text("discord_username").notNull(),
    displayName: text("display_name").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("war_join_token_discord_idx").on(t.discordId)],
);

// Profile walls and songs live in their own file.
export * from "./social-schema";

// ── The Store, the rest of the Black Market and the Faith shop (30 Dec) ───────────────────────────
// Only api/shop.py (Python) changes these, except that "End the war" empties them.

// Everything bought that isn't a build. Staff finish the ones that need a person; "refunded" gives everything back.
export const warOrder = pgTable(
  "war_order",
  {
    id: text("id").primaryKey(), // made by the page: a double tap sends the same one, so it is paid once
    shop: text("shop").notNull(),
    kind: text("kind").notNull(),
    faction: text("faction"), // the buyer's kingdom; null for a Mercenary
    purse: text("purse").notNull(), // who paid: "treasury:<kingdom>", "land:<territory>" or "wallet:<user>"
    gold: integer("gold").notNull().default(0),
    faith: integer("faith").notNull().default(0),
    troops: integer("troops").notNull().default(0),
    territoryId: text("territory_id").references(() => warTerritory.id, { onDelete: "cascade" }),
    movementId: text("movement_id").references(() => warMovement.id, { onDelete: "cascade" }),
    targetId: text("target_id").references(() => user.id, { onDelete: "set null" }),
    detail: text("detail").notNull().default(""), // in plain words, for people
    data: jsonb("data").notNull().default({}), // the same, for the code
    status: text("status").notNull().default("done"),
    note: text("note").notNull().default(""), // the answer, or why it was refunded
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().default(sql`localtimestamp`),
    endsAt: timestamp("ends_at"),
    closedAt: timestamp("closed_at"),
  },
  (t) => [
    index("war_order_status_idx").on(t.status, t.createdAt),
    index("war_order_kind_idx").on(t.kind, t.faction),
    check("war_order_status", sql`${t.status} in ('asked', 'quoted', 'waiting', 'done', 'refunded')`),
  ],
);

// Buildings going up. When the time is over, the next look at any shop page finishes them.
export const warBuild = pgTable(
  "war_build",
  {
    id: text("id").primaryKey(),
    territoryId: text("territory_id").notNull().references(() => warTerritory.id, { onDelete: "cascade" }),
    name: text("name").notNull(), // what will stand there
    line: text("line").notNull(), // its name in the price list, which Wards and Sabotage use
    purse: text("purse").notNull(),
    faction: text("faction").notNull(),
    gold: integer("gold").notNull(),
    stone: integer("stone").notNull(),
    lumber: integer("lumber").notNull(),
    status: text("status").notNull().default("building"), // "waiting" = staff check the site first
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at").notNull().default(sql`localtimestamp`),
    endsAt: timestamp("ends_at").notNull(),
  },
  (t) => [
    index("war_build_place_idx").on(t.territoryId, t.status),
    check("war_build_status", sql`${t.status} in ('waiting', 'building', 'done', 'cancelled')`),
  ],
);

// Economic and Luxury goods, and where they are. holder: "land:<territory>" or "user:<player>".
export const warGoods = pgTable(
  "war_goods",
  {
    holder: text("holder").notNull(),
    good: text("good").notNull(),
    amount: integer("amount").notNull().default(0),
    own: integer("own").notNull().default(0), // how many of them this kingdom made itself: only those count for the Trade victory
  },
  (t) => [primaryKey({ columns: [t.holder, t.good] }), check("war_goods_amount", sql`${t.amount} >= 0 and ${t.own} between 0 and ${t.amount}`)],
);

// The Black Market's own stock, which sets its hourly prices.
export const warPrice = pgTable("war_price", {
  good: text("good").primaryKey(),
  stock: doublePrecision("stock").notNull(),
  drift: doublePrecision("drift").notNull().default(0),
  hour: timestamp("hour").notNull(),
});

// Big changes to the war's numbers wait here for a second staff member (30 Dec). Small ones leave a "solo" row, so many
// small changes in one day can't add up to a big one. Only api/shop.py and api/bets.py write here.
export const warApproval = pgTable(
  "war_approval",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(), // "stat" (a kingdom's number) or "pay" (a player's Gold)
    stat: text("stat").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    data: jsonb("data").notNull(),
    summary: text("summary").notNull(),
    askedBy: text("asked_by").notNull(), // a site user id, or a Discord id the site doesn't know
    status: text("status").notNull(),
    decidedBy: text("decided_by"),
    createdAt: timestamp("created_at").notNull().default(sql`localtimestamp`),
  },
  (t) => [
    index("war_approval_idx").on(t.status, t.createdAt),
    check("war_approval_status", sql`${t.status} in ('solo', 'waiting', 'approved', 'refused')`),
  ],
);

// Servers that pay so their people can join the war. Stripe keeps the cards; we keep only "paid until". Only api/passes.py
// writes here. Lasts from war to war.
export const warPass = pgTable("war_pass", {
  guildId: text("guild_id").primaryKey(), // the Discord server
  guildName: text("guild_name").notNull(),
  ownerId: text("owner_id").references(() => user.id, { onDelete: "set null" }),
  customer: text("customer"),
  subscription: text("subscription").unique(),
  status: text("status").notNull().default("none"),
  paidUntil: timestamp("paid_until"),
  updatedAt: timestamp("updated_at").notNull().default(sql`localtimestamp`),
});
