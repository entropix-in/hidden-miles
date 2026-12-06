CREATE TABLE `discount_departures` (
	`discount_id` bigint unsigned NOT NULL,
	`departure_id` bigint unsigned NOT NULL,
	CONSTRAINT `discount_departures_discount_id_departure_id_pk` PRIMARY KEY(`discount_id`,`departure_id`)
);
--> statement-breakpoint
ALTER TABLE `discount_departures` ADD CONSTRAINT `discount_departures_discount_id_discounts_id_fk` FOREIGN KEY (`discount_id`) REFERENCES `discounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `discount_departures` ADD CONSTRAINT `discount_departures_departure_id_tour_departures_id_fk` FOREIGN KEY (`departure_id`) REFERENCES `tour_departures`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_discount_departures_departure` ON `discount_departures` (`departure_id`);