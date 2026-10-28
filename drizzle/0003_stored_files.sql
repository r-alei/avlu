CREATE TABLE `files` (
	`key` text PRIMARY KEY NOT NULL,
	`content_type` text NOT NULL,
	`etag` text NOT NULL,
	`body` blob NOT NULL,
	`created_at` integer NOT NULL
);
