CREATE TABLE `admin_members` (
	`user_id` text PRIMARY KEY NOT NULL,
	`cafe_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`cafe_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`category` text NOT NULL,
	`message` text NOT NULL,
	`table_number` integer,
	`status` integer DEFAULT 0 NOT NULL,
	`reply` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feedback_token_hash_unique` ON `feedback` (`token_hash`);--> statement-breakpoint
CREATE INDEX `feedback_cafe_created` ON `feedback` (`cafe_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `feedback_events` (
	`id` text PRIMARY KEY NOT NULL,
	`feedback_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`status` integer NOT NULL,
	`reply` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `qr_links` (
	`code` text PRIMARY KEY NOT NULL,
	`cafe_id` text NOT NULL,
	`table_number` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `qr_cafe_table` ON `qr_links` (`cafe_id`,`table_number`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires_at` integer NOT NULL
);
