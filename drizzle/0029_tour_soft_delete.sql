ALTER TABLE `tours` ADD `deleted_at` timestamp;--> statement-breakpoint
CREATE INDEX `idx_tours_deleted` ON `tours` (`deleted_at`);