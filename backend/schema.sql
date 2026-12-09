CREATE TABLE IF NOT EXISTS bookings (
 id TEXT PRIMARY KEY, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 service TEXT NOT NULL, arrival TEXT NOT NULL, departure TEXT NOT NULL,
 arrivalSlot TEXT NOT NULL, departureSlot TEXT NOT NULL, dog TEXT NOT NULL,
 phone TEXT, dogSize TEXT,
 owner TEXT NOT NULL, email TEXT NOT NULL, lang TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','declined','cancelled'))
);
CREATE INDEX IF NOT EXISTS stays_by_date ON bookings(arrival,departure);
