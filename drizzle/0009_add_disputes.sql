CREATE TABLE `disputes` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`dispute_due_at` integer NOT NULL,
	`owner_choice` text,
	`tester_choice` text,
	`resolved_at` integer,
	`result` text,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "disputes_owner_choice_values" CHECK("disputes"."owner_choice" in ('continue', 'complete', 'terminate')),
	CONSTRAINT "disputes_tester_choice_values" CHECK("disputes"."tester_choice" in ('continue', 'complete', 'terminate')),
	CONSTRAINT "disputes_result_values" CHECK("disputes"."result" in ('continue', 'complete', 'terminate', 'split'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `disputes_one_open_per_engagement` ON `disputes` (`engagement_id`) WHERE "disputes"."resolved_at" is null;--> statement-breakpoint
CREATE INDEX `disputes_engagement_id_index` ON `disputes` (`engagement_id`);