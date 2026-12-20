CREATE TABLE `saved_tours` (
	`user_id` bigint unsigned NOT NULL,
	`tour_slug` varchar(190) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `saved_tours_user_id_tour_slug_pk` PRIMARY KEY(`user_id`,`tour_slug`)
);
--> statement-breakpoint
ALTER TABLE `saved_tours` ADD CONSTRAINT `saved_tours_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;