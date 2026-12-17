CREATE TABLE `payment_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`event_id` varchar(190),
	`event_type` varchar(80) NOT NULL,
	`payment_id` varchar(120),
	`order_id` varchar(120),
	`signature_verified` boolean NOT NULL DEFAULT true,
	`payload` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `uniq_payment_events_event` UNIQUE(`event_id`)
);
--> statement-breakpoint
CREATE TABLE `payment_transactions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`provider` varchar(32) NOT NULL DEFAULT 'razorpay',
	`order_id` varchar(120),
	`payment_id` varchar(120),
	`booking_id` bigint unsigned,
	`status` varchar(40) NOT NULL DEFAULT 'created',
	`amount` int unsigned NOT NULL DEFAULT 0,
	`refunded_amount` int unsigned NOT NULL DEFAULT 0,
	`currency` varchar(8) NOT NULL DEFAULT 'INR',
	`method` varchar(40),
	`email` varchar(190),
	`phone` varchar(40),
	`description` varchar(255),
	`notes` json,
	`last_event` varchar(80),
	`refund_id` varchar(120),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payment_transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uniq_payment_transactions_payment` UNIQUE(`payment_id`)
);
--> statement-breakpoint
CREATE INDEX `idx_payment_events_payment` ON `payment_events` (`payment_id`);--> statement-breakpoint
CREATE INDEX `idx_payment_events_order` ON `payment_events` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_payment_events_created` ON `payment_events` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_payment_transactions_order` ON `payment_transactions` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_payment_transactions_status` ON `payment_transactions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_payment_transactions_created` ON `payment_transactions` (`created_at`);