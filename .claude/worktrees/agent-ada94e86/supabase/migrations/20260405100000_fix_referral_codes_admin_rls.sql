-- =====================================================
-- Fix: Add RLS INSERT/UPDATE policies on referral_codes for admin users.
-- Without this, admin approval creates the affiliate profile but the
-- referral_codes upsert fails silently, leaving codes non-functional.
-- =====================================================

-- Admin can insert referral codes (on affiliate approval)
CREATE POLICY "referral_codes_admin_insert"
  ON referral_codes FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- Admin can update referral codes (edit, deactivate)
CREATE POLICY "referral_codes_admin_update"
  ON referral_codes FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );
