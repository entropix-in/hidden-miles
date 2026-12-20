ALTER TABLE `tours` ADD `payment_plans` json;--> statement-breakpoint
-- Existing packages keep the 25% / 50% deposits and 2% pay-in-full discount they had before this was configurable.
UPDATE `tours` SET `payment_plans` = '{"deposits":[25,50],"fullDiscount":2}';
