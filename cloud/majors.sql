CREATE TABLE majors (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE);
ALTER TABLE courses ADD COLUMN major INTEGER REFERENCES majors(id) ON DELETE RESTRICT;
CREATE INDEX courses_major ON courses(major);
INSERT INTO majors(name) VALUES ('Logictics');
UPDATE courses SET major=(SELECT id FROM majors WHERE name='Logictics') WHERE name='Quản trị kho hàng và tồn kho';
INSERT INTO majors(name) SELECT 'Chưa phân ngành' WHERE EXISTS (SELECT 1 FROM courses WHERE major IS NULL);
UPDATE courses SET major=(SELECT id FROM majors WHERE name='Chưa phân ngành') WHERE major IS NULL;
