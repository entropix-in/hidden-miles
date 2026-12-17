CREATE TABLE `site_options` (
	`option_key` varchar(64) NOT NULL,
	`value` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `site_options_option_key` PRIMARY KEY(`option_key`)
);
--> statement-breakpoint
ALTER TABLE `bookings` ADD `tier` varchar(20);--> statement-breakpoint
ALTER TABLE `bookings` ADD `reminder_sent_at` timestamp;--> statement-breakpoint
ALTER TABLE `tours` ADD `tour_type` enum('group','private') DEFAULT 'group' NOT NULL;--> statement-breakpoint
ALTER TABLE `tours` ADD `tiers` json;--> statement-breakpoint
ALTER TABLE `tours` ADD `pdf_cover` varchar(1000);--> statement-breakpoint
ALTER TABLE `tours` ADD `pdf_back_image` varchar(1000);