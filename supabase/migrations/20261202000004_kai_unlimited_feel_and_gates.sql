-- Everyday Free 30/day Pool (10 -> 8 -> 7 -> 5) + 6 Uploads/day + Paid-Only Image Gen + Paid-Only Web Search + Rs 45/mo Abuser Fuse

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
  v_lifetime_images INTEGER := 0;
  v_month_images INTEGER := 0;
  v_month_searches INTEGER := 0;
  v_month_spent_paise INTEGER := 0;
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

  -- Check active paid subscription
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

  -- 1. Global free-tier daily fuse (Rs 40/day max across all free accounts combined)
  IF v_plan = 'free' AND COALESCE(v_platform.spent_paise, 0) >= 4000 THEN
    RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'GLOBAL_CAP'::TEXT;
    RETURN;
  END IF;

  -- 2. Image Generation Guard (Paid plans only on Free -> prompts Upgrade to KΛI Go)
  IF p_is_image THEN
    IF v_plan = 'free' THEN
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

  -- 3. Attachment Guard (Free: 6 photo/PDF/Office uploads per day; never blocks plain text)
  IF p_has_attachment AND COALESCE(v_row.attachments_used, 0) >= v_attach_limit THEN
    RETURN QUERY SELECT FALSE, FALSE, 'fast'::TEXT, v_plan, 0, 0, 0, 0, v_row.images_used, v_lifetime_images, 'ATTACHMENT_LIMIT'::TEXT;
    RETURN;
  END IF;

  -- 4. Plan-Specific Limits & Profit-Lock Ceilings
  IF v_plan = 'free' THEN
    -- Everyday generous free pool: Chat1=10, Chat2=8, Chat3=7, Chat4=5 (30/day across 4 chats)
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

    -- Silent safety fuses: Rs 2.50/day AND Rs 45/month max per free user
    IF COALESCE(v_row.spent_paise, 0) >= 250 OR v_month_spent_paise >= 4500 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'lean'::TEXT, v_plan, v_cur_thread_turns, v_thread_cap, jsonb_array_length(v_thread_order), v_max_chats, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;

    v_tier_mode := CASE WHEN COALESCE(v_row.spent_paise, 0) >= 110 OR COALESCE(v_row.messages_count, 0) >= 15 THEN 'lean' ELSE 'fast' END;
  ELSIF v_plan = 'go' THEN
    v_max_chats := 999;
    v_thread_cap := 999;
    -- Paid Go (Rs 229 -> Rs 224 net): step down at Rs 110, HARD STOP at Rs 150
    IF v_month_spent_paise >= 15000 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'throttled'::TEXT, v_plan, 0, 999, 1, 999, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;
    v_tier_mode := CASE WHEN v_month_spent_paise >= 11000 THEN 'throttled' ELSE 'fast' END;
  ELSE
    v_max_chats := 999;
    v_thread_cap := 999;
    -- Paid Pro (Rs 899 -> Rs 881 net): step down to Flash-Lite at Rs 380, HARD STOP at Rs 580
    IF v_month_spent_paise >= 58000 THEN
      RETURN QUERY SELECT FALSE, FALSE, 'throttled'::TEXT, v_plan, 0, 999, 1, 999, v_row.images_used, v_lifetime_images, 'QUOTA_EXCEEDED'::TEXT;
      RETURN;
    END IF;
    v_tier_mode := CASE WHEN v_month_spent_paise >= 38000 THEN 'throttled' ELSE 'fast' END;
  END IF;

  -- 5. Live Web Search Eligibility (Paid plans only; Free gets instant Rs 0 honest notice)
  IF p_is_web THEN
    IF v_plan = 'go' THEN
      v_web_allowed := (v_month_searches < 60);
    ELSIF v_plan = 'pro' THEN
      v_web_allowed := (v_month_searches < 200);
    ELSE
      v_web_allowed := FALSE;
    END IF;
  END IF;

  -- 6. Estimate spend in paise upfront for atomic ceiling reservation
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
