ALTER TABLE `tour_departures` ADD `booking_opens_on` date;--> statement-breakpoint
ALTER TABLE `tour_departures` ADD `booking_paused` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tours` ADD `booking_cutoff_days` int unsigned DEFAULT 0 NOT NULL;