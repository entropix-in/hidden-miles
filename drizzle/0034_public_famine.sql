ALTER TABLE `destinations` ADD `sort_order` int DEFAULT 1000000 NOT NULL;--> statement-breakpoint
ALTER TABLE `experiences` ADD `sort_order` int DEFAULT 1000000 NOT NULL;--> statement-breakpoint
ALTER TABLE `tours` ADD `sort_order` int DEFAULT 1000000 NOT NULL;