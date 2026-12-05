'use client';

import React, { useEffect, useState, createContext, useContext } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/auth/AuthProvider';
import { Project, ProjectMember, TeamRole } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  ArrowLeft,
  ExternalLink,
  GitBranch,
  Headphones,
  Trophy,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  Globe,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { SquadShareModal } from '@/components/projects/SquadShareModal';
import {
  WorkspaceFeaturesConfig,
  DEFAULT_MASTER_CONTROL_CONFIG,
} from '@/types/masterControl';
import { DEMO_PROJECTS } from '@/data/mockProjects';
import { isHackathonClosed } from '@/lib/hackathons/hackathonStatus';
import {
  resolveWorkspaceOrigin,
  WorkspaceOriginInfo,
} from '@/lib/workspaces/workspaceOrigin';

interface WorkspaceContextType {
  project: Project;
  members: ProjectMember[];
  isOwner: boolean;
  isLead: boolean;
  currentUserMember: ProjectMember | null;
  refreshWorkspace: () => Promise<void>;
  workspaceFeatures: WorkspaceFeaturesConfig;
  originInfo: WorkspaceOriginInfo | null;
}

export const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceLayout');
  }
  return context;
}

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const rawPathname = usePathname();
  const pathname = rawPathname || '';
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const projectId = params?.id as string;

  const userRef = React.useRef(user);
  userRef.current = user;

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [currentUserMember, setCurrentUserMember] = useState<ProjectMember | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [hackathonId, setHackathonId] = useState<string | null>(null);
  const [isHackathonClosedState, setIsHackathonClosedState] = useState<boolean>(false);
  const [originInfo, setOriginInfo] = useState<WorkspaceOriginInfo | null>(null);
  const [workspaceFeatures, setWorkspaceFeatures] = useState<WorkspaceFeaturesConfig>(
    DEFAULT_MASTER_CONTROL_CONFIG.workspaceFeatures || {
      aiCloserKit: true,
      liveToolBridge: true,
      teamHuddle: true,
      proofOfWork: true,
    }
  );

  useEffect(() => {
    let isMounted = true;
    async function fetchFeatures() {
      try {
        const res = await fetch('/api/master-control');
        const data = await res.json();
        if (isMounted && data?.config?.workspaceFeatures) {
          setWorkspaceFeatures(data.config.workspaceFeatures);
        }
      } catch (err) {
        console.warn('Could not load master control features in workspace layout:', err);
      }
    }
    fetchFeatures();
    return () => {
      isMounted = false;
    };
  }, []);

  const loadWorkspaceData = async (isInitial = false) => {
    let currentUserId = userRef.current?.id;
    if (!currentUserId && typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('linkora_auth_user');
        if (cached) {
          const parsed = JSON.parse(cached);
          currentUserId = parsed?.id;
        }
        if (!currentUserId) {
          const idMatch = document.cookie.match(/linkora_user_id=([^;]+)/);
          if (idMatch && idMatch[1]) currentUserId = idMatch[1];
        }
      } catch (e) {}
    }
    if (!projectId || !currentUserId) {
      if (isInitial) setIsLoading(false);
      return;
    }
    if (isInitial) {
      setIsLoading(true);
    }

    try {
      // Check in demo projects first
      const demoMatch = DEMO_PROJECTS.find((p) => p.id === projectId);
      if (demoMatch) {
        setProject(demoMatch);
        const demoMembers: ProjectMember[] = [
          {
            id: 'mem-demo-1',
            project_id: demoMatch.id,
            user_id: currentUserId,
            role: 'Project Lead',
            joined_at: new Date().toISOString(),
            profile: {
              user_id: currentUserId,
              username: userRef.current?.user_metadata?.username || 'lead_builder',
              display_name: userRef.current?.user_metadata?.display_name || 'Project Lead',
              college: 'Institute of Engineering & Tech',
              role: 'student',
              skills: demoMatch.required_skills,
              interests: ['Collegiate Innovation'],
              preferred_roles: ['Project Lead'],
            },
          },
          {
            id: 'mem-demo-2',
            project_id: demoMatch.id,
            user_id: 'teammate-2',
            role: 'Frontend Developer',
            joined_at: new Date().toISOString(),
            profile: {
              user_id: 'teammate-2',
              username: 'priya_ux',
              display_name: 'Priya Patel',
              college: 'Institute of Engineering & Tech',
              role: 'student',
              skills: ['React', 'Figma', 'TailwindCSS'],
              interests: ['UI/UX Design'],
              preferred_roles: ['Frontend Developer'],
            },
          },
          {
            id: 'mem-demo-3',
            project_id: demoMatch.id,
            user_id: 'teammate-3',
            role: 'Full-Stack Developer',
            joined_at: new Date().toISOString(),
            profile: {
              user_id: 'teammate-3',
              username: 'rohan_edge',
              display_name: 'Rohan Verma',
              college: 'Institute of Engineering & Tech',
              role: 'student',
              skills: ['TypeScript', 'Supabase', 'Node.js'],
              interests: ['Distributed Systems'],
              preferred_roles: ['Backend Developer'],
            },
          },
        ];
        setMembers(demoMembers);
        setCurrentUserMember(demoMembers[0]);
        setIsAuthorized(true);
        if (isInitial) setIsLoading(false);
        return;
      }

      // 1. Fetch project from Supabase DB
      let { data: projData, error: projError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

      let detectedHackathonId: string | null = null;
      let detectedClosed = false;

      if (projError || !projData) {
        // A. Check if projectId matches a team in hackathon_teams
        let cleanTeamId = projectId;
        if (cleanTeamId.startsWith('hackathon-')) {
          cleanTeamId = cleanTeamId.replace('hackathon-', '');
        }

        const { data: teamData } = await supabase
          .from('hackathon_teams')
          .select('*, hackathon:hackathons(*), challenge:hackathon_challenges(*)')
          .eq('id', cleanTeamId)
          .maybeSingle();

        if (teamData) {
          detectedHackathonId = teamData.hackathon_id;
          const h = teamData.hackathon;
          const closed = isHackathonClosed(h);
          detectedClosed = closed;

          // Fetch team members with profiles
          const { data: teamMems } = await supabase
            .from('hackathon_team_members')
            .select(`
              *,
              profile:profiles(
                user_id,
                username,
                display_name,
                avatar_url,
                bio,
                college,
                course,
                skills,
                interests,
                is_suspended,
                status
              )
            `)
            .eq('team_id', teamData.id);

          const isLeader = teamData.leader_id === currentUserId;
          const isMem = (teamMems || []).some((m: any) => m.user_id === currentUserId);

          if (isLeader || isMem) {
            // Build synthetic Project object (Categorized as 'Other' to satisfy DB check constraints, marked with 'Hackathon Team Sprint' prefix so it never leaks into Explore)
            const hackProj: Project = {
              id: teamData.id,
              owner_id: teamData.leader_id,
              title: teamData.team_name,
              summary: `Hackathon Team Sprint: ${h?.title || 'Campus Hackathon'}${teamData.description ? ` — ${teamData.description}` : ''}`,
              description: `### Problem Statement\n${teamData.challenge?.title || teamData.description || 'Assigned Hackathon Challenge'}\n\n### Proposed Solution\nBuilding an innovative solution for ${h?.title || 'the campus hackathon sprint'}.\n\n### Tech Stack & Architecture\n${(h?.themes || ['Next.js', 'React', 'TypeScript', 'TailwindCSS']).join(', ')}\n\n### Who We Need\nCollegiate student builders collaborating during the hackathon sprint.`,
              category: 'Other' as any,
              difficulty: 'Intermediate',
              technologies: h?.themes || ['Next.js', 'React', 'TypeScript'],
              required_skills: h?.themes || ['Rapid Prototyping', 'Full-Stack'],
              desired_roles: ['Project Lead', 'Frontend Developer', 'Backend Developer', 'AI/ML Engineer'],
              current_team_size: teamMems?.length || 1,
              desired_team_size: h?.max_team_size || 4,
              status: closed ? 'Completed' : 'In Progress',
              created_at: teamData.created_at || new Date().toISOString(),
              updated_at: teamData.updated_at || new Date().toISOString(),
            };

            // Self-heal: ensure row exists in projects table for DB relation foreign keys
            try {
              await supabase.from('projects').upsert({
                id: hackProj.id,
                owner_id: hackProj.owner_id,
                title: hackProj.title,
                summary: hackProj.summary,
                description: hackProj.description,
                category: hackProj.category,
                difficulty: hackProj.difficulty,
                technologies: hackProj.technologies,
                required_skills: hackProj.required_skills,
                desired_roles: hackProj.desired_roles,
                current_team_size: hackProj.current_team_size,
                desired_team_size: hackProj.desired_team_size,
                status: hackProj.status,
              }, { onConflict: 'id' });
            } catch (e) {}

            // Also ensure project_members has rows for foreign keys
            try {
              for (const tm of (teamMems || [])) {
                await supabase.from('project_members').upsert({
                  id: tm.id,
                  project_id: teamData.id,
                  user_id: tm.user_id,
                  role: tm.role === 'Leader' ? 'Project Lead' : tm.role || 'Contributor',
                }, { onConflict: 'id' });
              }
            } catch (e) {}

            projData = hackProj;
            projError = null;
          }
        } else if (projectId.startsWith('hackathon-')) {
          const hackId = projectId.replace('hackathon-', '');
          const { data: hData } = await supabase
            .from('hackathons')
            .select('*')
            .eq('id', hackId)
            .maybeSingle();

          if (hData) {
            detectedHackathonId = hData.id;
            detectedClosed = isHackathonClosed(hData);

            // If current user is the hackathon organizer, redirect to hackathon workspace (do not auto-create a student team)
            if (currentUserId === hData.creator_id) {
              router.replace(`/hackathons/${hData.id}/workspace`);
              return;
            }

            // If hackathon is closed and student does not have a team, redirect to hackathon workspace
            if (detectedClosed) {
              const { data: closedExistingTeam } = await supabase
                .from('hackathon_teams')
                .select('id')
                .eq('hackathon_id', hackId)
                .eq('leader_id', currentUserId)
                .maybeSingle();

              if (!closedExistingTeam) {
                router.replace(`/hackathons/${hData.id}/workspace`);
                return;
              }
            }

            const { data: existingTeam } = await supabase
              .from('hackathon_teams')
              .select('*')
              .eq('hackathon_id', hackId)
              .eq('leader_id', currentUserId)
              .maybeSingle();

            let targetTeam = existingTeam;
            if (!targetTeam) {
              const teamName = `Team ${userRef.current?.user_metadata?.display_name || userRef.current?.email?.split('@')[0] || 'Alpha'}`;
              const { data: createdTeam } = await supabase
                .from('hackathon_teams')
                .insert({
                  hackathon_id: hackId,
                  team_name: teamName,
                  leader_id: currentUserId,
                  invite_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
                })
                .select('*')
                .single();

              if (createdTeam) {
                targetTeam = createdTeam;
                await supabase.from('hackathon_team_members').insert({
                  team_id: createdTeam.id,
                  hackathon_id: hackId,
                  user_id: currentUserId,
                  role: 'Leader',
                });
              }
            }

            if (targetTeam) {
              router.replace(`/projects/${targetTeam.id}/workspace`);
              return;
            }
          }
        }

        // B. Check persistent problem teams registry in platform_settings
        if (!projData) {
          try {
            const { data: regRow } = await supabase
              .from('platform_settings')
              .select('value')
              .eq('key', 'problem_teams_registry')
              .maybeSingle();

            if (Array.isArray(regRow?.value)) {
              const foundTeam = regRow.value.find((p: any) => p && p.id === projectId);
              if (foundTeam) {
                projData = foundTeam;
                projError = null;
              }
            }
          } catch {}
        }

        // C. Check local storage for problem teams
        if (!projData && typeof window !== 'undefined') {
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && k.startsWith('tf_problem_teams_')) {
                const teams = JSON.parse(localStorage.getItem(k) || '[]');
                const found = Array.isArray(teams) ? teams.find((t: any) => t && t.id === projectId) : null;
                if (found) {
                  projData = found;
                  projError = null;
                  break;
                }
              }
            }
          } catch {}
        }
      }

      setHackathonId(detectedHackathonId);
      setIsHackathonClosedState(detectedClosed);

      if (projError || !projData) {
        setIsAuthorized(false);
        if (isInitial) setIsLoading(false);
        return;
      }

      setProject(projData as Project);

      // Resolve origin & provenance (Hackathon Sprint / Faculty Problem / Permanent Project)
      try {
        let hackathonsList: any[] = [];
        let problemsList: any[] = [];
        const { data: hList } = await supabase
          .from('hackathons')
          .select('id, title, organizer, results_published, status, end_date, submission_deadline, start_date');
        if (Array.isArray(hList)) hackathonsList = hList;

        const { data: pList } = await supabase
          .from('problem_statements')
          .select('id, title, status, deadline, author:profiles(display_name)');
        if (Array.isArray(pList)) problemsList = pList;

        const resolvedOrigin = resolveWorkspaceOrigin(projData, {
          hackathons: hackathonsList,
          problemStatements: problemsList,
        });
        setOriginInfo(resolvedOrigin);
        if (resolvedOrigin.originType === 'hackathon' && resolvedOrigin.originId) {
          setHackathonId(resolvedOrigin.originId);
        }
        if (resolvedOrigin.isClosed) {
          setIsHackathonClosedState(true);
        }
      } catch (err) {
        console.warn('Origin resolution warning:', err);
      }

      // 2. Fetch project members with profiles
      const { data: membersData } = await supabase
        .from('project_members')
        .select(`
          *,
          profile:profiles!project_members_user_id_fkey(
            user_id,
            username,
            display_name,
            avatar_url,
            bio,
            college,
            course,
            skills,
            interests,
            is_suspended,
            status
          )
        `)
        .eq('project_id', projectId);

      // Fetch platform suspended user registry
      let suspendedIds: string[] = [];
      try {
        const { data: settingData } = await supabase
          .from('platform_settings')
          .select('value')
          .eq('key', 'match_scoring_config')
          .maybeSingle();
        if (Array.isArray(settingData?.value?.suspended_user_ids)) {
          suspendedIds = settingData.value.suspended_user_ids;
        }
      } catch {}

      const rawMemList = (membersData as unknown as ProjectMember[]) || [];
      const memList = rawMemList.filter((m: any) => {
        const prof = m.profile;
        if (prof?.is_suspended || prof?.status === 'suspended') return false;
        if (suspendedIds.includes(m.user_id)) return false;
        return true;
      });

      // For hackathon projects/sprints, also check hackathon_team_members so all teammates appear in roster
      let hackTeamMembers: any[] = [];
      try {
        const { data: htmData } = await supabase
          .from('hackathon_team_members')
          .select('id, team_id, user_id, role, joined_at')
          .eq('team_id', projectId);
        if (Array.isArray(htmData) && htmData.length > 0) {
          hackTeamMembers = htmData;
        }
      } catch (e) {}

      if (hackTeamMembers.length > 0) {
        const existingMemberIds = new Set(memList.map((m: any) => m.user_id));
        const missingUserIds = hackTeamMembers
          .map((htm) => htm.user_id)
          .filter((uid) => uid && !existingMemberIds.has(uid));

        let fetchedProfiles: any[] = [];
        if (missingUserIds.length > 0) {
          try {
            const { data: profs } = await supabase
              .from('profiles')
              .select('user_id, username, display_name, avatar_url, bio, college, course, skills, interests, is_suspended, status')
              .in('user_id', missingUserIds);
            if (Array.isArray(profs)) fetchedProfiles = profs;
          } catch {}
        }

        const profileMap = new Map(fetchedProfiles.map((p) => [p.user_id, p]));

        for (const htm of hackTeamMembers) {
          if (!existingMemberIds.has(htm.user_id)) {
            const prof = profileMap.get(htm.user_id);
            if (prof?.is_suspended || prof?.status === 'suspended' || suspendedIds.includes(htm.user_id)) {
              continue;
            }
            const isLead = htm.role === 'Leader' || projData.owner_id === htm.user_id;
            memList.push({
              id: htm.id || `htm-${htm.user_id}`,
              project_id: projectId,
              user_id: htm.user_id,
              role: isLead ? 'Project Lead' : (htm.role || 'Contributor'),
              joined_at: htm.joined_at || new Date().toISOString(),
              profile: prof || {
                user_id: htm.user_id,
                username: isLead ? 'teamlead' : 'member',
                display_name: isLead ? 'Team Lead' : 'Team Member',
                college: 'Collegiate Institution',
                role: 'student',
              },
            } as any);
            existingMemberIds.add(htm.user_id);

            // Self-heal: insert missing member into project_members
            supabase.from('project_members').insert({
              project_id: projectId,
              user_id: htm.user_id,
              role: isLead ? 'Project Lead' : 'Contributor',
            }).then();
          }
        }
      }

      const isOwner = projData.owner_id === currentUserId;
      let finalMemList = memList;
      if (finalMemList.length === 0 && isOwner) {
        finalMemList = [
          {
            id: `mem-${projData.id}-lead`,
            project_id: projData.id,
            user_id: currentUserId,
            role: 'Team Lead',
            joined_at: projData.created_at || new Date().toISOString(),
            profile: {
              user_id: currentUserId,
              username: userRef.current?.user_metadata?.username || 'teamlead',
              display_name: userRef.current?.user_metadata?.display_name || 'Team Lead',
              college: 'Collegiate Institution',
              role: 'student',
            },
          } as any,
        ];
      }

      setMembers(finalMemList);

      // Keep project team size in sync
      if (projData && finalMemList.length > (projData.current_team_size || 0)) {
        projData.current_team_size = finalMemList.length;
        setProject({ ...projData, current_team_size: finalMemList.length });
        supabase.from('projects').update({ current_team_size: finalMemList.length }).eq('id', projectId).then();
      }

      const userMember = finalMemList.find((m) => m.user_id === currentUserId) || null;
      setCurrentUserMember(userMember);
      const isCurrentUserSuspended = suspendedIds.includes(currentUserId);
      const isHackTeamUser = hackTeamMembers.some((m) => m.user_id === currentUserId);
      const hasMembership = (Boolean(userMember) || isHackTeamUser) && !isCurrentUserSuspended;

      if ((isOwner || hasMembership) && !isCurrentUserSuspended) {
        setIsAuthorized(true);

        // Self-heal: If user is owner but not in project_members, register as Project Lead
        if (isOwner && !userMember) {
          try {
            await supabase.from('project_members').insert({
              project_id: projectId,
              user_id: currentUserId,
              role: 'Project Lead',
            });
          } catch {
            // non-blocking
          }
        }
      } else {
        setIsAuthorized(false);
      }
    } catch {
      setIsAuthorized(false);
    } finally {
      if (isInitial) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    let activeUserId = user?.id;
    if (!activeUserId && typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('linkora_auth_user');
        if (cached) activeUserId = JSON.parse(cached)?.id;
        if (!activeUserId) {
          const idMatch = document.cookie.match(/linkora_user_id=([^;]+)/);
          if (idMatch && idMatch[1]) activeUserId = idMatch[1];
        }
      } catch (e) {}
    }

    if (!isAuthLoading || activeUserId) {
      if (!activeUserId) {
        setIsAuthorized(false);
        setIsLoading(false);
      } else {
        loadWorkspaceData(true);

        // Smooth live subscription to team membership updates without full-page re-renders
        let debounceTimer: NodeJS.Timeout | null = null;
        const handleSmoothUpdate = () => {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            loadWorkspaceData(false);
          }, 200);
        };

        if (projectId) {
          const channel = supabase
            .channel(`workspace-roster-${projectId}`)
            .on(
              'postgres_changes',
              {
                event: '*',
                schema: 'public',
                table: 'project_members',
                filter: `project_id=eq.${projectId}`,
              },
              handleSmoothUpdate
            )
            .subscribe();

          return () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            supabase.removeChannel(channel);
          };
        }
      }
    }
  }, [projectId, user?.id, isAuthLoading]);

  if (isAuthLoading || isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-8 h-8 rounded-full border-2 border-brand-500 border-t-transparent animate-spin mx-auto" />
        <p className="text-xs text-slate-400 font-mono">Authenticating workspace access...</p>
      </div>
    );
  }



  if (!isAuthorized || !project) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 rounded-2xl bg-charcoal-900 border border-charcoal-800 text-center space-y-4 shadow-elevated">
        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">Private Workspace</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          This project workspace is restricted to active team members and the project lead. To collaborate, submit an application from the project details page.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link href={`/projects/${projectId}`}>
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Project
            </Button>
          </Link>
          <Link href="/explore">
            <Button variant="primary" size="sm">
              Explore Projects
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === project.owner_id;
  const isLead = isOwner || currentUserMember?.role === 'Project Lead';
  const shortTitle = project.title.split('—')[0].split(':')[0].trim();

  const sprintRoutes = [
    `/projects/${projectId}/workspace/tasks`,
    `/projects/${projectId}/workspace/milestones`,
    `/projects/${projectId}/workspace/planner`,
  ];
  const codeRoutes = [
    `/projects/${projectId}/workspace/github`,
    `/projects/${projectId}/workspace/bridge`,
  ];
  const chatRoutes = [
    `/projects/${projectId}/workspace/discussions`,
    `/projects/${projectId}/workspace/huddle`,
  ];

  const cockpitTabs = [
    {
      label: 'Overview',
      href: `/projects/${projectId}/workspace`,
      active: pathname === `/projects/${projectId}/workspace`,
    },
    {
      label: 'Sprint Board',
      href: `/projects/${projectId}/workspace/tasks`,
      active: sprintRoutes.some((r) => pathname.startsWith(r)),
    },
    {
      label: 'Code & GitHub',
      href: `/projects/${projectId}/workspace/github`,
      active: codeRoutes.some((r) => pathname.startsWith(r)),
    },
    {
      label: 'Squad Chat',
      href: `/projects/${projectId}/workspace/discussions`,
      active: chatRoutes.some((r) => pathname.startsWith(r)),
    },
  ];

  const desiredSize = Math.max(members.length, project.desired_team_size || 4);

  return (
    <WorkspaceContext.Provider
      value={{
        project,
        members,
        isOwner,
        isLead,
        currentUserMember,
        refreshWorkspace: loadWorkspaceData,
        workspaceFeatures,
        originInfo,
      }}
    >
      <div className="min-h-screen bg-[#090A0C] text-zinc-100">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 w-full space-y-6">
          {/* Studio Cockpit Top Bar */}
          <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-3 flex-wrap min-w-0">
              <Link
                href={
                  originInfo?.originLink ||
                  (hackathonId ? `/hackathons/${hackathonId}/workspace` : `/projects/${project.id}`)
                }
                className="w-9 h-9 rounded-xl bg-[#13151A] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
                title="Back to Project"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>

              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                {shortTitle}
              </h1>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-500/25 text-[10px] font-mono uppercase tracking-wider text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>{project.status || 'Recruiting'} · {members.length}/{desiredSize}</span>
              </span>

              <Link
                href={
                  originInfo?.originLink ||
                  (hackathonId ? `/hackathons/${hackathonId}/workspace` : `/projects/${project.id}`)
                }
                target="_blank"
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Public View</span>
              </Link>
            </div>

            {/* Quick-Bridge Pills & Primary Invite CTA */}
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href={`/projects/${projectId}/workspace/github`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13151A] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
              >
                <GitBranch className="w-3.5 h-3.5 text-zinc-400" />
                <span>GitHub Repo</span>
              </Link>

              {project.demo_url ? (
                <a
                  href={project.demo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13151A] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Live Preview</span>
                </a>
              ) : (
                <Link
                  href={`/projects/${projectId}/workspace/bridge`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13151A] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Live Preview</span>
                </Link>
              )}

              <Link
                href={`/projects/${projectId}/workspace/huddle`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13151A] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
              >
                <Headphones className="w-3.5 h-3.5 text-zinc-400" />
                <span>Voice Huddle</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              </Link>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Invite Squad</span>
              </button>
            </div>
          </header>

          {/* Origin Provenance Banner (Hackathon / Faculty) */}
          {originInfo && originInfo.originType === 'hackathon' && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <p className="text-xs text-zinc-200">
                  Hackathon Sprint for <strong className="text-white">{originInfo.originTitle}</strong>
                </p>
              </div>
              <Link
                href={originInfo.originLink}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                <span>Hackathon Arena</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {originInfo && originInfo.originType === 'faculty_problem' && (
            <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <GraduationCap className="w-4 h-4 text-purple-300 shrink-0" />
                <p className="text-xs text-zinc-200">
                  Faculty Challenge: <strong className="text-white">{originInfo.originTitle}</strong>
                </p>
              </div>
              <Link
                href={originInfo.originLink}
                className="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 hover:text-purple-200"
              >
                <span>View Statement</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* 4-Tab Horizontal Pill Switcher */}
          <div className="flex justify-center">
            <nav
              aria-label="Project workspace tabs"
              className="inline-flex items-center p-1 rounded-full bg-[#13151A] border border-white/[0.08] overflow-x-auto max-w-full"
            >
              {cockpitTabs.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`px-4 sm:px-5 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                    tab.active
                      ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Full-Width Workspace Content */}
          <main className="w-full">{children}</main>
        </div>

        <SquadShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          project={project}
        />
      </div>
    </WorkspaceContext.Provider>
  );
}
