ALTER TABLE `tours` ADD `status` enum('draft','published','archived') DEFAULT 'published' NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_tours_status` ON `tours` (`status`);