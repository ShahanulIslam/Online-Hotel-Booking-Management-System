USE hotel_booking_db;

INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES
  (1, 'Nusrat Jahan', 'nusrat.jahan@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'customer', '2026-01-10 09:30:00'),
  (2, 'Tanvir Ahmed', 'tanvir.ahmed@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'customer', '2026-02-14 14:15:00'),
  (3, 'Farhana Rahman', 'farhana.rahman@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'customer', '2026-03-03 11:20:00'),
  (4, 'Mahmud Hasan', 'mahmud.hasan@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'owner', '2025-11-18 08:45:00'),
  (5, 'Sadia Karim', 'sadia.karim@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'owner', '2025-12-02 16:10:00'),
  (6, 'System Admin', 'admin@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin', '2025-10-01 10:00:00');

INSERT INTO hotels (id, owner_id, name, address, city, description) VALUES
  (1, 4, 'Dhaka Grand Hotel', '12 Gulshan Avenue', 'Dhaka', 'A modern city hotel with a rooftop restaurant, meeting rooms, and easy airport access.'),
  (2, 4, 'Cox''s Bazar Sea View', 'Kolatoli Road', 'Cox''s Bazar', 'A relaxed beachfront hotel with sea-view rooms and direct access to the main beach.'),
  (3, 5, 'Sylhet Tea Garden Resort', 'Khadim Nagar Road', 'Sylhet', 'A peaceful resort surrounded by tea gardens, with family rooms and a garden restaurant.');

INSERT INTO rooms (id, hotel_id, name, type, price_per_night, capacity, facilities, image_url, is_available) VALUES
  (1, 1, 'Deluxe City Room', 'Deluxe', 8500.00, 2,
   JSON_ARRAY('Air conditioning', 'Free Wi-Fi', 'Breakfast', 'City view'),
   'https://images.example.com/dhaka-deluxe.jpg', TRUE),
  (2, 1, 'Executive Family Suite', 'Suite', 14500.00, 4,
   JSON_ARRAY('Air conditioning', 'Free Wi-Fi', 'Breakfast', 'Mini bar', 'Living area'),
   'https://images.example.com/dhaka-suite.jpg', TRUE),
  (3, 2, 'Sea View Double', 'Double', 7200.00, 2,
   JSON_ARRAY('Air conditioning', 'Free Wi-Fi', 'Sea view', 'Balcony'),
   'https://images.example.com/cox-sea-view.jpg', TRUE),
  (4, 2, 'Beachfront Family Room', 'Family', 11000.00, 4,
   JSON_ARRAY('Air conditioning', 'Free Wi-Fi', 'Sea view', 'Breakfast', 'Extra beds'),
   'https://images.example.com/cox-family.jpg', FALSE),
  (5, 3, 'Tea Garden Standard', 'Standard', 4800.00, 2,
   JSON_ARRAY('Free Wi-Fi', 'Garden view', 'Breakfast'),
   'https://images.example.com/sylhet-standard.jpg', TRUE),
  (6, 3, 'Garden Family Cottage', 'Cottage', 9000.00, 5,
   JSON_ARRAY('Free Wi-Fi', 'Garden view', 'Breakfast', 'Private terrace'),
   'https://images.example.com/sylhet-cottage.jpg', TRUE);

INSERT INTO bookings (id, user_id, room_id, check_in, check_out, total_price, status, created_at) VALUES
  (1, 1, 1, '2026-08-12', '2026-08-15', 25500.00, 'completed', '2026-07-20 10:12:00'),
  (2, 2, 3, '2026-10-05', '2026-10-09', 28800.00, 'completed', '2026-09-15 18:40:00'),
  (3, 3, 5, '2027-01-18', '2027-01-21', 14400.00, 'confirmed', '2026-12-10 12:25:00'),
  (4, 1, 6, '2027-02-10', '2027-02-14', 36000.00, 'pending', '2026-12-15 09:05:00'),
  (5, 2, 2, '2027-03-01', '2027-03-03', 29000.00, 'cancelled', '2026-12-16 15:50:00');
