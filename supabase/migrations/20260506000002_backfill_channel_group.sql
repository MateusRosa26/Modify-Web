-- Phase 3 / Task 3.3: backfill channel_group across analytics_session and
-- visitor_profile using the same classification rules as source-classifier.ts.
-- Idempotent — only updates rows where channel_group is NULL and the row
-- represents human (non-bot) traffic.

-- 1) analytics_session
UPDATE public.analytics_session SET
  utm_source = COALESCE(NULLIF(utm_source, ''),
    CASE
      WHEN gclid IS NOT NULL THEN 'google'
      WHEN fbclid IS NOT NULL THEN 'facebook'
      WHEN referrer ~* '(^https?://)?(www\.)?google\.' THEN 'google'
      WHEN referrer ~* '(^https?://)?(www\.)?bing\.'   THEN 'bing'
      WHEN referrer ~* '(^https?://)?(www\.)?duckduckgo\.' THEN 'duckduckgo'
      WHEN referrer ~* '(^https?://)?(www\.)?yahoo\.'  THEN 'yahoo'
      WHEN referrer ~* '(l\.|m\.)?instagram\.com' THEN 'instagram'
      WHEN referrer ~* '(l\.|m\.)?facebook\.com'  THEN 'facebook'
      WHEN referrer ~* '(vm\.)?tiktok\.com'       THEN 'tiktok'
      WHEN referrer ~* '(twitter\.com|x\.com|t\.co)' THEN 'twitter'
      WHEN referrer ~* '(youtube\.com|youtu\.be)' THEN 'youtube'
      WHEN referrer ~* 'linktr\.ee'               THEN 'linktree'
      WHEN referrer ~* '(wa\.me|api\.whatsapp\.com|whatsapp\.com)' THEN 'whatsapp'
      WHEN referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(direct)'
      WHEN referrer IS NULL OR referrer = ''      THEN '(direct)'
      ELSE regexp_replace(referrer, '^https?://(www\.)?([^/]+).*$', '\2')
    END),
  utm_medium = COALESCE(NULLIF(utm_medium, ''),
    CASE
      WHEN gclid IS NOT NULL OR fbclid IS NOT NULL THEN 'cpc'
      WHEN referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'organic'
      WHEN referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'social'
      WHEN referrer ~* 'linktr\.ee' THEN 'referral'
      WHEN referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(none)'
      WHEN referrer IS NULL OR referrer = '' THEN '(none)'
      ELSE 'referral'
    END),
  channel_group = CASE
    WHEN gclid IS NOT NULL OR fbclid IS NOT NULL THEN 'Paid'
    WHEN COALESCE(utm_medium, '') IN ('cpc','ppc','paid','paid-social','paidsocial') THEN 'Paid'
    WHEN COALESCE(utm_medium, '') = 'organic' THEN 'Organic'
    WHEN COALESCE(utm_medium, '') = 'social'  THEN 'Social'
    WHEN COALESCE(utm_medium, '') = 'email'   THEN 'Email'
    WHEN referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'Organic'
    WHEN referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'Social'
    WHEN referrer ~* 'linktr\.ee' THEN 'Referral'
    WHEN referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN 'Direct'
    WHEN referrer IS NULL OR referrer = '' THEN 'Direct'
    ELSE 'Referral'
  END
WHERE channel_group IS NULL AND is_bot = FALSE;

-- 2) visitor_profile.first_*
UPDATE public.visitor_profile SET
  first_utm_source = COALESCE(NULLIF(first_utm_source, ''),
    CASE
      WHEN first_gclid IS NOT NULL THEN 'google'
      WHEN first_fbclid IS NOT NULL THEN 'facebook'
      WHEN first_referrer ~* '(^https?://)?(www\.)?google\.' THEN 'google'
      WHEN first_referrer ~* '(^https?://)?(www\.)?bing\.'   THEN 'bing'
      WHEN first_referrer ~* '(^https?://)?(www\.)?duckduckgo\.' THEN 'duckduckgo'
      WHEN first_referrer ~* '(^https?://)?(www\.)?yahoo\.'  THEN 'yahoo'
      WHEN first_referrer ~* '(l\.|m\.)?instagram\.com' THEN 'instagram'
      WHEN first_referrer ~* '(l\.|m\.)?facebook\.com'  THEN 'facebook'
      WHEN first_referrer ~* '(vm\.)?tiktok\.com'       THEN 'tiktok'
      WHEN first_referrer ~* '(twitter\.com|x\.com|t\.co)' THEN 'twitter'
      WHEN first_referrer ~* '(youtube\.com|youtu\.be)' THEN 'youtube'
      WHEN first_referrer ~* 'linktr\.ee'               THEN 'linktree'
      WHEN first_referrer ~* '(wa\.me|api\.whatsapp\.com|whatsapp\.com)' THEN 'whatsapp'
      WHEN first_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(direct)'
      WHEN first_referrer IS NULL OR first_referrer = ''  THEN '(direct)'
      ELSE regexp_replace(first_referrer, '^https?://(www\.)?([^/]+).*$', '\2')
    END),
  first_utm_medium = COALESCE(NULLIF(first_utm_medium, ''),
    CASE
      WHEN first_gclid IS NOT NULL OR first_fbclid IS NOT NULL THEN 'cpc'
      WHEN first_referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'organic'
      WHEN first_referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'social'
      WHEN first_referrer ~* 'linktr\.ee' THEN 'referral'
      WHEN first_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(none)'
      WHEN first_referrer IS NULL OR first_referrer = '' THEN '(none)'
      ELSE 'referral'
    END),
  first_channel_group = CASE
    WHEN first_gclid IS NOT NULL OR first_fbclid IS NOT NULL THEN 'Paid'
    WHEN COALESCE(first_utm_medium, '') IN ('cpc','ppc','paid','paid-social','paidsocial') THEN 'Paid'
    WHEN COALESCE(first_utm_medium, '') = 'organic' THEN 'Organic'
    WHEN COALESCE(first_utm_medium, '') = 'social'  THEN 'Social'
    WHEN COALESCE(first_utm_medium, '') = 'email'   THEN 'Email'
    WHEN first_referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'Organic'
    WHEN first_referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'Social'
    WHEN first_referrer ~* 'linktr\.ee' THEN 'Referral'
    WHEN first_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN 'Direct'
    WHEN first_referrer IS NULL OR first_referrer = '' THEN 'Direct'
    ELSE 'Referral'
  END
WHERE first_channel_group IS NULL AND is_bot = FALSE;

-- 3) visitor_profile.last_*
UPDATE public.visitor_profile SET
  last_utm_source = COALESCE(NULLIF(last_utm_source, ''),
    CASE
      WHEN last_gclid IS NOT NULL THEN 'google'
      WHEN last_fbclid IS NOT NULL THEN 'facebook'
      WHEN last_referrer ~* '(^https?://)?(www\.)?google\.' THEN 'google'
      WHEN last_referrer ~* '(^https?://)?(www\.)?bing\.'   THEN 'bing'
      WHEN last_referrer ~* '(^https?://)?(www\.)?duckduckgo\.' THEN 'duckduckgo'
      WHEN last_referrer ~* '(^https?://)?(www\.)?yahoo\.'  THEN 'yahoo'
      WHEN last_referrer ~* '(l\.|m\.)?instagram\.com' THEN 'instagram'
      WHEN last_referrer ~* '(l\.|m\.)?facebook\.com'  THEN 'facebook'
      WHEN last_referrer ~* '(vm\.)?tiktok\.com'       THEN 'tiktok'
      WHEN last_referrer ~* '(twitter\.com|x\.com|t\.co)' THEN 'twitter'
      WHEN last_referrer ~* '(youtube\.com|youtu\.be)' THEN 'youtube'
      WHEN last_referrer ~* 'linktr\.ee'               THEN 'linktree'
      WHEN last_referrer ~* '(wa\.me|api\.whatsapp\.com|whatsapp\.com)' THEN 'whatsapp'
      WHEN last_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(direct)'
      WHEN last_referrer IS NULL OR last_referrer = '' THEN '(direct)'
      ELSE regexp_replace(last_referrer, '^https?://(www\.)?([^/]+).*$', '\2')
    END),
  last_utm_medium = COALESCE(NULLIF(last_utm_medium, ''),
    CASE
      WHEN last_gclid IS NOT NULL OR last_fbclid IS NOT NULL THEN 'cpc'
      WHEN last_referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'organic'
      WHEN last_referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'social'
      WHEN last_referrer ~* 'linktr\.ee' THEN 'referral'
      WHEN last_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN '(none)'
      WHEN last_referrer IS NULL OR last_referrer = '' THEN '(none)'
      ELSE 'referral'
    END),
  last_channel_group = CASE
    WHEN last_gclid IS NOT NULL OR last_fbclid IS NOT NULL THEN 'Paid'
    WHEN COALESCE(last_utm_medium, '') IN ('cpc','ppc','paid','paid-social','paidsocial') THEN 'Paid'
    WHEN COALESCE(last_utm_medium, '') = 'organic' THEN 'Organic'
    WHEN COALESCE(last_utm_medium, '') = 'social'  THEN 'Social'
    WHEN COALESCE(last_utm_medium, '') = 'email'   THEN 'Email'
    WHEN last_referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'Organic'
    WHEN last_referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'Social'
    WHEN last_referrer ~* 'linktr\.ee' THEN 'Referral'
    WHEN last_referrer ~* '(modifybr\.com\.br|modifybr\.com)' THEN 'Direct'
    WHEN last_referrer IS NULL OR last_referrer = '' THEN 'Direct'
    ELSE 'Referral'
  END
WHERE last_channel_group IS NULL AND is_bot = FALSE;
