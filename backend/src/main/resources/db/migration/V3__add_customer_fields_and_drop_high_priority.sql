ALTER TABLE tickets ADD COLUMN customer_name VARCHAR(100);
ALTER TABLE tickets ADD COLUMN customer_age INTEGER;

UPDATE tickets SET priority = 'URGENT' WHERE priority = 'HIGH';
