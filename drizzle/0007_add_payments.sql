CREATE TABLE `ledger_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`payment_order_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`payment_order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "ledger_entries_amount_positive" CHECK("ledger_entries"."amount" > 0),
	CONSTRAINT "ledger_entries_type_values" CHECK("ledger_entries"."type" in ('escrow_in', 'payout', 'platform_fee', 'refund'))
);
--> statement-breakpoint
CREATE INDEX `ledger_entries_engagement_id_index` ON `ledger_entries` (`engagement_id`);--> statement-breakpoint
CREATE TABLE `payment_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`merchant_order_no` text NOT NULL,
	`amount` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`trade_no` text,
	`created_at` integer NOT NULL,
	`paid_at` integer,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "payment_orders_merchant_order_no_length" CHECK(length("payment_orders"."merchant_order_no") between 1 and 30),
	CONSTRAINT "payment_orders_amount_positive" CHECK("payment_orders"."amount" > 0),
	CONSTRAINT "payment_orders_status_values" CHECK("payment_orders"."status" in ('pending', 'paid', 'failed')),
	CONSTRAINT "payment_orders_paid_at_only_when_paid" CHECK(("payment_orders"."paid_at" is not null) = ("payment_orders"."status" = 'paid'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_orders_merchant_order_no_unique` ON `payment_orders` (`merchant_order_no`);--> statement-breakpoint
CREATE INDEX `payment_orders_engagement_id_index` ON `payment_orders` (`engagement_id`);