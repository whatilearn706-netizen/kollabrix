import { NextRequest, NextResponse } from 'next/server';
import { getRoom, saveRoom, getAllActiveRooms, deleteRoom, ArenaRoom, ArenaPlayer } from '@/lib/arena/roomStorage';
import { DEFAULT_ARENA_QUESTIONS, DuelQuestion } from '@/types/arenaDuel';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { selectBestQuestion } from '@/lib/arena/questionSelector';
import { verifyAdminSession } from '@/lib/admin/adminAuth';
import { resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

// GET: Fetch room status by code, or list all active rooms for Admin Desk
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code') || searchParams.get('room') || searchParams.get('roomCode');
    const isList = searchParams.get('list') === 'true' || searchParams.get('all') === 'true';

    if (isList) {
      const auth = await verifyAdminSession(request);
      if (!auth.authorized) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
      }
      const allRoomsMap = await getAllActiveRooms();
      const rooms: ArenaRoom[] = Object.values(allRoomsMap).sort(
        (a: ArenaRoom, b: ArenaRoom) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      return NextResponse.json(
        { success: true, rooms },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          },
        }
      );
    }

    if (!code) {
      return NextResponse.json({ success: false, error: 'Room code is required' }, { status: 400 });
    }

    const room = await getRoom(code);
    if (!room) {
      return NextResponse.json({ success: false, error: `Room ${code.toUpperCase()} not found` }, { status: 404 });
    }

    return NextResponse.json(
      { success: true, room },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// POST: Host creates or updates a KΛ ARENA room
export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const {
      code,
      hostName,
      format = '1v1',
      arena = 'web_dev',
      bugDomain,
      selectedTags = ['html', 'css'],
      difficulty = 'medium',
      timeLimit = 300,
      question,
      isBotEnabled = false,
      avatarIdx = 0,
      isTournamentRoom = false,
      matchTitle,
      seenQuestionIds = [],
    } = body;
    const hostId = user.id;

    if (!code) {
      return NextResponse.json({ success: false, error: 'Room code is required' }, { status: 400 });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const now = new Date().toISOString();

    const hostPlayer: ArenaPlayer = {
      id: hostId,
      name: hostName || 'SquadLeader',
      avatarIdx: Number(avatarIdx) || 0,
      team: 'alpha',
      role: 'driver',
      isReady: true,
      isHost: true,
      testsPassed: 0,
      wpm: 0,
      lastActive: now,
    };

    const matchDuration = Number(timeLimit) || 300;
    let finalQuestion = question;
    try {
      const storedQuestions = await getMasterControlSubkey<DuelQuestion[]>('arena_duel_questions', []);
      const combined: DuelQuestion[] = Array.isArray(storedQuestions) ? storedQuestions.filter((q) => Boolean(q && q.id)) : [];

      // Check if client provided a valid question that strictly matches the user's selected options
      const clientTags = (question?.tags || []).map((t: string) => t.toLowerCase().trim());
      const reqTags = (selectedTags || []).map((t: string) => t.toLowerCase().trim());
      const requestedLang = reqTags.find((t: string) => ['cpp', 'c++', 'java', 'python'].includes(t));
      const normLang = requestedLang === 'c++' ? 'cpp' : requestedLang;

      const isRandomWebBug = arena === 'bug_hunt' && bugDomain === 'web';
      const isClientMatch =
        question &&
        question.arena === arena &&
        (isRandomWebBug || !difficulty || (question.difficulty || 'medium').toLowerCase() === difficulty.toLowerCase()) &&
        (arena !== 'algorithms' || !normLang || (normLang === 'cpp' ? (clientTags.includes('cpp') || clientTags.includes('c++')) : clientTags.includes(normLang)));

      if (isClientMatch) {
        finalQuestion = {
          ...question,
          timeLimitSeconds: matchDuration,
        };
      } else if (combined.length > 0) {
        finalQuestion = selectBestQuestion(combined, {
          arena,
          bugDomain,
          selectedTags,
          difficulty: isRandomWebBug ? undefined : difficulty,
          timeLimit: matchDuration,
          seenQuestionIds: Array.isArray(seenQuestionIds) ? seenQuestionIds : [],
        });
      }
    } catch {
      if (finalQuestion) {
        finalQuestion = { ...finalQuestion, timeLimitSeconds: matchDuration };
      }
    }

    if (finalQuestion) {
      const match = DEFAULT_ARENA_QUESTIONS.find(
        (d) => d.id === finalQuestion.id || d.title.toLowerCase().trim() === finalQuestion.title.toLowerCase().trim()
      );
      if (match?.targetComponentJs && (!finalQuestion.targetComponentJs || finalQuestion.targetComponentJs.trim().length < 20)) {
        finalQuestion.targetComponentJs = match.targetComponentJs;
      }
    }

    // Build or update room
    const isTourney = Boolean(isTournamentRoom);
    const newRoom: ArenaRoom = {
      code: cleanCode,
      hostName: isTourney ? (matchTitle || 'Tournament Host') : hostPlayer.name,
      format: format === '2v2' ? '2v2' : '1v1',
      arena,
      selectedTags,
      difficulty,
      timeLimit: matchDuration,
      question: finalQuestion,
      status: 'lobby',
      alphaPlayers: isTourney ? [] : [hostPlayer],
      omegaPlayers: isTourney
        ? []
        : isBotEnabled
        ? [
            {
              id: 'bot-rival',
              name: 'Aditya Verma (IIT Delhi)',
              avatarIdx: 1,
              team: 'omega',
              role: 'driver',
              isReady: true,
              isHost: false,
              testsPassed: 0,
              wpm: 64,
              lastActive: now,
            },
          ]
        : [],
      isBotEnabled: isTourney ? false : Boolean(isBotEnabled),
      isTournamentRoom: isTourney,
      matchTitle: matchTitle || (isTourney ? `Tournament Duel ${cleanCode}` : undefined),
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveRoom(newRoom);

    return NextResponse.json(
      { success: true, room: saved },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// DELETE: Admin or host permanently deletes a KΛ ARENA room
export async function DELETE(request: NextRequest) {
  try {
    const adminAuth = await verifyAdminSession(request);
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!adminAuth.authorized && !user) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code') || searchParams.get('room') || searchParams.get('roomCode');

    if (!code) {
      return NextResponse.json({ success: false, error: 'Room code is required' }, { status: 400 });
    }

    if (!adminAuth.authorized) {
      const existing = await getRoom(code);
      if (existing && existing.hostId && existing.hostId !== user?.id) {
        return NextResponse.json({ success: false, error: 'Forbidden: Only room host or admin may delete.' }, { status: 403 });
      }
    }

    const deleted = await deleteRoom(code);
    return NextResponse.json(
      { success: deleted, message: `Room ${code.toUpperCase()} deleted` },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

