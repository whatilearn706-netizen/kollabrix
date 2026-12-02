-- KΛI Single-Use Shop QR Pamphlets, Device Lock & 15-Day Shop Pass Plan

-- 1. Extend kai_subscriptions to support 'shop_pass' and shop attribution
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'kai_subscriptions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%plan%'
  LOOP
    EXECUTE format('ALTER TABLE public.kai_subscriptions DROP CONSTRAINT %I', v_conname);
  END LOOP;
END $$;

ALTER TABLE public.kai_subscriptions
  ADD COLUMN IF NOT EXISTS source_shop_name TEXT,
  ADD COLUMN IF NOT EXISTS pass_code TEXT,
  ADD COLUMN IF NOT EXISTS pass_images_used INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.kai_subscriptions
  ADD CONSTRAINT kai_subscriptions_plan_check
  CHECK (plan IN ('free', 'go', 'pro', 'shop_pass'));

-- 2. Shops & Single-Use QR Passes
CREATE TABLE IF NOT EXISTS public.kai_shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  pass_days INTEGER NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kai_shop_qr_passes (
  code TEXT PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES public.kai_shops(id) ON DELETE CASCADE,
  shop_name TEXT NOT NULL,
  batch_label TEXT NOT NULL DEFAULT '',
  pass_days INTEGER NOT NULL DEFAULT 15,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  claimed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_email TEXT,
  claimed_device_hash TEXT,
  claimed_ip_hash TEXT,
  claimed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kai_shop_qr_shop_created
  ON public.kai_shop_qr_passes (shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kai_shop_qr_claimed_by
  ON public.kai_shop_qr_passes (claimed_by);
CREATE INDEX IF NOT EXISTS idx_kai_shop_qr_ip_claimed
  ON public.kai_shop_qr_passes (claimed_ip_hash, claimed_at);

CREATE TABLE IF NOT EXISTS public.kai_shop_device_locks (
  device_hash TEXT PRIMARY KEY,
  first_code TEXT NOT NULL,
  first_user_id UUID NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.kai_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kai_shop_qr_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kai_shop_device_locks ENABLE ROW LEVEL SECURITY;

-- 3. Atomic Shop QR Claim RPC (1-Time Code + 1-Per-Account + Device Lock + Soft 24h IP Cooldown)
DROP FUNCTION IF EXISTS public.claim_kai_shop_pass(TEXT, UUID, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.claim_kai_shop_pass(
  p_code TEXT,
  p_user_id UUID,
  p_email TEXT DEFAULT NULL,
  p_device_hash TEXT DEFAULT '',
  p_ip_hash TEXT DEFAULT ''
)
RETURNS TABLE (
  ok BOOLEAN,
  error_code TEXT,
  message TEXT,
  shop_name TEXT,
  pass_days INTEGER,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_clean_code TEXT := UPPER(TRIM(COALESCE(p_code, '')));
  v_pass public.kai_shop_qr_passes%ROWTYPE;
  v_shop public.kai_shops%ROWTYPE;
  v_sub public.kai_subscriptions%ROWTYPE;
  v_dev_exists BOOLEAN := FALSE;
  v_ip_claims_24h INTEGER := 0;
  v_expires TIMESTAMPTZ;
  v_safe_device TEXT := TRIM(COALESCE(p_device_hash, ''));
  v_safe_ip TEXT := TRIM(COALESCE(p_ip_hash, ''));
BEGIN
  IF LENGTH(v_clean_code) < 5 THEN
    RETURN QUERY SELECT FALSE, 'INVALID_CODE'::TEXT, 'Invalid QR pass code.'::TEXT, NULL::TEXT, 0, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('kai_pass_' || v_clean_code));
  PERFORM pg_advisory_xact_lock(hashtext('kai_user_' || p_user_id::TEXT));
  IF LENGTH(v_safe_device) >= 8 THEN
    PERFORM pg_advisory_xact_lock(hashtext('kai_dev_' || v_safe_device));
  END IF;

  -- Lock 1: Check code validity & single-use status
  SELECT * INTO v_pass
  FROM public.kai_shop_qr_passes p
  WHERE p.code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'INVALID_CODE'::TEXT, 'This QR code is not valid.'::TEXT, NULL::TEXT, 0, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  SELECT * INTO v_shop
  FROM public.kai_shops s
  WHERE s.id = v_pass.shop_id;

  IF NOT FOUND OR NOT v_shop.is_active OR v_pass.is_revoked THEN
    RETURN QUERY SELECT FALSE, 'CODE_REVOKED'::TEXT, 'This shop offer is currently paused or revoked.'::TEXT, v_pass.shop_name, 0, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < NOW() THEN
    RETURN QUERY SELECT FALSE, 'CODE_EXPIRED'::TEXT, 'This QR code has expired.'::TEXT, v_pass.shop_name, 0, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  IF v_pass.claimed_at IS NOT NULL THEN
    RETURN QUERY SELECT FALSE, 'CODE_ALREADY_USED'::TEXT, 'This QR pamphlet has already been used once.'::TEXT, v_pass.shop_name, 0, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  -- Lock 2: Prevent overwriting an active paid Go/Pro plan, and enforce 1 Shop Pass per account lifetime
  SELECT * INTO v_sub
  FROM public.kai_subscriptions sub
  WHERE sub.user_id = p_user_id;

  IF FOUND AND v_sub.status = 'active' AND v_sub.plan IN ('go', 'pro') AND (v_sub.expires_at IS NULL OR v_sub.expires_at > NOW()) THEN
    RETURN QUERY SELECT FALSE, 'ALREADY_PAID_PLAN'::TEXT, 'Your account already has an active paid KΛI plan.'::TEXT, v_shop.name, 0, v_sub.expires_at;
    RETURN;
  END IF;

  IF (FOUND AND v_sub.pass_code IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.kai_shop_qr_passes q WHERE q.claimed_by = p_user_id) THEN
    RETURN QUERY SELECT FALSE, 'ACCOUNT_ALREADY_CLAIMED'::TEXT, 'This account has already claimed a free Shop Pass.'::TEXT, v_shop.name, 0, v_sub.expires_at;
    RETURN;
  END IF;

  -- Lock 3: Device / Phone lock (blocks signing up with a 2nd account on the same phone)
  IF LENGTH(v_safe_device) >= 8 THEN
    SELECT EXISTS(
      SELECT 1 FROM public.kai_shop_device_locks d WHERE d.device_hash = v_safe_device
    ) INTO v_dev_exists;

    IF v_dev_exists THEN
      RETURN QUERY SELECT FALSE, 'DEVICE_ALREADY_CLAIMED'::TEXT, 'A free Shop Pass has already been claimed on this phone.'::TEXT, v_shop.name, 0, NULL::TIMESTAMPTZ;
      RETURN;
    END IF;
  END IF;

  -- Lock 4: Soft anti-bot IP rate limit (max 3 claims/24h per IP; avoids breaking Jio CGNAT / home Wi-Fi)
  IF LENGTH(v_safe_ip) >= 8 THEN
    SELECT COUNT(*)::INTEGER INTO v_ip_claims_24h
    FROM public.kai_shop_qr_passes q
    WHERE q.claimed_ip_hash = v_safe_ip
      AND q.claimed_at >= NOW() - INTERVAL '24 hours';

    IF v_ip_claims_24h >= 3 THEN
      RETURN QUERY SELECT FALSE, 'IP_COOLDOWN'::TEXT, 'Too many pass claims from this network today. Please try again tomorrow.'::TEXT, v_shop.name, 0, NULL::TIMESTAMPTZ;
      RETURN;
    END IF;
  END IF;

  v_expires := NOW() + make_interval(days => GREATEST(1, COALESCE(v_pass.pass_days, 15)));

  UPDATE public.kai_shop_qr_passes
  SET
    claimed_by = p_user_id,
    claimed_email = NULLIF(TRIM(COALESCE(p_email, '')), ''),
    claimed_device_hash = NULLIF(v_safe_device, ''),
    claimed_ip_hash = NULLIF(v_safe_ip, ''),
    claimed_at = NOW()
  WHERE code = v_clean_code;

  IF LENGTH(v_safe_device) >= 8 THEN
    INSERT INTO public.kai_shop_device_locks (device_hash, first_code, first_user_id)
    VALUES (v_safe_device, v_clean_code, p_user_id)
    ON CONFLICT (device_hash) DO NOTHING;
  END IF;

  INSERT INTO public.kai_subscriptions (
    user_id, plan, status, expires_at, payment_id, source_shop_name, pass_code, pass_images_used, updated_at
  )
  VALUES (
    p_user_id, 'shop_pass', 'active', v_expires, 'shop_' || v_clean_code, v_shop.name, v_clean_code, 0, NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    plan = 'shop_pass',
    status = 'active',
    expires_at = EXCLUDED.expires_at,
    payment_id = EXCLUDED.payment_id,
    source_shop_name = EXCLUDED.source_shop_name,
    pass_code = EXCLUDED.pass_code,
    pass_images_used = 0,
    updated_at = NOW();

  RETURN QUERY SELECT TRUE, NULL::TEXT, 'Pass activated!'::TEXT, v_shop.name, COALESCE(v_pass.pass_days, 15), v_expires;
END;
$$;

-- 4. Update consume_kai_usage to enforce 'shop_pass' (55 daily Qs, 12 daily uploads, 2 total images, Rs 45 pass ceiling)
DROP FUNCTION IF EXISTS public.consume_kai_usage(UUID, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, INTEGER);

CREATE OR REPLACE FUNCTION public.consume_kai_usage(
  p_user_id UUID,
  p_is_image BOOLEAN DEFAULT FALSE,
  p_is_web BOOLEAN DEFAULT FALSE,
  p_has_attachment BOOLEAN DEFAULT FALSE,
  p_thread_id TEXT DEFAULT 'default',
  p_est_input_chars INTEGER DEFAULT 400
)
RETURNS TABLE (
  allowed BOOLEAN,
  web_allowed BOOLEAN,
  tier_mode TEXT,
  active_plan TEXT,
  thread_turns_used INTEGER,
  thread_turn_cap INTEGER,
  chats_used_today INTEGER,
  chats_allowed_today INTEGER,
  images_used INTEGER,
  lifetime_images_used INTEGER,
  denial_reason TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row public.kai_daily_usage%ROWTYPE;
  v_platform public.kai_platform_daily_usage%ROWTYPE;
  v_sub public.kai_subscriptions%ROWTYPE;
  v_plan TEXT := 'free';
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_month_start DATE := DATE_TRUNC('month', (NOW() AT TIME ZONE 'Asia/Kolkata'))::DATE;
  v_pass_start DATE := v_month_start;
  v_lifetime_images INTEGER := 0;
  v_month_images INTEGER := 0;
  v_month_searches INTEGER := 0;
  v_month_spent_paise INTEGER := 0;
  v_pass_spent_paise INTEGER := 0;
  v_attach_limit INTEGER := 6;
  v_web_allowed BOOLEAN := FALSE;
  v_tier_mode TEXT := 'fast';
  v_req_paise INTEGER := 8;
  v_thread_order JSONB := '[]'::jsonb;
  v_thread_turns JSONB := '{}'::jsonb;
  v_thread_idx INTEGER := 0;
  v_cur_thread_turns INTEGER := 0;
  v_thread_cap INTEGER := 10;
  v_max_chats INTEGER := 4;
  v_safe_thread TEXT := COALESCE(NULLIF(TRIM(p_thread_id), ''), 'default');
  v_i INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id::text));

  SELECT * INTO v_sub
  FROM public.kai_subscriptions
  WHERE user_id = p_user_id;

  IF FOUND AND v_sub.status = 'active' AND (v_sub.expires_at IS NULL OR v_sub.expires_at > NOW()) THEN
    IF v_sub.plan = 'pro' THEN
      v_plan := 'pro';
      v_attach_limit := 100;
    ELSIF v_sub.plan = 'go' THEN
      v_plan := 'go';
      v_attach_limit := 30;
    ELSIF v_sub.plan = 'shop_pass' THEN
      v_plan := 'shop_pass';
      v_attach_limit := 12;
      v_pass_start := COALESCE((v_sub.updated_at AT TIME ZONE 'Asia/Kolkata')::DATE, v_month_start);
    END IF;
  END IF;

  INSERT INTO public.kai_platform_daily_usage (usage_date, points_used, images_used, web_searches_used, requests_count, spent_paise)
  VALUES (v_today, 0, 0, 0, 0, 0)
  ON CONFLICT (usage_date) DO NOTHING;

  SELECT * INTO v_platform
  FROM public.kai_platform_daily_usage
  WHERE usage_date = v_today
  FOR UPDATE;

  INSERT INTO public.kai_daily_usage (
    user_id, usage_date, points_used, images_used, web_searches_used, messages_count, attachments_used, spent_paise, thread_order, thread_turns
  )
  VALUES (p_user_id, v_today, 0, 0, 0, 0, 0, 0, '[]'::jsonb, '{}'::jsonb)
  ON CONFLICT (user_id, usage_date) DO NOTHING;

  SELECT * INTO v_row
  FROM public.kai_daily_usage
  WHERE user_id = p_user_id AND usage_date = v_today
  FOR UPDATE;

  SELECT COALESCE(SUM(d.images_used), 0)::INTEGER
  INTO v_lifetime_images
  FROM public.kai_daily_usage d
  WHERE d.user_id = p_user_id;

  SELECT
    COALESCE(SUM(d.images_used), 0)::INTEGER,
    COALESCE(SUM(d.web_searches_used), 0)::INTEGER,
    COALESCE(SUM(d.spent_paise), 0)::INTEGER
  INTO v_month_images, v_month_searches, v_month_spent_paise
  FROM public.kai_daily_usage d
  WHERE d.user_id = p_user_id AND d.usage_date >= v_month_start;

  IF v_plan = 'shop_pass' THEN
    SELECT COALESCE(SUM(d.spent_paise), 0)::INTEGER
    INTO v_pass_spent_paise
    FROM public.kai_daily_usage d
    WHERE d.user_id = p_user_id AND d.usage_date >= v_pass_start;
  END IF;

  -- 1. Global free-tier daily fuse (Rs 40/day)
  IF v_plan = 'free' AND COALESCE(v_platform.spent_paise, 0) >= 4000 THEN
    RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'GLOBAL_CAP'::TEXT;
    RETURN;
  END IF;

  -- 2. Image Generation Guard
  IF p_is_image THEN
    IF v_plan = 'free' THEN
      RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'IMAGE_LIMIT'::TEXT;
      RETURN;
    ELSIF v_plan = 'shop_pass' AND COALESCE(v_sub.pass_images_used, 0) >= 2 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'IMAGE_LIMIT'::TEXT;
      RETURN;
    ELSIF v_plan = 'go' AND v_month_images >= 20 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'IMAGE_LIMIT'::TEXT;
      RETURN;
    ELSIF v_plan = 'pro' AND v_month_images >= 80 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'IMAGE_LIMIT'::TEXT;
      RETURN;
    END IF;
  END IF;

  -- 3. Attachment Guard
  IF p_has_attachment AND COALESCE(v_row.attachments_used, 0) >= v_attach_limit THEN
    RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'ATTACHMENT_LIMIT'::TEXT;
    RETURN;
  END IF;

  -- 4. Plan-Specific Limits & Profit-Lock Ceilings
  IF v_plan = 'free' THEN
    v_max_chats := 4;
    v_thread_order := COALESCE(v_row.thread_order, '[]'::jsonb);
    v_thread_turns := COALESCE(v_row.thread_turns, '{}'::jsonb);

    v_thread_idx := 0;
    IF jsonb_array_length(v_thread_order) > 0 THEN
      FOR v_i IN 0..(jsonb_array_length(v_thread_order) - 1) LOOP
        IF v_thread_order->>v_i = v_safe_thread THEN
          v_thread_idx := v_i + 1;
          EXIT;
        END IF;
      END LOOP;
    END IF;

    IF v_thread_idx = 0 THEN
      IF jsonb_array_length(v_thread_order) >= v_max_chats THEN
        RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, 0, 0, jsonb_array_length(v_thread_order), v_max_chats, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
        RETURN;
      END IF;
      v_thread_order := v_thread_order || to_jsonb(v_safe_thread);
      v_thread_idx := jsonb_array_length(v_thread_order);
    END IF;

    v_thread_cap := CASE
      WHEN v_thread_idx = 1 THEN 10
      WHEN v_thread_idx = 2 THEN 8
      WHEN v_thread_idx = 3 THEN 7
      ELSE 5
    END;

    v_cur_thread_turns := COALESCE((v_thread_turns->>v_safe_thread)::INTEGER, 0);
    IF v_cur_thread_turns >= v_thread_cap THEN
      IF v_thread_idx >= v_max_chats THEN
        RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, v_cur_thread_turns, v_thread_cap, jsonb_array_length(v_thread_order), v_max_chats, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
        RETURN;
      ELSE
        RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, v_cur_thread_turns, v_thread_cap, jsonb_array_length(v_thread_order), v_max_chats, v_row.images_used, v_lifetime_images, 'CHAT_TURN_LIMIT'::TEXT;
        RETURN;
      END IF;
    END IF;

    IF COALESCE(v_row.spent_paise, 0) >= 250 OR v_month_spent_paise >= 4500 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, v_cur_thread_turns, v_thread_cap, jsonb_array_length(v_thread_order), v_max_chats, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;

    v_tier_mode := CASE WHEN COALESCE(v_row.spent_paise, 0) >= 110 OR COALESCE(v_row.messages_count, 0) >= 15 THEN 'lean' ELSE 'fast' END;
  ELSIF v_plan = 'shop_pass' THEN
    -- 15-Day Shop Student Pass: 55 daily questions across uninterrupted chats, 12 daily uploads, 2 total images, Rs 45 pass ceiling
    v_max_chats := 999;
    v_thread_cap := 999;
    IF COALESCE(v_row.messages_count, 0) >= 55
       OR COALESCE(v_row.spent_paise, 0) >= 400
       OR v_pass_spent_paise >= 4500 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, 0, 999, 1, 999, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;
    v_tier_mode := CASE WHEN COALESCE(v_row.messages_count, 0) >= 28 OR v_pass_spent_paise >= 3000 THEN 'lean' ELSE 'fast' END;
  ELSIF v_plan = 'go' THEN
    v_max_chats := 999;
    v_thread_cap := 999;
    IF v_month_spent_paise >= 15000 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'throttled'::TEXT, v_plan, 0, 999, 1, 999, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;
    v_tier_mode := CASE WHEN v_month_spent_paise >= 11000 THEN 'throttled' ELSE 'fast' END;
  ELSE
    v_max_chats := 999;
    v_thread_cap := 999;
    IF v_month_spent_paise >= 58000 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'throttled'::TEXT, v_plan, 0, 999, 1, 999, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;
    v_tier_mode := CASE WHEN v_month_spent_paise >= 38000 THEN 'throttled' ELSE 'fast' END;
  END IF;

  -- 5. Live Web Search Eligibility (Paid Go & Pro only)
  IF p_is_web THEN
    IF v_plan = 'go' THEN
      v_web_allowed := (v_month_searches < 60);
    ELSIF v_plan = 'pro' THEN
      v_web_allowed := (v_month_searches < 200);
    ELSE
      v_web_allowed := FALSE;
    END IF;
  END IF;

  -- 6. Estimate spend in paise upfront
  IF p_is_image THEN
    v_req_paise := 335;
  ELSE
    IF v_plan = 'pro' AND v_tier_mode = 'fast' THEN
      v_req_paise := GREATEST(12, ROUND(14 + (LEAST(p_est_input_chars, 24000)::NUMERIC / 4000.0) * 18))::INTEGER;
    ELSE
      v_req_paise := GREATEST(5, ROUND(6 + (LEAST(p_est_input_chars, 24000)::NUMERIC / 4000.0) * 6))::INTEGER;
    END IF;
    IF v_web_allowed THEN
      v_req_paise := v_req_paise + 120;
    END IF;
  END IF;

  IF NOT p_is_image AND v_plan = 'free' THEN
    v_cur_thread_turns := v_cur_thread_turns + 1;
    v_thread_turns := jsonb_set(v_thread_turns, ARRAY[v_safe_thread], to_jsonb(v_cur_thread_turns), TRUE);
  END IF;

  IF p_is_image AND v_plan = 'shop_pass' THEN
    UPDATE public.kai_subscriptions
    SET pass_images_used = COALESCE(pass_images_used, 0) + 1
    WHERE user_id = p_user_id;
  END IF;

  UPDATE public.kai_daily_usage
  SET
    points_used = v_row.points_used + CASE WHEN p_is_image THEN 25 WHEN p_has_attachment THEN 10 WHEN v_web_allowed THEN 10 ELSE 1 END,
    images_used = v_row.images_used + CASE WHEN p_is_image THEN 1 ELSE 0 END,
    web_searches_used = v_row.web_searches_used + CASE WHEN v_web_allowed THEN 1 ELSE 0 END,
    attachments_used = COALESCE(v_row.attachments_used, 0) + CASE WHEN p_has_attachment THEN 1 ELSE 0 END,
    messages_count = v_row.messages_count + 1,
    spent_paise = COALESCE(v_row.spent_paise, 0) + v_req_paise,
    thread_order = v_thread_order,
    thread_turns = v_thread_turns,
    updated_at = NOW()
  WHERE id = v_row.id;

  UPDATE public.kai_platform_daily_usage
  SET
    points_used = v_platform.points_used + CASE WHEN p_is_image THEN 25 WHEN p_has_attachment THEN 10 WHEN v_web_allowed THEN 10 ELSE 1 END,
    images_used = v_platform.images_used + CASE WHEN p_is_image THEN 1 ELSE 0 END,
    web_searches_used = v_platform.web_searches_used + CASE WHEN v_web_allowed THEN 1 ELSE 0 END,
    requests_count = v_platform.requests_count + 1,
    spent_paise = COALESCE(v_platform.spent_paise, 0) + v_req_paise,
    updated_at = NOW()
  WHERE usage_date = v_today;

  RETURN QUERY SELECT
    TRUE,
    v_web_allowed,
    v_tier_mode,
    v_plan,
    v_cur_thread_turns,
    v_thread_cap,
    jsonb_array_length(v_thread_order),
    v_max_chats,
    (v_row.images_used + CASE WHEN p_is_image THEN 1 ELSE 0 END),
    (v_lifetime_images + CASE WHEN p_is_image THEN 1 ELSE 0 END),
    NULL::TEXT;
END;
$$;
