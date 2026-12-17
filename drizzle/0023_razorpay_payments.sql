ALTER TABLE `bookings` ADD `payment_order_id` varchar(120);--> statement-breakpoint
ALTER TABLE `bookings` ADD `payment_id` varchar(120);--> statement-breakpoint
ALTER TABLE `bookings` ADD `payment_method` varchar(40);--> statement-breakpoint
ALTER TABLE `bookings` ADD `payment_plan` varchar(20);--> statement-breakpoint
ALTER TABLE `bookings` ADD `paid_amount` int unsigned DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `uniq_bookings_payment_id` UNIQUE(`payment_id`);