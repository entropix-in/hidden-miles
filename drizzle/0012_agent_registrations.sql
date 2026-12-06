CREATE TABLE `agent_registrations` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`agency` varchar(160) NOT NULL,
	`contact_name` varchar(120) NOT NULL,
	`email` varchar(190) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`city` varchar(80) NOT NULL DEFAULT '',
	`state` varchar(80) NOT NULL DEFAULT '',
	`agency_type` varchar(40) NOT NULL DEFAULT '',
	`years_in_business` varchar(20) NOT NULL DEFAULT '',
	`gstin` varchar(20) NOT NULL DEFAULT '',
	`licence` varchar(80) NOT NULL DEFAULT '',
	`website` varchar(190) NOT NULL DEFAULT '',
	`message` text,
	`status` enum('new','approved','rejected') NOT NULL DEFAULT 'new',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_registrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_agent_registrations_created_at` ON `agent_registrations` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_registrations_status` ON `agent_registrations` (`status`);