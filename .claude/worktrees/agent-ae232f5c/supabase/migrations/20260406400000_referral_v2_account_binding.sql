-- =====================================================
-- Referral V2: Account binding instead of checkout codes
-- Adds referred_by column to users table.
-- =====================================================

-- 1. Add referred_by column
ALTER TABLE users ADD COLUMN referred_by UUID REFERENCES affiliate_profiles(id);
CREATE INDEX idx_users_referred_by ON users(referred_by);
