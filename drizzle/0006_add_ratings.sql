CREATE TABLE `ratings` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`rater_id` text NOT NULL,
	`ratee_id` text NOT NULL,
	`score` integer NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`submitted_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`rater_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`ratee_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "ratings_score_range" CHECK("ratings"."score" between 1 and 5)
);
--> statement-breakpoint
CREATE INDEX `ratings_ratee_id_index` ON `ratings` (`ratee_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `ratings_engagement_id_rater_id_unique` ON `ratings` (`engagement_id`,`rater_id`);