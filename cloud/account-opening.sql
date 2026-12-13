-- Existing accounts retain their original welcome grant. New accounts default to zero.
ALTER TABLE users ADD COLUMN opening_coins INTEGER CHECK(opening_coins BETWEEN 0 AND 2147483647);
DROP TRIGGER IF EXISTS wallet_new_user;
CREATE TRIGGER wallet_new_user AFTER INSERT ON users BEGIN
 INSERT INTO coin_balance VALUES(NEW.id,COALESCE(NEW.opening_coins,0));
 INSERT INTO point_balance VALUES(NEW.id,0);
 INSERT INTO rank_points VALUES(NEW.id,0);
 INSERT INTO rank_coins VALUES(NEW.id,0);
END;
