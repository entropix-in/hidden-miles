CREATE TABLE `library_hotels` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`location` varchar(120) NOT NULL DEFAULT '',
	`stars` int NOT NULL DEFAULT 0,
	`description` text NOT NULL,
	`photos` json NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `library_hotels_id` PRIMARY KEY(`id`)
);
