ALTER TABLE auth_users ADD COLUMN username TEXT COLLATE NOCASE;
CREATE UNIQUE INDEX auth_users_username_unique ON auth_users(username);
UPDATE auth_users SET username=(SELECT username FROM auth_usernames WHERE user_id=auth_users.id);
CREATE TABLE auth_username_fields (version INTEGER PRIMARY KEY NOT NULL);
INSERT INTO auth_username_fields VALUES (1);
