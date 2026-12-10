CREATE TABLE `chapters` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`domain` varchar(190) NOT NULL,
	`logo_media_id` bigint unsigned,
	`meeting_day` varchar(40),
	`meeting_time` varchar(20),
	`venue` varchar(255),
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `chapters_id` PRIMARY KEY(`id`),
	CONSTRAINT `chapters_domain_unique` UNIQUE(`domain`)
);
--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` varchar(36) NOT NULL,
	`account_id` varchar(255) NOT NULL,
	`provider_id` varchar(64) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` datetime(3),
	`refresh_token_expires_at` datetime(3),
	`scope` text,
	`password` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `accounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`accepted_at` datetime(3),
	`invited_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`token` varchar(255) NOT NULL,
	`ip_address` varchar(64),
	`user_agent` text,
	`user_id` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `two_factors` (
	`id` varchar(36) NOT NULL,
	`secret` varchar(255) NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`verified` boolean NOT NULL DEFAULT false,
	`failed_verification_count` int NOT NULL DEFAULT 0,
	`locked_until` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `two_factors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`name` varchar(120) NOT NULL,
	`email` varchar(255) NOT NULL,
	`email_verified` boolean NOT NULL DEFAULT false,
	`image` varchar(500),
	`mobile` varchar(20),
	`status` enum('invited','active','suspended','deactivated') NOT NULL DEFAULT 'invited',
	`is_super_admin` boolean NOT NULL DEFAULT false,
	`two_factor_enabled` boolean NOT NULL DEFAULT false,
	`notification_prefs` json,
	`notification_email` varchar(255),
	`consent_at` datetime(3),
	`last_login_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_mobile_unique` UNIQUE(`mobile`),
	CONSTRAINT `users_chapter_email_uq` UNIQUE(`chapter_id`,`email`)
);
--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` varchar(36) NOT NULL,
	`identifier` varchar(255) NOT NULL,
	`value` text NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lt_terms` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`role` enum('president','vice_president','secretary','treasurer') NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date NOT NULL,
	`created_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `lt_terms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`name` varchar(120) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`schema_type` varchar(60) NOT NULL DEFAULT 'LocalBusiness',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_chapter_slug_uq` UNIQUE(`chapter_id`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`business_name` varchar(160) NOT NULL,
	`category_id` bigint unsigned,
	`city` varchar(80),
	`slug` varchar(40),
	`status` enum('active','on_hold','suspended','deactivated','alumni') NOT NULL DEFAULT 'active',
	`registered_on` date,
	`expires_on` date,
	`membership_status` enum('active','expiring_soon','expired','on_hold','alumni'),
	`published_at` datetime(3),
	`completeness` tinyint unsigned NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `members_id` PRIMARY KEY(`id`),
	CONSTRAINT `members_user_id_unique` UNIQUE(`user_id`),
	CONSTRAINT `members_chapter_slug_uq` UNIQUE(`chapter_id`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `membership_renewals` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`previous_expires_on` date,
	`new_expires_on` date NOT NULL,
	`note` varchar(500),
	`renewed_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `membership_renewals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `slug_history` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`old_slug` varchar(40) NOT NULL,
	`new_slug` varchar(40) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `slug_history_id` PRIMARY KEY(`id`),
	CONSTRAINT `slug_history_old_slug_unique` UNIQUE(`old_slug`)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`owner_member_id` bigint unsigned,
	`kind` enum('avatar','logo','cover','gallery','certificate','pdf','service') NOT NULL,
	`r2_key` varchar(255) NOT NULL,
	`width` int unsigned,
	`height` int unsigned,
	`bytes` int unsigned,
	`mime` varchar(80),
	`alt_text` varchar(255),
	`visibility` enum('draft','public') NOT NULL DEFAULT 'draft',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `media_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_r2_key_unique` UNIQUE(`r2_key`)
);
--> statement-breakpoint
CREATE TABLE `profile_sections` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`profile_id` bigint unsigned NOT NULL,
	`type` varchar(40) NOT NULL,
	`visible` boolean NOT NULL DEFAULT true,
	`position` smallint unsigned NOT NULL DEFAULT 0,
	`content` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `profile_sections_id` PRIMARY KEY(`id`),
	CONSTRAINT `profile_sections_profile_type_uq` UNIQUE(`profile_id`,`type`)
);
--> statement-breakpoint
CREATE TABLE `profile_versions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`snapshot` json NOT NULL,
	`published_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `profile_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`state` enum('draft','published') NOT NULL,
	`designation` varchar(120),
	`tagline` varchar(160),
	`about_business` text,
	`about_member` text,
	`years_experience` smallint unsigned,
	`founded_year` smallint unsigned,
	`team_size` varchar(40),
	`service_areas` json,
	`languages` json,
	`contact` json,
	`address` json,
	`geo_lat` decimal(9,6),
	`geo_lng` decimal(9,6),
	`hours` json,
	`theme_layout` varchar(40),
	`theme_accent` varchar(20),
	`seo_title` varchar(70),
	`seo_description` varchar(170),
	`summary` text,
	`faq` json,
	`hide_badges` boolean NOT NULL DEFAULT false,
	`section_order` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `profiles_member_state_uq` UNIQUE(`member_id`,`state`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`profile_id` bigint unsigned NOT NULL,
	`title` varchar(120) NOT NULL,
	`description` text,
	`price_text` varchar(60),
	`image_media_id` bigint unsigned,
	`position` smallint unsigned NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `social_links` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`profile_id` bigint unsigned NOT NULL,
	`platform` varchar(30) NOT NULL,
	`url` varchar(500) NOT NULL,
	`position` smallint unsigned NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `social_links_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `testimonials` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`profile_id` bigint unsigned NOT NULL,
	`author_name` varchar(120) NOT NULL,
	`company` varchar(160),
	`quote` text NOT NULL,
	`rating` tinyint unsigned,
	`photo_media_id` bigint unsigned,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`approved_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `testimonials_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `approvals` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`type` enum('slug','first_publish','testimonial') NOT NULL,
	`payload` json,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`requested_by` varchar(36),
	`decided_by` varchar(36),
	`decided_at` datetime(3),
	`reason` varchar(500),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `approvals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `chapter_teams` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`name` varchar(80) NOT NULL,
	`description` varchar(255),
	`lead_title` varchar(80),
	`member_title` varchar(80),
	`position` smallint unsigned NOT NULL DEFAULT 0,
	`archived_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `chapter_teams_id` PRIMARY KEY(`id`),
	CONSTRAINT `chapter_teams_chapter_name_uq` UNIQUE(`chapter_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `team_assignments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`team_id` bigint unsigned NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`position` enum('lead','member') NOT NULL DEFAULT 'member',
	`display_title` varchar(120) NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `team_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`title` varchar(160) NOT NULL,
	`body` text NOT NULL,
	`channels` json NOT NULL,
	`sent_by` varchar(36),
	`sent_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `enquiries` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`member_id` bigint unsigned,
	`kind` enum('member','visit','join') NOT NULL,
	`name` varchar(120) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`email` varchar(255),
	`message` text,
	`service` varchar(160),
	`status` enum('new','contacted','converted','visited','joined','closed') NOT NULL DEFAULT 'new',
	`assigned_to` varchar(36),
	`notes` text,
	`source_url` varchar(500),
	`ip_hash` varchar(64),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_templates` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`key` varchar(60) NOT NULL,
	`subject` varchar(200) NOT NULL,
	`body_md` text NOT NULL,
	`updated_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `email_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_templates_chapter_key_uq` UNIQUE(`chapter_id`,`key`)
);
--> statement-breakpoint
CREATE TABLE `notification_log` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`type` varchar(40) NOT NULL,
	`recipient_user_id` varchar(36),
	`to_email` varchar(255),
	`status` enum('queued','sent','delivered','bounced','failed','suppressed') NOT NULL DEFAULT 'queued',
	`provider_message_id` varchar(255),
	`error` text,
	`sent_at` datetime(3),
	`delivered_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `notification_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`endpoint` varchar(500) NOT NULL,
	`keys` json NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `push_subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `push_subscriptions_endpoint_unique` UNIQUE(`endpoint`)
);
--> statement-breakpoint
CREATE TABLE `page_event_daily` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`day` date NOT NULL,
	`type` enum('view','call','whatsapp','email','directions','vcard','share','enquiry') NOT NULL,
	`count` int unsigned NOT NULL DEFAULT 0,
	`uniques` int unsigned NOT NULL DEFAULT 0,
	CONSTRAINT `page_event_daily_id` PRIMARY KEY(`id`),
	CONSTRAINT `page_event_daily_member_day_type_uq` UNIQUE(`member_id`,`day`,`type`)
);
--> statement-breakpoint
CREATE TABLE `page_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` bigint unsigned NOT NULL,
	`type` enum('view','call','whatsapp','email','directions','vcard','share','enquiry') NOT NULL,
	`referrer_category` varchar(30),
	`visitor_hash` varchar(64),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `page_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `chapter_content_blocks` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`block_key` varchar(60) NOT NULL,
	`content` json,
	`position` smallint unsigned NOT NULL DEFAULT 0,
	`updated_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `chapter_content_blocks_id` PRIMARY KEY(`id`),
	CONSTRAINT `chapter_content_blocks_chapter_key_uq` UNIQUE(`chapter_id`,`block_key`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`group` varchar(40) NOT NULL,
	`key` varchar(80) NOT NULL,
	`value` json,
	`updated_by` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `settings_chapter_group_key_uq` UNIQUE(`chapter_id`,`group`,`key`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chapter_id` bigint unsigned NOT NULL,
	`actor_user_id` varchar(36),
	`action` varchar(80) NOT NULL,
	`target_type` varchar(40),
	`target_id` varchar(64),
	`before` json,
	`after` json,
	`ip` varchar(64),
	`user_agent` varchar(500),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invites` ADD CONSTRAINT `invites_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invites` ADD CONSTRAINT `invites_invited_by_users_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `two_factors` ADD CONSTRAINT `two_factors_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lt_terms` ADD CONSTRAINT `lt_terms_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lt_terms` ADD CONSTRAINT `lt_terms_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lt_terms` ADD CONSTRAINT `lt_terms_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `members` ADD CONSTRAINT `members_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `members` ADD CONSTRAINT `members_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `members` ADD CONSTRAINT `members_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `membership_renewals` ADD CONSTRAINT `membership_renewals_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `membership_renewals` ADD CONSTRAINT `membership_renewals_renewed_by_users_id_fk` FOREIGN KEY (`renewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `slug_history` ADD CONSTRAINT `slug_history_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `media_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `media_owner_member_id_members_id_fk` FOREIGN KEY (`owner_member_id`) REFERENCES `members`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profile_sections` ADD CONSTRAINT `profile_sections_profile_id_profiles_id_fk` FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profile_versions` ADD CONSTRAINT `profile_versions_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profile_versions` ADD CONSTRAINT `profile_versions_published_by_users_id_fk` FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_profile_id_profiles_id_fk` FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_image_media_id_media_id_fk` FOREIGN KEY (`image_media_id`) REFERENCES `media`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `social_links` ADD CONSTRAINT `social_links_profile_id_profiles_id_fk` FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_profile_id_profiles_id_fk` FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_photo_media_id_media_id_fk` FOREIGN KEY (`photo_media_id`) REFERENCES `media`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_approved_by_users_id_fk` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_requested_by_users_id_fk` FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_decided_by_users_id_fk` FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapter_teams` ADD CONSTRAINT `chapter_teams_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `team_assignments` ADD CONSTRAINT `team_assignments_team_id_chapter_teams_id_fk` FOREIGN KEY (`team_id`) REFERENCES `chapter_teams`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `team_assignments` ADD CONSTRAINT `team_assignments_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_sent_by_users_id_fk` FOREIGN KEY (`sent_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_assigned_to_users_id_fk` FOREIGN KEY (`assigned_to`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_templates` ADD CONSTRAINT `email_templates_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_templates` ADD CONSTRAINT `email_templates_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notification_log` ADD CONSTRAINT `notification_log_recipient_user_id_users_id_fk` FOREIGN KEY (`recipient_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `push_subscriptions` ADD CONSTRAINT `push_subscriptions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `page_event_daily` ADD CONSTRAINT `page_event_daily_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `page_events` ADD CONSTRAINT `page_events_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapter_content_blocks` ADD CONSTRAINT `chapter_content_blocks_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapter_content_blocks` ADD CONSTRAINT `chapter_content_blocks_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `settings` ADD CONSTRAINT `settings_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `settings` ADD CONSTRAINT `settings_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_chapter_id_chapters_id_fk` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `accounts_user_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE INDEX `invites_user_idx` ON `invites` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `two_factors_user_idx` ON `two_factors` (`user_id`);--> statement-breakpoint
CREATE INDEX `two_factors_secret_idx` ON `two_factors` (`secret`);--> statement-breakpoint
CREATE INDEX `users_status_idx` ON `users` (`status`);--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);--> statement-breakpoint
CREATE INDEX `lt_terms_user_ends_idx` ON `lt_terms` (`user_id`,`ends_on`);--> statement-breakpoint
CREATE INDEX `members_expires_idx` ON `members` (`expires_on`);--> statement-breakpoint
CREATE INDEX `members_status_idx` ON `members` (`status`);--> statement-breakpoint
CREATE INDEX `membership_renewals_member_idx` ON `membership_renewals` (`member_id`);--> statement-breakpoint
CREATE INDEX `slug_history_member_idx` ON `slug_history` (`member_id`);--> statement-breakpoint
CREATE INDEX `media_owner_idx` ON `media` (`owner_member_id`);--> statement-breakpoint
CREATE INDEX `profile_sections_profile_pos_idx` ON `profile_sections` (`profile_id`,`position`);--> statement-breakpoint
CREATE INDEX `profile_versions_member_idx` ON `profile_versions` (`member_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `services_profile_idx` ON `services` (`profile_id`,`position`);--> statement-breakpoint
CREATE INDEX `social_links_profile_idx` ON `social_links` (`profile_id`);--> statement-breakpoint
CREATE INDEX `testimonials_profile_status_idx` ON `testimonials` (`profile_id`,`status`);--> statement-breakpoint
CREATE INDEX `approvals_status_type_idx` ON `approvals` (`status`,`type`);--> statement-breakpoint
CREATE INDEX `approvals_member_idx` ON `approvals` (`member_id`);--> statement-breakpoint
CREATE INDEX `team_assignments_member_ends_idx` ON `team_assignments` (`member_id`,`ends_on`);--> statement-breakpoint
CREATE INDEX `team_assignments_team_idx` ON `team_assignments` (`team_id`);--> statement-breakpoint
CREATE INDEX `enquiries_member_created_idx` ON `enquiries` (`member_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_kind_status_idx` ON `enquiries` (`kind`,`status`);--> statement-breakpoint
CREATE INDEX `notification_log_type_status_idx` ON `notification_log` (`type`,`status`);--> statement-breakpoint
CREATE INDEX `push_subscriptions_user_idx` ON `push_subscriptions` (`user_id`);--> statement-breakpoint
CREATE INDEX `page_events_member_type_created_idx` ON `page_events` (`member_id`,`type`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_target_idx` ON `audit_logs` (`target_type`,`target_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_actor_created_idx` ON `audit_logs` (`actor_user_id`,`created_at`);