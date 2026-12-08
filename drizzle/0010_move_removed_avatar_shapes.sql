-- The P1 avatars drop four shapes and add four. Accounts that had a dropped
-- shape get the new shape in the same place of the list.
UPDATE `users` SET `avatar_shape` = 'heart' WHERE `avatar_shape` = 'sparkle';--> statement-breakpoint
UPDATE `users` SET `avatar_shape` = 'bolt' WHERE `avatar_shape` = 'asterisk';--> statement-breakpoint
UPDATE `users` SET `avatar_shape` = 'bow' WHERE `avatar_shape` = 'seal';--> statement-breakpoint
UPDATE `users` SET `avatar_shape` = 'moon' WHERE `avatar_shape` = 'octastar';
