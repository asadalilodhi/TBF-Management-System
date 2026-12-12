-- This file ensures that a Super Admin is ALWAYS created on a fresh database, 
-- regardless of whether dummy data (02_seed.sql) is executed or not.

INSERT INTO users (id, email, password_hash, full_name, role, campus_id, status, phone, created_at, updated_at) VALUES
('650e8400-e29b-41d4-a716-446655440001', 'superadmin@bridgefoundation.org', '$2b$10$JtR8G3i.2RaTBXU8o7sGQeXHXdlO9hMotTz58d.sabfoS1xsOFdLO', 'Dr. Rajesh Kumar', 'super_admin', NULL, 'approved', '+91-98765-43210', '2024-01-01 10:00:00', '2024-01-01 10:00:00')
ON CONFLICT (email) DO NOTHING;
