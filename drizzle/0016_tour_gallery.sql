ALTER TABLE `tours` ADD `gallery` json;--> statement-breakpoint
UPDATE `tours` SET `gallery` = JSON_ARRAY() WHERE `gallery` IS NULL;
