CREATE TABLE `organization_plans` (
	`organization_id` text PRIMARY KEY NOT NULL,
	`plan` text DEFAULT 'free' NOT NULL,
	`plan_until` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
-- Organizations that existed before plans keep every feature they had: they start as premium with no end date.
INSERT INTO `organization_plans` (`organization_id`,`plan`,`plan_until`,`updated_at`) SELECT `id`,'premium',NULL,`created_at` FROM `organizations`;
