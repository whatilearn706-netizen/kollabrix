'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useWorkspace } from './layout';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { useAuth } from '@/components/auth/AuthProvider';
import { TeamRole, ProjectMember } from '@/types/database';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SquadShareModal } from '@/components/projects/SquadShareModal';
import { ProjectCertificateModal } from '@/components/workspace/ProjectCertificateModal';
import { stripHackathonMeta } from '@/lib/workspaces/workspaceOrigin';
import {
  LogOut,
  UserX,
  Edit2,
  Check,
  ArrowRight,
  Share2,
  Award,
  Headphones,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { recordDailyStreakActivity } from '@/components/gamification/DailyStreakHub';

interface SprintTaskPreview {
  id: string;
  title: string;
  status: string;
  assigneeName?: string;
}

function parseBriefSections(raw: string): { heading?: string; body: string }[] {
  const cleaned = stripHackathonMeta(raw || '').trim();
  if (!cleaned) return [];
  const parts = cleaned.split(/^###\s+/m).filter(Boolean);
  if (parts.length <= 1 && !cleaned.startsWith('###')) {
    return [{ body: cleaned }];
  }
  return parts.map((chunk) => {
    const lines = chunk.split('\n');
    const heading = lines[0]?.trim();
    const body = lines.slice(1).join('\n').trim();
    return body ? { heading, body } : { body: heading || '' };
  });
}

const TEAM_ROLES: TeamRole[] = [
  'Project Lead',
  'Frontend Developer',
  'Backend Developer',
  'Full-Stack Developer',
  'AI/ML Engineer',
  'UI/UX Designer',
  'Researcher',
  'Contributor',
];

export default function WorkspaceOverviewPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { project, members, isOwner, isLead, currentUserMember, refreshWorkspace } = useWorkspace();

  // Role editing state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<TeamRole>('Contributor');
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  // Leave / Remove modals
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [removingMember, setRemovingMember] = useState<ProjectMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // High-Impact Collegiate Tools Modals
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isCertificateModalOpen, setIsCertificateModalOpen] = useState(false);

  // Sprint snapshot tasks
  const [sprintTasks, setSprintTasks] = useState<SprintTaskPreview[]>([]);

  useEffect(() => {
    let active = true;
    async function loadSprintTasks() {
      if (!isSupabaseConfigured() || !project?.id || project.id.startsWith('proj_')) {
        setSprintTasks([
          { id: 't1', title: 'Core architecture & repo setup', status: 'Done', assigneeName: members[0]?.profile?.display_name || 'Lead' },
          { id: 't2', title: 'Primary UI & API integration', status: 'In Progress', assigneeName: members[1]?.profile?.display_name || 'Squad' },
          { id: 't3', title: 'End-to-end polish & deployment', status: 'Open', assigneeName: members[2]?.profile?.display_name || 'Open' },
        ]);
        return;
      }
      try {
        const { data } = await supabase
          .from('project_tasks')
          .select('id, title, status')
          .eq('project_id', project.id)
          .order('created_at', { ascending: false })
          .limit(6);
        if (active && data && data.length > 0) {
          setSprintTasks(
            data.map((t: any) => ({
              id: t.id,
              title: t.title,
              status: t.status || 'Open',
            }))
          );
        }
      } catch {
        // silent fallback
      }
    }
    loadSprintTasks();
    return () => {
      active = false;
    };
  }, [project?.id, members]);

  const handleStartEditRole = (member: ProjectMember) => {
    setEditingMemberId(member.id);
    setSelectedRole(member.role);
    setActionError(null);
  };

  const handleSaveRole = async (memberId: string) => {
    setIsUpdatingRole(true);
    setActionError(null);

    try {
      const { error } = await supabase
        .from('project_members')
        .update({ role: selectedRole })
        .eq('id', memberId)
        .eq('project_id', project.id);

      if (error) {
        setActionError(error.message || 'Could not update role.');
      } else {
        // Record workspace activity for daily streak
        try {
          recordDailyStreakActivity({
            type: 'WORKSPACE_ACTIVITY',
            note: `Updated teammate role to ${selectedRole}`,
            title: project.title,
            userId: user?.id,
          });
        } catch {}

        setEditingMemberId(null);
        await refreshWorkspace();
      }
    } catch {
      setActionError('Failed to update member role.');
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (isOwner) {
      alert('As the project owner, you cannot leave the project without transferring ownership or deleting the project.');
      return;
    }

    if (!user) return;

    setIsLeaving(true);
    try {
      // 1. Try atomic database RPC first
      const { data: rpcData, error: rpcErr } = await supabase.rpc('leave_project_team', {
        target_project_id: project.id,
      });

      if (!rpcErr && rpcData?.success) {
        router.push('/my-projects');
        return;
      }

      // 2. Direct fallback: Delete from project_members
      const { error: delError } = await supabase
        .from('project_members')
        .delete()
        .eq('project_id', project.id)
        .eq('user_id', user.id);

      if (delError) {
        alert(delError.message || 'Failed to leave team.');
        setIsLeaving(false);
        return;
      }

      // 3. Mark previous application as Withdrawn so user is not stuck in Accepted state
      await supabase
        .from('project_applications')
        .update({
          status: 'Withdrawn',
          updated_at: new Date().toISOString(),
        })
        .eq('project_id', project.id)
        .eq('applicant_id', user.id);

      // 4. Recount remaining members and update project current_team_size
      const { count } = await supabase
        .from('project_members')
        .select('id', { count: 'exact', head: true })
        .eq('project_id', project.id);

      const newSize = Math.max(1, count || 1);
      await supabase
        .from('projects')
        .update({
          current_team_size: newSize,
          status: newSize < project.desired_team_size ? 'Recruiting' : project.status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', project.id);

      // 5. Notify project owner that member has left
      try {
        await supabase.from('notifications').insert({
          recipient_id: project.owner_id,
          sender_id: user.id,
          type: 'member_left',
          title: 'Team Member Left',
          message: `${currentUserMember?.profile?.display_name || 'A teammate'} has left "${project.title}".`,
          link: `/projects/${project.id}/workspace`,
        });
      } catch {
        // Safe notification fallback
      }

      router.push('/my-projects');
    } catch {
      alert('Error leaving team.');
      setIsLeaving(false);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!removingMember || !user) return;
    setIsRemoving(true);
    setActionError(null);

    try {
      // 1. Delete from project_members
      const { error: delError } = await supabase
        .from('project_members')
        .delete()
        .eq('id', removingMember.id)
        .eq('project_id', project.id);

      if (delError) {
        setActionError(delError.message || 'Failed to remove member.');
        setIsRemoving(false);
        return;
      }

      // 2. Mark application as Withdrawn
      await supabase
        .from('project_applications')
        .update({
          status: 'Withdrawn',
          updated_at: new Date().toISOString(),
        })
        .eq('project_id', project.id)
        .eq('applicant_id', removingMember.user_id);

      // 3. Recount remaining members and update project current_team_size
      const { count } = await supabase
        .from('project_members')
        .select('id', { count: 'exact', head: true })
        .eq('project_id', project.id);

      const newSize = Math.max(1, count || 1);
      await supabase
        .from('projects')
        .update({
          current_team_size: newSize,
          status: newSize < project.desired_team_size ? 'Recruiting' : project.status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', project.id);

      // 4. Notify removed member
      try {
        await supabase.from('notifications').insert({
          recipient_id: removingMember.user_id,
          sender_id: user.id,
          type: 'member_removed',
          title: 'Removed from Team',
          message: `You were removed from "${project.title}" roster.`,
          link: `/projects/${project.id}`,
        });
      } catch {
        // Safe notification fallback
      }

      setRemovingMember(null);
      await refreshWorkspace();
    } catch {
      setActionError('Error removing member.');
    } finally {
      setIsRemoving(false);
    }
  };

  const briefSections = parseBriefSections(project.description);
  const stackTags = Array.from(
    new Set([...(project.technologies || []), ...(project.required_skills || [])])
  ).slice(0, 6);
  const openRole = project.desired_roles?.[0] || project.required_skills?.[0] || 'Co-Builder';
  const desiredSize = Math.max(members.length, project.desired_team_size || 4);

  const doneCount = sprintTasks.filter(
    (t) => t.status.toLowerCase() === 'done' || t.status.toLowerCase() === 'completed'
  ).length;
  const sprintPct =
    sprintTasks.length > 0 ? Math.round((doneCount / sprintTasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Studio Cockpit 65/35 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (65%): Formatted Project Brief + Active Sprint Snapshot */}
        <div className="lg:col-span-8 space-y-6">
          {/* Formatted Project Brief */}
          <section className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 sm:p-7 space-y-5">
            <div className="space-y-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                Project Brief
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {project.title}
              </h2>
            </div>

            <div className="space-y-4">
              {briefSections.map((sec, idx) => (
                <div key={idx} className="space-y-1.5">
                  {sec.heading && (
                    <h3 className="text-xs sm:text-sm font-semibold text-zinc-100">
                      {sec.heading}
                    </h3>
                  )}
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed whitespace-pre-line">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            {stackTags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {stackTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-lg bg-[#181B22] border border-white/[0.08] text-[11px] font-mono text-zinc-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Open Seat Highlight Strip */}
            <div className="rounded-xl bg-amber-500/[0.08] border border-amber-500/20 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs">
                <span className="font-semibold text-amber-300">Open Seat:</span>{' '}
                <span className="text-zinc-200 font-medium">{openRole}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                Open Role
              </span>
            </div>
          </section>

          {/* Active Sprint Snapshot */}
          <section className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-semibold text-white">
                Active Sprint Snapshot
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-zinc-300 tabular-nums">
                  {sprintPct}%
                </span>
                <Link
                  href={`/projects/${project.id}/workspace/tasks`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
                >
                  <span>Sprint Board</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#FAFAFA] transition-all duration-500"
                style={{ width: `${Math.max(sprintPct, 12)}%` }}
              />
            </div>

            {sprintTasks.length === 0 ? (
              <div className="py-4 text-xs text-zinc-400 flex items-center justify-between">
                <span>No tasks created yet for this sprint.</span>
                <Link
                  href={`/projects/${project.id}/workspace/tasks`}
                  className="text-white font-semibold hover:underline"
                >
                  + Add First Task
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {sprintTasks.slice(0, 4).map((task) => {
                  const s = task.status.toLowerCase();
                  const isDone = s === 'done' || s === 'completed';
                  const isProg = s === 'in progress' || s === 'in_progress';

                  return (
                    <Link
                      key={task.id}
                      href={`/projects/${project.id}/workspace/tasks`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-zinc-600 shrink-0" />
                        )}
                        <span className="text-xs sm:text-sm text-zinc-200 truncate">
                          {task.title}
                        </span>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono shrink-0 border ${
                          isDone
                            ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-300'
                            : isProg
                            ? 'bg-amber-500/12 border-amber-500/25 text-amber-300'
                            : 'bg-white/[0.05] border-white/[0.1] text-zinc-400'
                        }`}
                      >
                        {task.status}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (35%): Lead Actions + Squad Online + Voice Huddle */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Lead Actions Card */}
          <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Lead Actions</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Role: {currentUserMember?.role || (isOwner ? 'Project Lead (Owner)' : 'Team Member')}
              </p>
            </div>

            {isOwner && (
              <Link
                href={`/projects/${project.id}/applications`}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Review Applicants</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#181B22] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                <span>Invite</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCertificateModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#181B22] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span>Certificate</span>
              </button>
            </div>

            {!isOwner && (
              <button
                type="button"
                onClick={() => setIsLeaveModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/25 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Team</span>
              </button>
            )}
          </div>

          {/* Squad Online Roster */}
          <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Squad Online ({members.length}/{desiredSize})
              </h2>
              <span className="text-[10px] font-mono text-zinc-500">ROSTER</span>
            </div>

            {actionError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
                {actionError}
              </div>
            )}

            <div className="space-y-3">
              {members.map((member) => {
                const mProfile = member.profile;
                const name = mProfile?.display_name || 'Student Member';
                const isMemberOwner = member.user_id === project.owner_id;
                const isEditing = editingMemberId === member.id;

                return (
                  <div
                    key={member.id}
                    className="rounded-xl bg-[#161920] border border-white/[0.06] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={name} src={mProfile?.avatar_url} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {name}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {member.role}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isMemberOwner ? 'bg-emerald-400' : 'bg-emerald-400/70'
                        }`}
                        title="Active in workspace"
                      />
                    </div>

                    {isEditing ? (
                      <div className="pt-2 border-t border-white/[0.06] space-y-2">
                        <Select
                          label="Assign Role"
                          options={TEAM_ROLES.map((r) => ({ value: r, label: r }))}
                          value={selectedRole}
                          onChange={(e) => setSelectedRole(e.target.value as TeamRole)}
                        />
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingMemberId(null)}
                            disabled={isUpdatingRole}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleSaveRole(member.id)}
                            isLoading={isUpdatingRole}
                            leftIcon={<Check className="w-3.5 h-3.5" />}
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      isLead &&
                      !isMemberOwner && (
                        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditRole(member)}
                            className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Role</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemovingMember(member)}
                            className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            <UserX className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Voice Huddle Quick Bar */}
          <div className="rounded-2xl bg-[#111318] border border-emerald-500/20 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">Voice Huddle</div>
                <div className="text-[11px] text-zinc-400 truncate">
                  Squad Room · {members.length} online
                </div>
              </div>
            </div>

            <Link
              href={`/projects/${project.id}/workspace/huddle`}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition-colors shrink-0"
            >
              Join Audio
            </Link>
          </div>
        </aside>
      </div>

      {/* Leave Team Confirmation Modal */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 p-6 shadow-elevated space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <LogOut className="w-5 h-5 text-red-400" />
              <span>Leave Team Workspace?</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to leave <strong>{project.title}</strong>? You will lose access to the private workspace, tasks, and discussion channels immediately.
            </p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsLeaveModalOpen(false)}
                disabled={isLeaving}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleLeaveTeam}
                isLoading={isLeaving}
              >
                Confirm & Leave
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation Modal */}
      {removingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 p-6 shadow-elevated space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <UserX className="w-5 h-5 text-red-400" />
              <span>Remove Team Member?</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to remove{' '}
              <strong>{removingMember.profile?.display_name || 'this member'}</strong> from the team?
              Their workspace access will be revoked immediately, but their past tasks and contributions will be preserved.
            </p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRemovingMember(null)}
                disabled={isRemoving}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmRemoveMember}
                isLoading={isRemoving}
              >
                Remove from Team
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 1-Click WhatsApp, Telegram & Discord Squad Share Modal (Feature 1) */}
      <SquadShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        project={project}
      />

      {/* Exportable Verified Collegiate Project Certificate (Feature 3) */}
      <ProjectCertificateModal
        isOpen={isCertificateModalOpen}
        onClose={() => setIsCertificateModalOpen(false)}
        project={project}
        profile={profile}
        teamMembers={members}
        roleTitle={currentUserMember?.role || (isOwner ? 'Project Lead' : 'Core Squad Member')}
      />
    </div>
  );
}
