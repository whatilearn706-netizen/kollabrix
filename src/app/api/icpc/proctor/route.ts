import { NextRequest, NextResponse } from 'next/server';
import { ProctorIncident, ProctorLiveStats, ProctorViolationType, ActiveProctorSession, ContestSubmission } from '@/types/icpc';
import {
  getMasterControlSubkey,
  getPrivateServerConfigSubkey,
  updateMasterControlSubkey,
  updatePrivateServerConfigSubkey,
} from '@/lib/admin/masterConfigStorage';
import { verifyAdminSession } from '@/lib/admin/adminAuth';
import { checkUserOrCampusRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import { sendTelegramIcpcAlert } from '@/lib/security/telegramAlert';
import {
  getStrictServiceClient,
  isVerifiedFacultyUser,
  resolveVerifiedSupabaseUser,
  verifySubmissionToken,
} from '@/lib/security/serverAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

let memoryIncidents: ProctorIncident[] = [];
let memoryActiveSessions: Record<string, ActiveProctorSession> = {};
let lastDbSessionFlush = 0;

function getSupabaseAdmin() {
  return getStrictServiceClient();
}

async function getTelegramConfig(): Promise<{ botToken: string; chatId: string; configured: boolean }> {
  try {
    const icpcTg = await getPrivateServerConfigSubkey<{ botToken?: string; chatId?: string }>('icpc_telegram_config', {});
    if (icpcTg?.botToken && icpcTg?.chatId) {
      return { botToken: icpcTg.botToken.trim(), chatId: icpcTg.chatId.trim(), configured: true };
    }
    const watchdog = await getPrivateServerConfigSubkey<{ telegramBotToken?: string; telegramChatId?: string }>('security', {});
    if (watchdog?.telegramBotToken && watchdog?.telegramChatId) {
      return { botToken: watchdog.telegramBotToken.trim(), chatId: watchdog.telegramChatId.trim(), configured: true };
    }
  } catch (err) {
    console.warn('Error reading telegram config:', err);
  }
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const envChat = process.env.TELEGRAM_CHAT_ID?.trim() || '';
  return {
    botToken: envToken,
    chatId: envChat,
    configured: Boolean(envToken && envChat),
  };
}

async function loadProctorIncidents(): Promise<ProctorIncident[]> {
  if (memoryIncidents.length > 0) return memoryIncidents;
  try {
    const client = getSupabaseAdmin();
    if (!client) return memoryIncidents;
    const { data } = await client.from('platform_settings').select('value').eq('key', 'icpc_proctor_incidents').maybeSingle();
    if (Array.isArray(data?.value) && data.value.length > 0) {
      memoryIncidents = data.value;
      return memoryIncidents;
    }
  } catch (err) {
    console.warn('Error reading icpc_proctor_incidents:', err);
  }
  return memoryIncidents;
}

async function saveProctorIncidents(incidents: ProctorIncident[]): Promise<void> {
  memoryIncidents = incidents;
  try {
    const client = getSupabaseAdmin();
    if (!client) return;
    const trimmed = incidents.slice(0, 100); // Keep max 100 recent incidents to prevent DB egress bloat
    await client.from('platform_settings').upsert({
      key: 'icpc_proctor_incidents',
      value: trimmed,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Error saving icpc_proctor_incidents to dedicated row:', err);
  }
}

let lastActiveSessionsLoad = 0;
async function loadActiveSessions(): Promise<Record<string, ActiveProctorSession>> {
  const now = Date.now();
  if (Object.keys(memoryActiveSessions).length > 0 && now - lastActiveSessionsLoad < 1500) {
    return memoryActiveSessions;
  }
  lastActiveSessionsLoad = now;
  try {
    const client = getSupabaseAdmin();
    if (!client) return memoryActiveSessions;
    const { data } = await client.from('platform_settings').select('value').eq('key', 'icpc_active_proctor_sessions').maybeSingle();
    if (data?.value && typeof data.value === 'object') {
      memoryActiveSessions = data.value;
      return memoryActiveSessions;
    }
  } catch (err) {
    console.warn('Error reading icpc_active_proctor_sessions:', err);
  }
  return memoryActiveSessions;
}

async function saveActiveSessions(sessions: Record<string, ActiveProctorSession>, forceFlush = false): Promise<void> {
  memoryActiveSessions = sessions;
  const now = Date.now();
  // Throttle database persistence to at most once per 2 seconds so live frames update smoothly
  if (!forceFlush && (now - lastDbSessionFlush < 2000)) {
    return;
  }
  lastDbSessionFlush = now;

  try {
    const client = getSupabaseAdmin();
    if (!client) return;
    const cleanMap: Record<string, ActiveProctorSession> = {};
    for (const [k, s] of Object.entries(sessions)) {
      if (now - new Date(s.lastHeartbeat).getTime() < 10 * 60 * 1000) {
        // Strip heavy ephemeral base64 frames before persisting to SQL so database never bloats under 1000+ users
        const { sideCameraSnapshot: _, ...persisted } = s;
        cleanMap[k] = persisted;
      }
    }
    await client.from('platform_settings').upsert({
      key: 'icpc_active_proctor_sessions',
      value: cleanMap,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Error saving icpc_active_proctor_sessions:', err);
  }
}

let memoryVerifiedSubmissions: ContestSubmission[] = [];

async function loadVerifiedSubmissions(): Promise<ContestSubmission[]> {
  if (memoryVerifiedSubmissions.length > 0) return memoryVerifiedSubmissions;
  try {
    const client = getSupabaseAdmin();
    if (!client) return memoryVerifiedSubmissions;
    const { data } = await client.from('platform_settings').select('value').eq('key', 'icpc_verified_submissions').maybeSingle();
    if (Array.isArray(data?.value)) {
      memoryVerifiedSubmissions = data.value;
      return memoryVerifiedSubmissions;
    }
  } catch (err) {
    console.warn('Error reading icpc_verified_submissions:', err);
  }
  return memoryVerifiedSubmissions;
}

async function saveVerifiedSubmissions(subs: ContestSubmission[]): Promise<void> {
  memoryVerifiedSubmissions = subs;
  try {
    const client = getSupabaseAdmin();
    if (!client) return;
    const trimmed = subs.slice(0, 300);
    await client.from('platform_settings').upsert({
      key: 'icpc_verified_submissions',
      value: trimmed,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Error saving icpc_verified_submissions:', err);
  }
}

async function loadMeetingUrl(): Promise<string> {
  try {
    return await getMasterControlSubkey<string>('icpc_proctor_meeting_url', '');
  } catch {
    return '';
  }
}

// ── GET: Read proctor incidents, live stats, and active sessions (Faculty/Admin only) ──
export async function GET(request: NextRequest) {
  try {
    const meetingUrl = await loadMeetingUrl();
    const adminAuth = await verifyAdminSession(request);
    const { user } = await resolveVerifiedSupabaseUser(request);
    const isFaculty = user?.id ? await isVerifiedFacultyUser(user.id) : false;

    // Non-admin/non-faculty callers receive ONLY public proctor meeting link (zero snapshots/emails/tokens/submissions)
    if (!adminAuth.authorized && !isFaculty) {
      return NextResponse.json({
        success: true,
        incidents: [],
        activeSessions: [],
        submissions: [],
        proctorMeetingUrl: meetingUrl,
        count: 0,
      });
    }

    const incidents = await loadProctorIncidents();
    const activeMap = await loadActiveSessions();
    const submissions = await loadVerifiedSubmissions();

    // Active within the last 25 seconds and not explicitly exited
    const now = Date.now();
    // Build active session list with cross-referenced incident status
    const studentIncidentCounts: Record<string, number> = {};
    for (const inc of incidents) {
      const sid = (inc.studentId || inc.studentName || '').toLowerCase().trim();
      if (sid && !inc.resolved) {
        studentIncidentCounts[sid] = (studentIncidentCounts[sid] || 0) + 1;
      }
    }

    const activeSessionsList = Object.values(activeMap)
      .filter((s) => s.status !== 'exited' && now - new Date(s.lastHeartbeat).getTime() < 25 * 1000)
      .map((s) => {
        const sid = (s.studentId || '').toLowerCase().trim();
        const sname = (s.studentName || '').toLowerCase().trim();
        const incCount = studentIncidentCounts[sid] || studentIncidentCounts[sname] || 0;
        const totalWarn = Math.max(s.warningCount || 0, incCount);
        const isAlert = totalWarn > 0 || s.status === 'cautioned' || s.status === 'demolished';

        return {
          ...s,
          warningCount: totalWarn,
          status: s.status === 'demolished' ? 'demolished' : isAlert ? 'cautioned' : s.status || 'active',
        };
      });

    const stats: ProctorLiveStats = {
      activeSessions: activeSessionsList.length,
      totalViolations: incidents.length,
      phoneViolations: incidents.filter((i) => i.violationType === 'PHONE_DETECTED').length,
      screenViolations: incidents.filter(
        (i) => i.violationType === 'FULLSCREEN_EXIT' || i.violationType === 'TAB_SWITCH' || i.violationType === 'SCREEN_SHARE_STOPPED'
      ).length,
      gazeViolations: incidents.filter((i) => i.violationType === 'GAZE_DEVIATION').length,
      pasteViolations: incidents.filter((i) => i.violationType === 'SUSPICIOUS_PASTE').length,
      flaggedStudentsCount: new Set(incidents.map((i) => i.studentId || i.studentName)).size,
    };

    const tgConfig = await getTelegramConfig();
    const telegramStatus = {
      configured: tgConfig.configured,
      botTokenMasked: tgConfig.botToken ? `${tgConfig.botToken.slice(0, 6)}...${tgConfig.botToken.slice(-4)}` : '',
      chatIdMasked: tgConfig.chatId ? `${tgConfig.chatId.slice(0, 3)}***${tgConfig.chatId.slice(-2)}` : '',
    };

    return NextResponse.json({
      success: true,
      incidents,
      stats,
      activeSessions: activeSessionsList,
      submissions,
      proctorMeetingUrl: meetingUrl,
      telegramConfig: telegramStatus,
      count: incidents.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch proctor logs' },
      { status: 500 }
    );
  }
}

// ── POST: Log incident, heartbeat, admin caution, or demolish ─────────────────
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const { action, studentId: reqStudentId, userId: reqUserId } = body;

    // Rate-limit per user / student (allows 1000+ students on campus Wi-Fi)
    const targetUser = reqStudentId || reqUserId || null;
    const rateCheck = checkUserOrCampusRateLimit(
      targetUser,
      ip,
      120, // 120 actions per minute per student
      60 * 1000,
      10000, // Campus NAT ceiling
      60 * 1000
    );
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Proctor telemetry rate limit reached. Please throttle.' },
        { status: 429 }
      );
    }

    // 0a. Admin action: Save Telegram Configuration
    if (action === 'save_telegram_config') {
      const auth = await verifyAdminSession(request);
      if (!auth.authorized) {
        return NextResponse.json({ error: 'Unauthorized: Admin authentication required.' }, { status: 401 });
      }
      const { botToken = '', chatId = '' } = body;
      await updatePrivateServerConfigSubkey('icpc_telegram_config', {
        botToken: typeof botToken === 'string' ? botToken.trim() : '',
        chatId: typeof chatId === 'string' ? chatId.trim() : '',
      });
      return NextResponse.json({ success: true, message: 'Telegram alert configuration saved successfully.' });
    }

    // 0b. Admin action: Test Telegram Alert
    if (action === 'telegram_test') {
      const auth = await verifyAdminSession(request);
      if (!auth.authorized) {
        return NextResponse.json({ error: 'Unauthorized: Admin authentication required.' }, { status: 401 });
      }
      const tg = await getTelegramConfig();
      if (!tg.configured) {
        return NextResponse.json({
          success: false,
          error: 'Telegram is not configured. Please enter a valid Telegram Bot Token and Chat ID.',
        }, { status: 400 });
      }

      const testResult = await sendTelegramIcpcAlert({
        studentName: 'Admin Diagnostic Test',
        studentId: 'admin-test',
        contestTitle: 'Competitive Practice Proctor System Verification',
        college: 'Kollabrix System Watchdog',
        event: 'started',
        details: '🔔 Real-Time Proctor Alert Test: Telegram connection is ACTIVE. You will receive live contestant notifications here with 1-click live screen inspection links!',
        botToken: tg.botToken,
        chatId: tg.chatId,
      });

      if (!testResult.success) {
        return NextResponse.json({
          success: false,
          error: testResult.reason || (testResult as any).error || 'Telegram API failed to deliver message.',
        }, { status: 400 });
      }

      return NextResponse.json({ success: true, message: 'Telegram test message successfully sent! Check your Telegram app.' });
    }

    // 1a. Contestant enters arena fresh or starts new attempt - resets any stale status
    if (action === 'init_session') {
      const {
        studentId = 'anonymous',
        studentName = 'Contestant',
        studentEmail,
        college,
        contestId = 'icpc-arena',
        contestTitle = 'ICPC Contest',
      } = body;

      const activeMap = await loadActiveSessions();
      activeMap[studentId] = {
        id: studentId,
        studentId,
        studentName,
        studentEmail,
        college,
        contestId,
        contestTitle,
        problemTitle: '',
        warningCount: 0,
        status: 'active',
        startedNotified: true,
        lastHeartbeat: new Date().toISOString(),
      };
      await saveActiveSessions(activeMap);
      return NextResponse.json({ success: true, status: 'active' });
    }

    // 1a-2. Contestant leaves or closes arena - immediately removes their live screen from faculty & admin
    if (action === 'exit_session' || action === 'leave_arena') {
      const { studentId } = body;
      if (studentId) {
        const activeMap = await loadActiveSessions();
        if (activeMap[studentId]) {
          delete activeMap[studentId];
          await saveActiveSessions(activeMap, true);
        }
      }
      return NextResponse.json({ success: true, message: 'Session exited cleanly' });
    }

    // 1a-3. Record verified submission for faculty desk (STRICT: requires valid Judge0 Accepted HMAC token)
    if (action === 'record_submission') {
      const { user } = await resolveVerifiedSupabaseUser(request);
      if (!user) {
        return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
      }

      const {
        contestId,
        contestTitle,
        problemId,
        problemTitle,
        studentName,
        college,
        language,
        code,
        verdict,
        runtime,
        memory,
        verifiedSubmissionToken,
      } = body;

      if (
        verdict !== 'Accepted' ||
        !contestId ||
        !problemId ||
        !verifySubmissionToken(verifiedSubmissionToken, user.id, String(contestId), String(problemId))
      ) {
        return NextResponse.json(
          { success: false, message: 'Server-verified Accepted submission token required.' },
          { status: 403 }
        );
      }

      const allSubs = await loadVerifiedSubmissions();
      const newSub: ContestSubmission = {
        id: `sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        contestId,
        contestTitle: contestTitle || 'ICPC Contest',
        problemId: problemId || '',
        problemTitle: problemTitle || 'Problem',
        studentId: user.id,
        studentName: studentName || user.email?.split('@')[0] || 'Contestant',
        studentEmail: user.email,
        college: college || 'Collegiate Network',
        language: language || 'C++',
        code: typeof code === 'string' ? code.slice(0, 10000) : '',
        verdict: 'Accepted',
        runtime: runtime || '0.00s',
        memory: memory || '0 KB',
        submittedAt: new Date().toISOString(),
        pointsEarned: 100,
      };

      const filtered = allSubs.filter(
        (s) => !(s.contestId === contestId && s.problemId === problemId && s.studentId === user.id)
      );
      await saveVerifiedSubmissions([newSub, ...filtered]);
      return NextResponse.json({ success: true, submission: newSub });
    }

    // 1b. Heartbeat from student client
    if (action === 'heartbeat') {
      const {
        studentId = 'anonymous',
        studentName = 'Contestant',
        studentEmail,
        college,
        contestId = 'icpc-arena',
        contestTitle = 'ICPC Contest',
        problemTitle,
        warningCount = 0,
        screenSnapshot,
      } = body;

      const activeMap = await loadActiveSessions();
      const isFirstEntry = !activeMap[studentId] || !activeMap[studentId].startedNotified;

      const existing = activeMap[studentId] || {
        id: studentId,
        studentId,
        studentName,
        studentEmail,
        college,
        contestId,
        contestTitle,
        problemTitle,
        warningCount: 0,
        status: 'active',
        startedNotified: false,
        lastHeartbeat: new Date().toISOString(),
      };

      const cautionMessage = existing.cautionMessage;
      let isDemolished = false;

      // Check if student was demolished by proctor in this active session
      if (existing.status === 'demolished') {
        const timeSinceHeartbeat = Date.now() - new Date(existing.lastHeartbeat).getTime();
        const isSameContest = existing.contestId === contestId;
        // Only enforce demolished if it is the SAME contest and was within the active session window (< 90s)
        if (isSameContest && timeSinceHeartbeat < 90 * 1000) {
          isDemolished = true;
        } else {
          // Stale demolished status or new contest - auto-heal to active
          existing.status = 'active';
          existing.warningCount = 0;
          isDemolished = false;
        }
      }

      // Clear caution once read so it triggers modal once
      if (existing.cautionMessage) {
        existing.cautionMessage = undefined;
      }

      existing.studentName = studentName || existing.studentName;
      existing.college = college || existing.college;
      existing.contestId = contestId || existing.contestId;
      existing.contestTitle = contestTitle || existing.contestTitle;
      existing.problemTitle = problemTitle || existing.problemTitle;
      const clientWarnings = Number(warningCount) || 0;
      existing.warningCount = Math.max(existing.warningCount || 0, clientWarnings);
      if (existing.warningCount > 0 && existing.status !== 'demolished') {
        existing.status = 'cautioned';
      }
      existing.lastHeartbeat = new Date().toISOString();
      if (typeof screenSnapshot === 'string' && screenSnapshot.startsWith('data:image/')) {
        existing.screenSnapshot = screenSnapshot;
      }

      // Send instant Telegram alert to admin when a contestant enters the arena
      if (isFirstEntry) {
        existing.startedNotified = true;
        getTelegramConfig().then((tg) => {
          if (tg.configured) {
            sendTelegramIcpcAlert({
              studentName: existing.studentName,
              studentId: existing.studentId,
              contestTitle: existing.contestTitle,
              college: existing.college,
              problemTitle: existing.problemTitle,
              event: 'started',
              botToken: tg.botToken,
              chatId: tg.chatId,
            }).catch((e) => console.warn('Failed to send entry Telegram alert:', e));
          }
        }).catch(() => {});
      }

      activeMap[studentId] = existing;
      await saveActiveSessions(activeMap);

      // Tolerate normal cellular packet jitter/reconnects: 25s window for heartbeats sent every 3s
      const isSideCamActive = Boolean(
        existing.sideCameraConnected &&
        existing.sideCameraLastHeartbeat &&
        Date.now() - new Date(existing.sideCameraLastHeartbeat).getTime() < 25000
      );

      return NextResponse.json({
        success: true,
        cautionMessage,
        isDemolished,
        sideCameraConnected: isSideCamActive,
      });
    }

    // 1b. Side Camera Heartbeat from contestant's mobile phone (ultra-lightweight status, no heavy base64 over HTTP)
    if (action === 'sidecam_heartbeat') {
      const { studentId, connected = true } = body;
      if (!studentId) {
        return NextResponse.json({ error: 'studentId required' }, { status: 400 });
      }
      const activeMap = await loadActiveSessions();
      if (!activeMap[studentId]) {
        activeMap[studentId] = {
          id: studentId,
          studentId,
          studentName: studentId,
          contestId: 'icpc-arena',
          contestTitle: 'ICPC Contest',
          warningCount: 0,
          status: 'active',
          startedNotified: true,
          lastHeartbeat: new Date().toISOString(),
          sideCameraConnected: Boolean(connected),
          sideCameraLastHeartbeat: new Date().toISOString(),
        };
      } else {
        activeMap[studentId].lastHeartbeat = new Date().toISOString();
        activeMap[studentId].sideCameraConnected = Boolean(connected);
        activeMap[studentId].sideCameraLastHeartbeat = new Date().toISOString();
      }
      await saveActiveSessions(activeMap);
      return NextResponse.json({ success: true, connected: Boolean(connected) });
    }

    // 2. Admin / Faculty action: Give Caution to student
    if (action === 'caution') {
      const adminAuth = await verifyAdminSession(request);
      const { user } = await resolveVerifiedSupabaseUser(request);
      const isFaculty = user?.id ? await isVerifiedFacultyUser(user.id) : false;
      if (!adminAuth.authorized && !isFaculty) {
        return NextResponse.json({ error: 'Forbidden: Proctor or admin role required.' }, { status: 403 });
      }
      const { studentId, message = 'Proctor Warning: Academic integrity caution issued by faculty proctor.' } = body;
      const activeMap = await loadActiveSessions();
      if (!activeMap[studentId]) {
        activeMap[studentId] = {
          id: studentId,
          studentId,
          studentName: studentId,
          contestId: 'icpc-arena',
          contestTitle: 'ICPC Contest',
          warningCount: 0,
          status: 'cautioned',
          startedNotified: true,
          lastHeartbeat: new Date().toISOString(),
          cautionMessage: message,
        };
      } else {
        activeMap[studentId].status = 'cautioned';
        activeMap[studentId].cautionMessage = message;
      }
      await saveActiveSessions(activeMap);
      return NextResponse.json({ success: true, message: 'Caution alert successfully sent to student.' });
    }

    // 3. Admin / Faculty action: Demolish / Disqualify contestant session
    if (action === 'demolish') {
      const adminAuth = await verifyAdminSession(request);
      const { user } = await resolveVerifiedSupabaseUser(request);
      const isFaculty = user?.id ? await isVerifiedFacultyUser(user.id) : false;
      if (!adminAuth.authorized && !isFaculty) {
        return NextResponse.json({ error: 'Forbidden: Proctor or admin role required.' }, { status: 403 });
      }
      const { studentId, reason = 'Session forcefully demolished and contestant disqualified by faculty administrator.' } = body;
      const activeMap = await loadActiveSessions();
      const target = activeMap[studentId];

      if (target) {
        target.status = 'demolished';
      } else {
        activeMap[studentId] = {
          id: studentId,
          studentId,
          studentName: studentId,
          contestId: 'icpc-arena',
          contestTitle: 'ICPC Contest',
          warningCount: 10,
          status: 'demolished',
          startedNotified: true,
          lastHeartbeat: new Date().toISOString(),
        };
      }
      await saveActiveSessions(activeMap);

      const newIncident: ProctorIncident = {
        id: `proc-demolish-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId,
        studentName: target?.studentName || studentId,
        studentEmail: target?.studentEmail,
        college: target?.college,
        contestId: target?.contestId || 'icpc-arena',
        contestTitle: target?.contestTitle || 'ICPC Contest',
        problemTitle: target?.problemTitle,
        violationType: 'SCREEN_SHARE_STOPPED',
        details: reason,
        timestamp: new Date().toISOString(),
        warningCount: 10,
        severity: 'critical',
        screenSnapshot: target?.screenSnapshot,
      };

      const currentIncidents = await loadProctorIncidents();
      await saveProctorIncidents([newIncident, ...currentIncidents]);

      // Trigger Telegram demolish alert
      getTelegramConfig().then((tg) => {
        if (tg.configured) {
          sendTelegramIcpcAlert({
            studentName: target?.studentName || studentId,
            studentId,
            contestTitle: target?.contestTitle || 'ICPC Contest',
            college: target?.college,
            event: 'demolished',
            details: reason,
            botToken: tg.botToken,
            chatId: tg.chatId,
          }).catch((e) => console.warn('Failed to send demolish Telegram alert:', e));
        }
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        message: 'Contestant session demolished and disqualified.',
      });
    }

    // 4. Admin / Faculty action: Update External Proctor Meeting URL (Zoom/Meet/Discord)
    if (action === 'update_meeting_url') {
      const adminAuth = await verifyAdminSession(request);
      const { user } = await resolveVerifiedSupabaseUser(request);
      const isFaculty = user?.id ? await isVerifiedFacultyUser(user.id) : false;
      if (!adminAuth.authorized && !isFaculty) {
        return NextResponse.json({ error: 'Forbidden: Proctor or admin role required.' }, { status: 403 });
      }
      const { meetingUrl } = body;
      await updateMasterControlSubkey('icpc_proctor_meeting_url', typeof meetingUrl === 'string' ? meetingUrl.trim() : '');
      return NextResponse.json({ success: true, meetingUrl: meetingUrl || '' });
    }

    // 5. Standard incident logging (default)
    const {
      studentId = 'anonymous',
      studentName = 'Contestant',
      studentEmail,
      college,
      contestId = 'icpc-arena',
      contestTitle = 'ICPC Contest',
      problemId,
      problemTitle,
      violationType = 'FULLSCREEN_EXIT',
      details = 'Security incident recorded',
      warningCount = 1,
      severity = 'medium',
      screenSnapshot,
    } = body;

    const newIncident: ProctorIncident = {
      id: `proc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId,
      studentName,
      studentEmail,
      college,
      contestId,
      contestTitle,
      problemId,
      problemTitle,
      violationType: violationType as ProctorViolationType,
      details,
      timestamp: new Date().toISOString(),
      warningCount: Number(warningCount) || 1,
      severity: severity as any,
      resolved: false,
      screenSnapshot: typeof screenSnapshot === 'string' && screenSnapshot.startsWith('data:image/') ? screenSnapshot : undefined,
    };

    const currentIncidents = await loadProctorIncidents();
    const updated = [newIncident, ...currentIncidents];
    await saveProctorIncidents(updated);

    // Notify admin on Telegram for phone detection or critical violations
    if (violationType === 'PHONE_DETECTED' || severity === 'critical') {
      getTelegramConfig().then((tg) => {
        if (tg.configured) {
          sendTelegramIcpcAlert({
            studentName,
            studentId,
            contestTitle,
            college,
            problemTitle,
            event: 'violation',
            details: `${violationType}: ${details}`,
            botToken: tg.botToken,
            chatId: tg.chatId,
          }).catch((e) => console.warn('Telegram violation alert failed:', e));
        }
      }).catch(() => {});
    }

    // Update active map with the violation info and force immediate disk flush
    const activeMap = await loadActiveSessions();
    const currentWarnings = Number(warningCount) || 1;
    if (!activeMap[studentId]) {
      activeMap[studentId] = {
        id: studentId,
        studentId,
        studentName: studentName || studentId,
        studentEmail,
        college,
        contestId: contestId || 'icpc-arena',
        contestTitle: contestTitle || 'ICPC Contest',
        problemTitle,
        warningCount: currentWarnings,
        status: 'cautioned',
        startedNotified: true,
        lastHeartbeat: new Date().toISOString(),
        screenSnapshot: typeof screenSnapshot === 'string' && screenSnapshot.startsWith('data:image/') ? screenSnapshot : undefined,
      };
    } else {
      activeMap[studentId].warningCount = Math.max(activeMap[studentId].warningCount || 0, currentWarnings);
      if (activeMap[studentId].status !== 'demolished') {
        activeMap[studentId].status = 'cautioned';
      }
      activeMap[studentId].lastHeartbeat = new Date().toISOString();
      if (typeof screenSnapshot === 'string' && screenSnapshot.startsWith('data:image/')) {
        activeMap[studentId].screenSnapshot = screenSnapshot;
      }
    }
    await saveActiveSessions(activeMap, true);

    const totalWarningsForStudent = updated.filter(
      (i) => (i.studentId === studentId || i.studentName === studentName) && !i.resolved
    ).length;

    return NextResponse.json({
      success: true,
      incident: newIncident,
      totalWarningsForStudent,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to record proctor telemetry' },
      { status: 500 }
    );
  }
}

// ── DELETE: Clear / Resolve incidents (Admin action) ──────────────────────────
export async function DELETE(request: NextRequest) {
  try {
    const auth = await verifyAdminSession(request);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized: Admin authentication required.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const incidentId = searchParams.get('id');
    const studentId = searchParams.get('studentId');
    const clearAll = searchParams.get('all') === 'true';

    let current = await loadProctorIncidents();

    if (clearAll) {
      current = [];
    } else if (incidentId) {
      current = current.filter((i) => i.id !== incidentId);
    } else if (studentId) {
      current = current.filter((i) => i.studentId !== studentId && i.studentName !== studentId);
    }

    await saveProctorIncidents(current);

    return NextResponse.json({
      success: true,
      message: 'Proctor logs successfully updated.',
      remaining: current.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete proctor logs' },
      { status: 500 }
    );
  }
}
