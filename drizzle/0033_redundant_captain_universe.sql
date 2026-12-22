ALTER TABLE `testimonials` ADD `author_photo` varchar(1000);--> statement-breakpoint
ALTER TABLE `testimonials` ADD `media` json;--> statement-breakpoint
ALTER TABLE `testimonials` ADD `external_id` varchar(190);--> statement-breakpoint
ALTER TABLE `testimonials` ADD `hidden` tinyint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `uniq_testimonials_external` UNIQUE(`external_id`);