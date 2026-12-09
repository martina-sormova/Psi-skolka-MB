-- Apply once to databases initialized with the original schema.
ALTER TABLE bookings ADD COLUMN phone TEXT;
ALTER TABLE bookings ADD COLUMN dogSize TEXT;
