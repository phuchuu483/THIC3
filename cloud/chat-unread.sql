CREATE TABLE IF NOT EXISTS chat_unread (
 viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 message INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
 PRIMARY KEY(viewer,message)
);
CREATE INDEX IF NOT EXISTS chat_unread_message ON chat_unread(message);
