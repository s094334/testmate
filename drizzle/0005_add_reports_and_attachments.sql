CREATE TABLE `attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`r2_key` text NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "attachments_mime_type_values" CHECK("attachments"."mime_type" in ('image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime')),
	CONSTRAINT "attachments_size_range" CHECK("attachments"."size" between 1 and 99614720)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attachments_r2_key_unique` ON `attachments` (`r2_key`);--> statement-breakpoint
CREATE INDEX `attachments_engagement_id_index` ON `attachments` (`engagement_id`);--> statement-breakpoint
CREATE TABLE `report_issue_attachments` (
	`issue_id` text NOT NULL,
	`attachment_id` text NOT NULL,
	`sort_order` integer NOT NULL,
	PRIMARY KEY(`issue_id`, `attachment_id`),
	FOREIGN KEY (`issue_id`) REFERENCES `report_issues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`attachment_id`) REFERENCES `attachments`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `report_issue_attachments_attachment_id_index` ON `report_issue_attachments` (`attachment_id`);--> statement-breakpoint
CREATE TABLE `report_issues` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`no` integer NOT NULL,
	`type` text NOT NULL,
	`severity` text DEFAULT 'normal' NOT NULL,
	`frequency` text DEFAULT 'always' NOT NULL,
	`title` text,
	`steps` text,
	`environment` text,
	`screen_location` text,
	`original_text` text,
	`language_issue_type` text,
	`suggested_text` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`report_id`) REFERENCES `test_reports`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "report_issues_no_positive" CHECK("report_issues"."no" > 0),
	CONSTRAINT "report_issues_type_values" CHECK("report_issues"."type" in ('bug', 'localization', 'suggestion', 'ux', 'performance', 'other')),
	CONSTRAINT "report_issues_severity_values" CHECK("report_issues"."severity" in ('critical', 'major', 'normal', 'minor')),
	CONSTRAINT "report_issues_frequency_values" CHECK("report_issues"."frequency" in ('always', 'sometimes', 'hard_to_reproduce')),
	CONSTRAINT "report_issues_language_issue_type_values" CHECK("report_issues"."language_issue_type" in ('typo', 'truncated', 'unnatural'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `report_issues_report_id_no_unique` ON `report_issues` (`report_id`,`no`);--> statement-breakpoint
CREATE TABLE `report_rejections` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`no` integer NOT NULL,
	`reason` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`report_id`) REFERENCES `test_reports`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "report_rejections_no_positive" CHECK("report_rejections"."no" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `report_rejections_report_id_no_unique` ON `report_rejections` (`report_id`,`no`);--> statement-breakpoint
CREATE TABLE `report_result_issues` (
	`result_id` text NOT NULL,
	`issue_id` text NOT NULL,
	PRIMARY KEY(`result_id`, `issue_id`),
	FOREIGN KEY (`result_id`) REFERENCES `report_results`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`issue_id`) REFERENCES `report_issues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `report_result_issues_issue_id_index` ON `report_result_issues` (`issue_id`);--> statement-breakpoint
CREATE TABLE `report_results` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`sort_order` integer NOT NULL,
	`title` text,
	`steps` text,
	`actual_result` text,
	`result` text,
	FOREIGN KEY (`report_id`) REFERENCES `test_reports`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "report_results_result_values" CHECK("report_results"."result" in ('pass', 'fail'))
);
--> statement-breakpoint
CREATE INDEX `report_results_report_id_index` ON `report_results` (`report_id`);--> statement-breakpoint
CREATE TABLE `report_submission_attachments` (
	`submission_id` text NOT NULL,
	`attachment_id` text NOT NULL,
	PRIMARY KEY(`submission_id`, `attachment_id`),
	FOREIGN KEY (`submission_id`) REFERENCES `report_submissions`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`attachment_id`) REFERENCES `attachments`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `report_submission_attachments_attachment_id_index` ON `report_submission_attachments` (`attachment_id`);--> statement-breakpoint
CREATE TABLE `report_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`no` integer NOT NULL,
	`content` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`report_id`) REFERENCES `test_reports`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "report_submissions_no_positive" CHECK("report_submissions"."no" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `report_submissions_report_id_no_unique` ON `report_submissions` (`report_id`,`no`);--> statement-breakpoint
CREATE TABLE `test_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`engagement_id` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`environment` text,
	`last_issue_no` integer DEFAULT 0 NOT NULL,
	`saved_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "test_reports_status_values" CHECK("test_reports"."status" in ('draft', 'submitted')),
	CONSTRAINT "test_reports_last_issue_no_not_negative" CHECK("test_reports"."last_issue_no" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `test_reports_engagement_id_unique` ON `test_reports` (`engagement_id`);