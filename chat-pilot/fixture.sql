-- Only for the empty lumi-chat27-pilot D1. Abort on existing tables.
CREATE TABLE users(id INTEGER PRIMARY KEY,first TEXT,last TEXT,active INTEGER,role TEXT,chat_allowed INTEGER);
CREATE TABLE sessions(key TEXT PRIMARY KEY,user INTEGER REFERENCES users(id),expires INTEGER);
CREATE TABLE club_people(id INTEGER PRIMARY KEY,room TEXT,muted INTEGER);
CREATE TABLE club_links(a INTEGER,b INTEGER,room TEXT,state TEXT,PRIMARY KEY(room,a,b));
CREATE TABLE club_config(id INTEGER PRIMARY KEY,data TEXT);
CREATE TABLE attempts(user INTEGER,ended INTEGER,mode TEXT,deadline INTEGER);
INSERT INTO users VALUES(27062001,'Minh','Demo',1,'user',1),(27062002,'An','Demo',1,'user',1);
INSERT INTO club_people VALUES(27062001,'Demo27',0),(27062002,'Demo27',0);
INSERT INTO club_links VALUES(27062001,27062002,'Demo27','friend');
