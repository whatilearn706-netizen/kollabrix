'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { useAuth } from '@/components/auth/AuthProvider';
import { useSiteTheme } from '@/components/theme/SiteThemeProvider';
import { Profile, Project, TeammateMatch } from '@/types/database';
import {
  calculateProjectTeammateMatch,
  calculatePeerTeammateMatch,
  calculatePublicTeammateMatch,
  compareTeammateMatches,
  isFacultyProfile,
} from '@/lib/teammateMatching';
import { TeammateDossierCard } from '@/components/teammates/TeammateDossierCard';
import {
  RoleBucket,
  TeammatesMatchRail,
} from '@/components/teammates/TeammatesMatchRail';
import { InviteTeammateModal } from '@/components/teammates/InviteTeammateModal';
import { TeammateCardSkeleton } from '@/components/ui/Skeleton';
import { useRouter } from 'next/navigation';
import {
  Users,
  RefreshCw,
  ShieldAlert,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { getPageCache, setPageCache } from '@/lib/cache/pageDataCache';
import { isFacultyUser } from '@/lib/auth/faculty';
import { openProfileEditModal } from '@/components/profile/modal/ProfileEditModal';

// Curated roster of verified collegiate student builders (prevents empty screen states)
const FALLBACK_STUDENT_PROFILES: Profile[] = [
  {
    user_id: '29359508-c755-424b-81a2-89e714577437',
    username: 'goyalmayank142',
    display_name: 'Mayank Goyal',
    avatar_url: '/avatars/mayank-goyal.svg',
    bio: 'Founder @ Kollabrix. Full-stack & systems developer building real-time collaboration engines and esports duels for collegiate hackathons.',
    college: 'Bosscoder School of Technology',
    course: 'B.Tech Computer Science & AI',
    academic_year: '3rd Year',
    skills: ['React', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'Go', 'Tailwind CSS', 'Docker', 'C++'],
    interests: ['Hackathons', 'Open Source', 'Web3', 'Competitive Programming', 'Generative AI'],
    preferred_roles: ['Full-Stack Developer', 'Lead Architect', 'Frontend Developer'],
    github_url: 'https://github.com/whatlearn70',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    college_verified: true,
    created_at: '2026-11-18 08:00:00',
    updated_at: '2026-11-18 10:45:00',
  },
  {
    user_id: 'usr_seed_arjun_08',
    username: 'arjun_ml_ai',
    display_name: 'Arjun Malhotra',
    avatar_url: '/avatars/arjun-ml.svg',
    bio: 'Specializing in Edge AI, PyTorch & TensorRT. Building autonomous UAV vision & obstacle avoidance systems.',
    college: 'Delhi Technological University (DTU)',
    course: 'B.Tech Computer Engineering',
    academic_year: '3rd Year',
    skills: ['PyTorch', 'Python', 'Computer Vision', 'TensorFlow', 'ROS2', 'CUDA'],
    interests: ['Artificial Intelligence', 'Robotics', 'Autonomous Systems'],
    preferred_roles: ['Machine Learning Engineer', 'Computer Vision Researcher'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    college_verified: true,
    created_at: '2026-11-18 09:00:00',
    updated_at: '2026-11-18 10:30:00',
  },
  {
    user_id: 'usr_seed_ishaan_09',
    username: 'ishaan_devops',
    display_name: 'Ishaan Verma',
    avatar_url: '/avatars/ishaan-cloud.svg',
    bio: 'Distributed systems fanatic & Go developer. Loving Kubernetes, high-concurrency microservices, and gRPC.',
    college: 'Vellore Institute of Technology (VIT), Vellore',
    course: 'B.Tech Information Technology',
    academic_year: '3rd Year',
    skills: ['Go', 'Docker', 'Kubernetes', 'PostgreSQL', 'gRPC', 'Next.js'],
    interests: ['Cloud Native', 'Distributed Systems', 'DevOps'],
    preferred_roles: ['Backend Developer', 'DevOps Engineer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    college_verified: true,
    created_at: '2026-11-18 09:10:00',
    updated_at: '2026-11-18 10:30:00',
  },
  {
    user_id: 'usr_seed_ananya_10',
    username: 'ananya_ux_proto',
    display_name: 'Ananya Sen',
    avatar_url: '/avatars/ananya-design.svg',
    bio: 'Translating human empathy into frictionless design systems & interactive UI. Figma enthusiast and Tailwind craftsman.',
    college: 'Indraprastha Institute of Information Technology Delhi (IIIT-Delhi)',
    course: 'B.Tech Computer Science and Design (CSD)',
    academic_year: '2nd Year',
    skills: ['Figma', 'UI/UX Design', 'Tailwind CSS', 'React', 'Prototyping', 'Design Systems'],
    interests: ['Product Design', 'Design Systems', 'Frontend Development'],
    preferred_roles: ['UI / UX Designer', 'Frontend Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    college_verified: true,
    created_at: '2026-11-18 09:15:00',
    updated_at: '2026-11-18 10:30:00',
  },
  {
    user_id: 'usr_seed_ritika_11',
    username: 'ritika_web3',
    display_name: 'Ritika Saxena',
    avatar_url: '/avatars/ritika-web3.svg',
    bio: 'Smart contract developer & cryptography researcher. Building zero-knowledge proof verification & decentralized identity.',
    college: 'Netaji Subhas University of Technology (NSUT), Delhi',
    course: 'B.Tech Electronics & Communication Engineering',
    academic_year: '4th Year',
    skills: ['Solidity', 'TypeScript', 'Next.js', 'Rust', 'Foundry', 'Node.js'],
    interests: ['Web3', 'Blockchain', 'Cybersecurity', 'Open Source'],
    preferred_roles: ['Smart Contract Developer', 'Full Stack Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    college_verified: true,
    created_at: '2026-11-18 09:20:00',
    updated_at: '2026-11-18 10:30:00',
  },
  {
    user_id: '8710df6b-3d90-4956-835c-92c1cba3e803',
    username: 'addiroy484',
    display_name: 'Aditya Roy',
    avatar_url: 'https://lh3.googleusercontent.com/a/ACg8ocLyX6sXu6X_J5ntEE9f2Qi6MzirevjdQBVK_p2-EcCNtFH7=s96-c',
    bio: "Fine-tuning local LLMs and RAG pipelines. Let's build AI agents that actually work.",
    college: 'Reva University',
    course: 'B.TECH CS CORE',
    academic_year: '2nd Year',
    skills: ['Python', 'PyTorch', 'LangChain', 'Streamlit'],
    interests: ['Open Source', 'Generative AI', 'Hackathons'],
    preferred_roles: ['Backend Developer', 'AI / ML Engineer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    created_at: '2026-11-16 14:30:22',
    updated_at: '2026-11-16 16:01:54',
  },
  {
    user_id: 'a576e9f0-7dd0-4e8e-8054-492780e5dd5c',
    username: 'snehakumari595',
    display_name: 'Sneha Kumari',
    avatar_url: 'https://lh3.googleusercontent.com/a/ACg8ocJ1cmd2DGrwHZ5UGkxWoMNSk7UTyUMP1yObNiuXdC8M4-wCmw=s96-c',
    bio: 'Full-stack builder passionate about collegiate micro-apps and realtime sockets.',
    college: 'DY Patil College of Engg, Pune',
    course: 'B.TECH IT',
    academic_year: '3rd Year',
    skills: ['Next.js', 'TypeScript', 'Node.js', 'Socket.io', 'Supabase'],
    interests: ['Hackathons', 'Web Development', 'EdTech'],
    preferred_roles: ['Full Stack Developer', 'Frontend Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    created_at: '2026-11-10 16:17:36',
    updated_at: '2026-11-12 16:17:36',
  },
  {
    user_id: '150d5497-5cd6-46c5-a5ac-a1c096e53611',
    username: 'meera_iyer',
    display_name: 'Meera Iyer',
    avatar_url: '/avatars/meera-iyer.svg',
    bio: 'Distributed systems & smart campus microcontrollers enthusiast.',
    college: 'PES University (EC Campus), Bengaluru',
    course: 'B.TECH CSE',
    academic_year: '3rd Year',
    skills: ['Go', 'Docker', 'Kubernetes', 'PostgreSQL'],
    interests: ['Cloud Architecture', 'DevOps', 'Distributed Systems'],
    preferred_roles: ['DevOps / Cloud', 'Backend Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    created_at: '2026-11-11 12:00:00',
    updated_at: '2026-11-13 14:00:00',
  },
  {
    user_id: '6d9032dc-c599-4dbc-97b8-d4abf62aef2f',
    username: 'mehrakartik763',
    display_name: 'Kartik Mehra',
    avatar_url: 'https://lh3.googleusercontent.com/a/ACg8ocKUMFn4wcqE9d1PYumD06FlzGhFjJmtDbz9O9T23lz0iNl3lw=s96-c',
    bio: 'Cybersecurity researcher & CTF player. Securing modern web apps.',
    college: 'KIET Ghaziabad',
    course: 'B.TECH CSE',
    academic_year: '4th Year',
    skills: ['Python', 'Network Security', 'Linux', 'Cryptography'],
    interests: ['Cybersecurity', 'Open Source', 'Competitive Programming'],
    preferred_roles: ['Security Engineer', 'Backend Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    created_at: '2026-11-09 10:00:00',
    updated_at: '2026-11-14 18:00:00',
  },
  {
    user_id: '0353f415-7a43-4b0a-bea3-b84b01003d06',
    username: 'rhea_chawla',
    display_name: 'Rhea Chawla',
    avatar_url: '/avatars/rhea-chawla.svg',
    bio: 'UI/UX Designer who codes. Bridging design tokens with React.',
    college: 'Thapar Institute of Engineering and Technology (TIET), Patiala',
    course: 'B.E. Computer Engineering',
    academic_year: '2nd Year',
    skills: ['Figma', 'React', 'Tailwind CSS', 'Next.js'],
    interests: ['Product Design', 'Design Systems', 'Frontend'],
    preferred_roles: ['UI / UX Designer', 'Frontend Developer'],
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    is_suspended: false,
    created_at: '2026-11-08 14:00:00',
    updated_at: '2026-11-15 11:00:00',
  },
  {
    user_id: 'usr_karan_singhania_01',
    username: 'karan_systems',
    display_name: 'Karan Singhania',
    avatar_url: '/avatars/karan-systems.svg',
    bio: 'Low-level systems & async network runtimes in Rust and Go. Building high-throughput microservices and exploring kernel bypass networking.',
    college: 'B.M.S. College of Engineering (BMSCE), Bengaluru',
    course: 'B.Tech Computer Science and Engineering',
    academic_year: '3rd Year',
    skills: ['Rust', 'Go', 'Docker', 'WebSockets', 'PostgreSQL', 'Linux'],
    interests: ['Systems Programming', 'Distributed Systems', 'Open Source', 'Hackathons'],
    preferred_roles: ['Backend Developer', 'Systems Engineer'],
    github_url: 'https://github.com/karansinghania-dev',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 12:00:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_shreya_deshmukh_02',
    username: 'shreya_ml',
    display_name: 'Shreya Deshmukh',
    avatar_url: '/avatars/shreya-ml.svg',
    bio: 'Fine-tuning open-weights LLMs and quantized vision transformers. 2x hackathon winner focused on assistive computer vision and on-device edge AI.',
    college: 'Vishwakarma Institute of Technology (VIT), Pune',
    course: 'B.Tech Artificial Intelligence and Data Science',
    academic_year: '3rd Year',
    skills: ['Python', 'PyTorch', 'FastAPI', 'Hugging Face', 'LangChain', 'Docker'],
    interests: ['Deep Learning', 'Computer Vision', 'Generative AI', 'Hackathons'],
    preferred_roles: ['Machine Learning Engineer', 'AI Researcher'],
    github_url: 'https://github.com/shreyadeshmukh-ai',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 12:15:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_varun_iyer_03',
    username: 'varun_cloud',
    display_name: 'Varun Iyer',
    avatar_url: '/avatars/varun-cloud.svg',
    bio: 'Cloud native and infrastructure automation geek. Setting up zero-downtime multi-cluster Kubernetes deployments and CI/CD gitops pipelines.',
    college: 'Sri Sivasubramaniya Nadar (SSN) College of Engineering, Chennai',
    course: 'B.Tech Information Technology',
    academic_year: '4th Year',
    skills: ['Kubernetes', 'Go', 'Terraform', 'AWS', 'Docker', 'Prometheus', 'Grafana'],
    interests: ['DevOps', 'Cloud Architecture', 'Site Reliability', 'Open Source'],
    preferred_roles: ['DevOps Engineer', 'Cloud Architect'],
    github_url: 'https://github.com/varuniyer-cloud',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 12:30:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_divya_narang_04',
    username: 'divya_frontend',
    display_name: 'Divya Narang',
    avatar_url: '/avatars/divya-frontend.svg',
    bio: 'Crafting pixel-perfect frontend experiences with buttery 60fps animations. Passionate about headless component libraries and accessibility.',
    college: 'Maharaja Surajmal Institute of Technology (MSIT), Delhi',
    course: 'B.Tech Computer Science',
    academic_year: '2nd Year',
    skills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Figma'],
    interests: ['Frontend Engineering', 'UI/UX Design', 'Web Performance', 'Design Systems'],
    preferred_roles: ['Frontend Developer', 'UI / UX Designer'],
    github_url: 'https://github.com/divyanarang-ui',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 12:45:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_tushar_bhatt_05',
    username: 'tushar_web3',
    display_name: 'Tushar Bhattacharya',
    avatar_url: '/avatars/tushar-web3.svg',
    bio: 'Smart contract security researcher & EVM hacker. Writing gas-optimized Solidity protocols and experimenting with ZK-SNARK verifiers on Layer 2s.',
    college: 'Thapar Institute of Engineering & Technology (TIET), Patiala',
    course: 'B.Tech Electronics & Computer Engineering',
    academic_year: '3rd Year',
    skills: ['Solidity', 'Foundry', 'Ethereum', 'TypeScript', 'Next.js', 'Ethers.js'],
    interests: ['Web3', 'Smart Contracts', 'DeFi', 'Zero-Knowledge Proofs'],
    preferred_roles: ['Smart Contract Developer', 'Full-Stack Developer'],
    github_url: 'https://github.com/tusharbhatt-web3',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 13:00:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_aniket_kulkarni_06',
    username: 'aniket_fullstack',
    display_name: 'Aniket Kulkarni',
    avatar_url: '/avatars/aniket-fullstack.svg',
    bio: 'Full-stack engineer who loves shipping MVPs at hackathons in 36 hours flat. Real-time collaborative apps, caching layers, and clean REST APIs.',
    college: 'COEP Technological University, Pune',
    course: 'B.Tech Computer Engineering',
    academic_year: '3rd Year',
    skills: ['Next.js', 'Node.js', 'PostgreSQL', 'Prisma', 'Redis', 'TypeScript', 'GraphQL'],
    interests: ['Web Development', 'Hackathons', 'SaaS Architecture', 'Developer Tools'],
    preferred_roles: ['Full-Stack Developer', 'Lead Engineer'],
    github_url: 'https://github.com/aniketkulkarni-dev',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 13:15:00',
    updated_at: '2026-11-19 18:30:00',
  },
  {
    user_id: 'usr_neeraj_pillai_07',
    username: 'neeraj_mobile',
    display_name: 'Neeraj Pillai',
    avatar_url: '/avatars/neeraj-mobile.svg',
    bio: 'Building cross-platform Flutter & native Android apps with offline-first local SQLite sync. IoT telemetry dashboards and campus utility apps.',
    college: 'National Institute of Technology (NIT) Calicut',
    course: 'B.Tech Electronics & Communication Engineering',
    academic_year: '2nd Year',
    skills: ['Flutter', 'Dart', 'Firebase', 'Kotlin', 'REST APIs', 'Supabase'],
    interests: ['Mobile Development', 'Cross-Platform Apps', 'IoT', 'Hackathons'],
    preferred_roles: ['Mobile App Developer', 'Frontend Developer'],
    github_url: 'https://github.com/neerajpillai-app',
    role: 'student',
    status: 'active',
    is_portfolio_public: true,
    college_verified: true,
    is_suspended: false,
    created_at: '2026-11-19 13:30:00',
    updated_at: '2026-11-19 18:30:00',
  },
];

// Helper: Checks if a profile is genuine and active (not suspended)
function isCompleteProfile(p: Profile | null | undefined): boolean {
  if (!p) return false;
  if (p.is_suspended || p.status === 'suspended') return false;
  return Boolean(p.user_id && (p.username || p.display_name));
}

export default function TeammatesPage() {
  const router = useRouter();
  const { user, profile, openAuthModal } = useAuth();
  const { theme } = useSiteTheme();

  const [allProfiles, setAllProfiles] = useState<Profile[]>(() =>
    FALLBACK_STUDENT_PROFILES.filter((p) => isCompleteProfile(p) && !isFacultyProfile(p))
  );
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('peer');
  const [existingMemberIds, setExistingMemberIds] = useState<string[]>([]);
  const [invitedUserIds, setInvitedUserIds] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');
  const [selectedRoleGroup, setSelectedRoleGroup] = useState<string>('All');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'match' | 'name'>('match');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [inviteModalCandidate, setInviteModalCandidate] = useState<Profile | null>(null);
  const [inviteModalScore, setInviteModalScore] = useState<number | undefined>();

  const [suspendedUserIds, setSuspendedUserIds] = useState<string[]>([]);
  const [facultyUserIds, setFacultyUserIds] = useState<string[]>([]);

  // Load profiles, user projects, and invitations
  const loadData = async () => {
    // Only show skeleton if no cached profiles are displayed yet
    if (allProfiles.length === 0) {
      setIsLoading(true);
    }
    try {
      if (isSupabaseConfigured()) {
        // 0. Fetch match scoring config to retrieve suspended user IDs registry
        let suspendedIds: string[] = [];
        try {
          const { data: settingData } = await supabase
            .from('platform_settings')
            .select('value')
            .eq('key', 'match_scoring_config')
            .maybeSingle();

          if (settingData?.value) {
            if ((settingData.value as any).weights) {
              setMatchWeights((settingData.value as any).weights);
            }
            if (Array.isArray((settingData.value as any).suspended_user_ids)) {
              suspendedIds = (settingData.value as any).suspended_user_ids;
              setSuspendedUserIds(suspendedIds);
            }
          }
        } catch {}

        // Fetch verified faculty registries from platform_settings
        const knownFacultyIds = new Set<string>();
        try {
          const { data: fData } = await supabase
            .from('platform_settings')
            .select('key, value')
            .in('key', ['faculty_access_passcodes', 'digilocker_verifications', 'admin_faculty_registry']);

          if (Array.isArray(fData)) {
            for (const row of fData) {
              if (row.key === 'digilocker_verifications' && Array.isArray(row.value)) {
                row.value.forEach((d: any) => {
                  if (d.userId) knownFacultyIds.add(d.userId);
                });
              }
              if (row.key === 'faculty_access_passcodes') {
                const passcodes = (row.value as any)?.passcodes;
                if (Array.isArray(passcodes)) {
                  passcodes.forEach((p: any) => {
                    if (Array.isArray(p.used_by_user_ids)) {
                      p.used_by_user_ids.forEach((uid: string) => knownFacultyIds.add(uid));
                    }
                  });
                }
              }
              if (row.key === 'admin_faculty_registry' && Array.isArray(row.value)) {
                row.value.forEach((id: string) => knownFacultyIds.add(id));
              }
            }
          }
        } catch {}
        setFacultyUserIds(Array.from(knownFacultyIds));

        // 1. Fetch genuine registered users and verifications in parallel
        const [profsRes, vDataRes, sDataRes] = await Promise.all([
          supabase
            .from('profiles')
            .select('*')
            .or('is_suspended.is.null,is_suspended.eq.false')
            .or('status.is.null,status.neq.suspended')
            .order('college_verified', { ascending: false })
            .order('updated_at', { ascending: false })
            .limit(250),
          supabase
            .from('platform_settings')
            .select('key, value')
            .eq('key', 'linkedin_college_verifications'),
          supabase
            .from('platform_settings')
            .select('value')
            .eq('key', 'student_id_verifications')
            .maybeSingle(),
        ]);

        const profs = profsRes.data;
        const vData = (vDataRes as any)?.data;
        const sData = (sDataRes as any)?.data;

        // Fetch verified college affiliations registry from platform_settings
        const verifiedUserIds = new Set<string>();
        try {
          if (Array.isArray(vData)) {
            for (const row of vData) {
              if (!Array.isArray(row.value)) continue;
              if (row.key === 'linkedin_college_verifications') {
                for (const v of row.value) {
                  const isApproved = v.status === 'approved' || v.collegeVerified === true || v.facultyVerified === true;
                  if (isApproved && v.status !== 'pending' && v.status !== 'rejected') {
                    if (v.userId) verifiedUserIds.add(v.userId);
                    if (v.username) verifiedUserIds.add(v.username.toLowerCase().trim());
                  }
                }
              }
            }
          }

          if (Array.isArray(sData?.value)) {
            for (const s of sData.value) {
              if (s.status === 'approved' || String(s.id || '').includes('faceid')) {
                if (s.userId) verifiedUserIds.add(s.userId);
                if (s.username) verifiedUserIds.add(s.username.toLowerCase().trim());
              }
            }
          }
        } catch {}

        if (profs && Array.isArray(profs)) {
          const list = [...(profs as Profile[])];
          if (profile && profile.user_id && !list.some((p) => p.user_id === profile.user_id)) {
            list.unshift(profile);
          }

          const activeProfs = list
            .filter((p) => {
              if (p.is_suspended || p.status === 'suspended' || suspendedIds.includes(p.user_id)) {
                return false;
              }
              // Strictly exclude faculty members from student teammates directory
              const isFaculty = p.role !== 'student' && (knownFacultyIds.has(p.user_id) || isFacultyProfile(p));
              if (isFaculty) {
                return false;
              }
              // Student accounts are allowed, including the logged-in student
              return isCompleteProfile(p);
            })
            .map((p) => {
              const isVerified =
                Boolean(p.college_verified) ||
                verifiedUserIds.has(p.user_id) ||
                Boolean(p.username && verifiedUserIds.has(p.username.toLowerCase().trim()));
              return { ...p, college_verified: isVerified };
            });

          // Genuine registered student users from the database are displayed
          if (activeProfs.length > 0) {
            setAllProfiles(activeProfs);
            setPageCache('kollabrix_teammates_real_v9', activeProfs);
          } else {
            setAllProfiles(FALLBACK_STUDENT_PROFILES);
          }
        } else {
          setAllProfiles(FALLBACK_STUDENT_PROFILES);
        }

        // 2. If logged in, fetch owned projects
        if (user) {
          const { data: projs } = await supabase
            .from('projects')
            .select('*')
            .eq('owner_id', user.id)
            .in('status', ['Recruiting', 'In Progress'])
            .order('created_at', { ascending: false });

          if (projs && projs.length > 0) {
            setUserProjects(projs as Project[]);
            // Default to first project if available
            setSelectedProjectId((prev) => (prev === 'peer' && projs[0] ? projs[0].id : prev));
          }

          // 3. Fetch existing sent invitations
          let remoteInvitedIds: string[] = [];
          try {
            const { data: invites, error: inviteErr } = await supabase
              .from('project_invitations')
              .select('invitee_id')
              .eq('inviter_id', user.id);

            if (!inviteErr && invites) {
              remoteInvitedIds = invites.map((i) => i.invitee_id);
            }
          } catch {
            // Non-blocking schema cache fallback
          }

          // Merge with locally recorded invitations
          let localInvitedIds: string[] = [];
          if (typeof window !== 'undefined') {
            try {
              const localInvites = JSON.parse(localStorage.getItem('teamforge_sent_invitations') || '[]');
              localInvitedIds = localInvites
                .filter((li: any) => li.inviter_id === user.id)
                .map((li: any) => li.invitee_id);
            } catch {
              // ignore
            }
          }

          const combinedInvitedIds = Array.from(new Set([...remoteInvitedIds, ...localInvitedIds]));
          setInvitedUserIds(combinedInvitedIds);
        }
      }
    } catch (e) {
      console.warn('Error loading teammates data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Evict any legacy mock or stale empty cache from browser storage
  useEffect(() => {
    try {
      localStorage.removeItem('linkora_cache_linkora_teammates_profiles_v7');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v2');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v3');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v4');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v5');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v6');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v7');
      localStorage.removeItem('linkora_cache_kollabrix_teammates_real_v8');
      sessionStorage.removeItem('linkora_cache_linkora_teammates_profiles_v7');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v2');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v3');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v4');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v5');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v6');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v7');
      sessionStorage.removeItem('linkora_cache_kollabrix_teammates_real_v8');
    } catch {}
  }, []);

  // Hydrate cached teammates post-mount to avoid SSR hydration mismatches
  useEffect(() => {
    const cached = getPageCache<Profile[]>('kollabrix_teammates_real_v9');
    if (Array.isArray(cached) && cached.length > 0) {
      const cleanCached = cached.filter((p) => isCompleteProfile(p) && !isFacultyProfile(p));
      if (cleanCached.length > 0) {
        setAllProfiles(cleanCached);
      }
    }
  }, []);

  useEffect(() => {
    loadData();

    const handleRefresh = () => {
      loadData();
    };

    window.addEventListener('linkora_auth_updated', handleRefresh);
    window.addEventListener('linkora_teammates_updated', handleRefresh);
    return () => {
      window.removeEventListener('linkora_auth_updated', handleRefresh);
      window.removeEventListener('linkora_teammates_updated', handleRefresh);
    };
  }, [user, profile?.role]);

  // Load existing project members when selected project changes
  useEffect(() => {
    async function loadMembers() {
      if (selectedProjectId === 'peer' || !isSupabaseConfigured()) {
        setExistingMemberIds([]);
        return;
      }
      try {
        const { data } = await supabase
          .from('project_members')
          .select('user_id')
          .eq('project_id', selectedProjectId);

        if (data) {
          setExistingMemberIds(data.map((m) => m.user_id));
        }
      } catch {
        setExistingMemberIds([]);
      }
    }
    loadMembers();
  }, [selectedProjectId]);

  const activeProject = useMemo(() => {
    return userProjects.find((p) => p.id === selectedProjectId);
  }, [userProjects, selectedProjectId]);

  const [matchWeights, setMatchWeights] = useState<any>();

  useEffect(() => {
    async function loadWeights() {
      if (!isSupabaseConfigured()) return;
      try {
        const { data } = await supabase
          .from('platform_settings')
          .select('value')
          .eq('key', 'match_scoring_config')
          .maybeSingle();

        if (data?.value?.weights) {
          setMatchWeights(data.value.weights);
        }
      } catch {}
    }
    loadWeights();
  }, []);

  // Calculate matches dynamically based on selected project or peer profile
  const matches: TeammateMatch[] = useMemo(() => {
    const pool = [...allProfiles];
    // If logged-in student profile is available and not in pool, add it
    if (
      profile &&
      user &&
      !isFacultyProfile(profile) &&
      isCompleteProfile(profile) &&
      !pool.some((c) => c.user_id === user.id)
    ) {
      pool.unshift(profile);
    }

    if (pool.length === 0) return [];

    const results: TeammateMatch[] = [];

    for (const cand of pool) {
      // Strictly exclude faculty or suspended accounts
      const isFaculty = cand.role !== 'student' && (facultyUserIds.includes(cand.user_id) || isFacultyProfile(cand));
      if (
        cand.is_suspended ||
        cand.status === 'suspended' ||
        suspendedUserIds.includes(cand.user_id) ||
        isFaculty ||
        !isCompleteProfile(cand)
      ) {
        continue;
      }

      // If this candidate is the logged-in student user, show their card prominently with a 99% match
      if (user && cand.user_id === user.id) {
        results.push({
          profile: cand,
          match_score: 99,
          matching_skills: (cand.skills || []).slice(0, 3),
          matching_roles: (cand.preferred_roles || []).slice(0, 2),
          matching_interests: (cand.interests || []).slice(0, 2),
          reasons: ['Your active student builder profile (Visible to campus peers)'],
        });
        continue;
      }

      if (activeProject) {
        const match = calculateProjectTeammateMatch(
          cand,
          activeProject,
          user?.id,
          existingMemberIds,
          matchWeights
        );
        if (match) results.push(match);
      } else if (profile) {
        const match = calculatePeerTeammateMatch(cand, profile, matchWeights);
        if (match) results.push(match);
      } else {
        // Unauthenticated visitor view: rank genuinely by verification & profile completeness
        if (cand.is_portfolio_public === false) continue;
        results.push(calculatePublicTeammateMatch(cand));
      }
    }

    // Rank verified & richly filled builders at the top, incomplete/unverified stubs at the bottom
    return results.sort((a, b) =>
      compareTeammateMatches(a, b, {
        prioritizeQualityTier: !activeProject,
        currentUserId: user?.id,
      })
    );
  }, [allProfiles, activeProject, profile, user, existingMemberIds, matchWeights, suspendedUserIds, facultyUserIds]);

  // Extract unique skills and compute simplified role buckets with live counts
  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    matches.forEach((m) => m.profile.skills?.forEach((s) => set.add(s)));
    return Array.from(set).sort();
  }, [matches]);

  const roleMatchesBucket = (match: TeammateMatch, bucketId: string): boolean => {
    if (bucketId === 'All') return true;
    const text = [
      ...(match.profile.preferred_roles || []),
      match.profile.bio || '',
    ]
      .join(' ')
      .toLowerCase();
    if (bucketId === 'fullstack') return text.includes('full') || text.includes('lead');
    if (bucketId === 'backend') return text.includes('backend') || text.includes('system') || text.includes('devops');
    if (bucketId === 'frontend') return text.includes('front') || text.includes('ui') || text.includes('design');
    if (bucketId === 'aiml') return text.includes('ai') || text.includes('ml') || text.includes('machine') || text.includes('vision');
    return true;
  };

  const roleBuckets: RoleBucket[] = useMemo(() => {
    const defs = [
      { id: 'All', label: 'All Builders' },
      { id: 'fullstack', label: 'Full-Stack' },
      { id: 'backend', label: 'Backend & Systems' },
      { id: 'frontend', label: 'Frontend / UI' },
      { id: 'aiml', label: 'AI / ML' },
    ];
    return defs.map((def) => ({
      id: def.id,
      label: def.label,
      count: matches.filter((m) => roleMatchesBucket(m, def.id)).length,
    }));
  }, [matches]);

  // Apply search, role bucket, skill, verified toggle, and sort
  const filteredMatches = useMemo(() => {
    const list = matches.filter((m) => {
      if (verifiedOnly && !m.profile.college_verified) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = m.profile.display_name.toLowerCase().includes(q);
        const collegeMatch = m.profile.college?.toLowerCase().includes(q);
        const bioMatch = m.profile.bio?.toLowerCase().includes(q);
        const skillMatch = m.profile.skills?.some((s) => s.toLowerCase().includes(q));
        if (!nameMatch && !collegeMatch && !bioMatch && !skillMatch) return false;
      }

      if (selectedSkill !== 'All') {
        const hasSkill = m.profile.skills?.some(
          (s) => s.toLowerCase() === selectedSkill.toLowerCase()
        );
        if (!hasSkill) return false;
      }

      if (!roleMatchesBucket(m, selectedRoleGroup)) return false;

      return true;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) =>
        a.profile.display_name.localeCompare(b.profile.display_name)
      );
    }
    return list;
  }, [matches, verifiedOnly, searchQuery, selectedSkill, selectedRoleGroup, sortBy]);

  const handleOpenInvite = (candMatch: TeammateMatch) => {
    if (user && candMatch.profile.user_id === user.id) return;

    // 1. Unauthenticated visitors: open signup/login modal with 1 click
    if (!user) {
      if (openAuthModal) {
        openAuthModal('signup');
      } else {
        router.push('/login?next=/teammates');
      }
      return;
    }

    // 2. Global Verification Gate: Students must be verified to send teammate invitations
    const isVerifiedUser = Boolean(
      profile?.college_verified ||
      (profile as any)?.student_verified ||
      user?.user_metadata?.college_verified ||
      profile?.role === 'teacher' ||
      profile?.role === 'admin' ||
      Boolean((profile as any)?.faculty_verified)
    );

    if (!isVerifiedUser) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('kollabrix:open-profile-modal', {
            detail: { step: 4 },
          })
        );
      }
      return;
    }

    setInviteModalCandidate(candMatch.profile);
    setInviteModalScore(candMatch.match_score);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedSkill('All');
    setSelectedRoleGroup('All');
    setVerifiedOnly(false);
  };

  return (
    <div className="min-h-screen bg-[#050608] text-zinc-100 relative overflow-x-clip selection:bg-white/20 selection:text-white">
      {/* Subtle Smoked-Champagne Obsidian Studio Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 inset-x-0 h-[460px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 78% 340px at 38% 0%, rgba(178, 146, 108, 0.20) 0%, rgba(120, 96, 70, 0.09) 45%, rgba(5, 6, 8, 0) 78%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 py-8 sm:py-10 space-y-7">
        {/* Clean Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pt-1 pb-2 border-b border-white/[0.07]">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.08]">
              {theme.teammatesTitle || 'Find Your Co-Builder.'}
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              {theme.teammatesSubtitle || 'Browse vetted student engineers and invite matches to your squad.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-zinc-200 hover:text-white border border-white/[0.12] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-zinc-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Pool</span>
            </button>

            {!isFacultyUser(user, profile) && (
              <Link
                href="/projects/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_16px_rgba(255,255,255,0.12)]"
              >
                <span className="text-base leading-none font-bold">+</span>
                <span>Start Project</span>
              </Link>
            )}
          </div>
        </div>

        {/* Unverified Student Alert Banner */}
        {user && profile && !profile.college_verified && !user?.user_metadata?.college_verified && profile.role !== 'teacher' && (
          <div className="p-4 rounded-2xl bg-[#0B0D12] border border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-zinc-300 shrink-0" />
              <div>
                <span className="font-semibold text-white block">Verify your campus ID to appear in Teammates</span>
                <span className="text-zinc-400 text-[11px]">
                  Verify in ~30 seconds to show your builder card and receive squad invitations.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openProfileEditModal(4)}
              className="px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] font-semibold text-xs shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Verify Student ID</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Mobile Match Controls Drawer Toggle */}
        <div className="flex lg:hidden items-center justify-between gap-3">
          <span className="text-xs font-medium text-zinc-400">
            {filteredMatches.length} recommended builder{filteredMatches.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{showMobileFilters ? 'Hide Match Controls' : 'Match Controls'}</span>
          </button>
        </div>

        {/* 2-Pane Layout: Left Sticky Match Sidebar (~25%) + Right Spacious 2-Col Builder Roster (~75%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Sticky Sidebar */}
          <div className={`${showMobileFilters ? 'block' : 'hidden lg:block'} lg:col-span-3 lg:sticky lg:top-24`}>
            <TeammatesMatchRail
              selectedProjectId={selectedProjectId}
              userProjects={userProjects}
              onSelectProject={setSelectedProjectId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              roleBuckets={roleBuckets}
              selectedRoleGroup={selectedRoleGroup}
              onSelectRoleGroup={setSelectedRoleGroup}
              verifiedOnly={verifiedOnly}
              onToggleVerifiedOnly={() => setVerifiedOnly((v) => !v)}
            />
          </div>

          {/* Right Builder Dossier Grid */}
          <div className="lg:col-span-9 space-y-5">
            {/* Clean Roster Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-base sm:text-lg font-semibold text-white">
                  {filteredMatches.length} Recommended Builder{filteredMatches.length === 1 ? '' : 's'}
                </h2>
                {activeProject && (
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-400 truncate max-w-[220px]">
                    for {activeProject.title}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <select
                  aria-label="Filter by skill"
                  value={selectedSkill}
                  onChange={(e) => setSelectedSkill(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-white/20 cursor-pointer"
                >
                  <option value="All">Skill: Any</option>
                  {availableSkills.map((sk) => (
                    <option key={sk} value={sk}>
                      {sk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort builders"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'match' | 'name')}
                  className="px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-white/20 cursor-pointer"
                >
                  <option value="match">Ranked by Match</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Cards Viewport (Borderless Scroll-Blur Window so page & filters remain steady) */}
            <div className="relative overflow-hidden">
              <div className="scroll-blur-curtain-top" />
              <div className="scroll-blur-curtain-bottom" />

              <div className="tech-scroll-viewport blur-focus-scroll lg:pr-2 py-4">
                {isLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                    {Array.from({ length: 4 }).map((_, n) => (
                      <TeammateCardSkeleton key={n} />
                    ))}
                  </div>
                ) : filteredMatches.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                    {filteredMatches.map((match, idx) => (
                      <div
                        key={match.profile.user_id}
                        className="blur-to-focus-card h-full"
                        style={{ animationDelay: `${Math.min(idx * 30, 300)}ms` }}
                      >
                        <TeammateDossierCard
                          match={match}
                          isCurrentUser={Boolean(user?.id && match.profile.user_id === user.id)}
                          isInvited={invitedUserIds.includes(match.profile.user_id)}
                          isTopMatch={idx === 0 && !(user?.id && match.profile.user_id === user.id)}
                          isAuthenticated={Boolean(user)}
                          onInvite={handleOpenInvite}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 rounded-3xl bg-[#0B0D12] border border-white/[0.08] text-center space-y-4 my-4 max-w-lg mx-auto">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center mx-auto text-zinc-300">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">No Matching Builders Found</h3>
                      <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                        Try clearing your skill/role filters or disabling the verified-only toggle.
                      </p>
                    </div>
                    {(searchQuery || selectedSkill !== 'All' || selectedRoleGroup !== 'All' || verifiedOnly) && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Invite Modal */}
        <InviteTeammateModal
          isOpen={Boolean(inviteModalCandidate)}
          onClose={() => setInviteModalCandidate(null)}
          candidate={inviteModalCandidate}
          matchScore={inviteModalScore}
          initialProjectId={activeProject?.id}
          onSuccess={() => {
            if (inviteModalCandidate) {
              setInvitedUserIds((prev) => [...prev, inviteModalCandidate.user_id]);
            }
          }}
        />
      </div>
    </div>
  );
}
