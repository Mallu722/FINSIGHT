import {
  Activity,
  BarChart3,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  Layers,
  LucideIcon,
  Users,
} from "lucide-react";

export type UserRole = "Risk Analyst" | "Data Scientist" | "Manager";

export interface NavItem {
  href: string;
  label: string;
  helper: string;
  icon: LucideIcon;
  group: string;
  roles: UserRole[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "HOME",
    items: [
      {
        href: "/dashboard",
        label: "Overview",
        helper: "Role-Specific Workspace",
        icon: LayoutDashboard,
        group: "Home",
        roles: ["Risk Analyst", "Data Scientist", "Manager"],
      },
    ],
  },
  {
    title: "DATA & MODELS",
    items: [
      {
        href: "/datasets",
        label: "Upload & Data Health",
        helper: "CSV Upload, Quality & Charts",
        icon: Database,
        group: "Data & Models",
        roles: ["Data Scientist"],
      },
      {
        href: "/models",
        label: "Models & Accuracy",
        helper: "Train, Compare & Governance",
        icon: BarChart3,
        group: "Data & Models",
        roles: ["Data Scientist", "Manager"],
      },
    ],
  },
  {
    title: "BORROWER DECISIONS",
    items: [
      {
        href: "/customers",
        label: "Check Customer Risk",
        helper: "Score, Why & What-If",
        icon: Users,
        group: "Borrower Decisions",
        roles: ["Risk Analyst", "Data Scientist", "Manager"],
      },
      {
        href: "/interventions",
        label: "Team Review Queue",
        helper: "Follow-ups & Decisions",
        icon: ClipboardCheck,
        group: "Borrower Decisions",
        roles: ["Risk Analyst", "Manager"],
      },
      {
        href: "/segmentation",
        label: "Customer Groups",
        helper: "Segments & Fairness",
        icon: Layers,
        group: "Borrower Decisions",
        roles: ["Risk Analyst", "Data Scientist", "Manager"],
      },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      {
        href: "/monitoring",
        label: "System Health & Help",
        helper: "Drift Check & Audit Log",
        icon: Activity,
        group: "System",
        roles: ["Data Scientist", "Manager"],
      },
    ],
  },
];

export function getNavGroupsForRole(role?: string): NavGroup[] {
  const activeRole = (role as UserRole) || "Risk Analyst";
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(activeRole)),
  })).filter((group) => group.items.length > 0);
}

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function getRouteMeta(pathname: string): { group: string; label: string } {
  const exact = ALL_NAV_ITEMS.find((i) => i.href === pathname);
  if (exact) return { group: exact.group, label: exact.label };
  if (pathname.startsWith("/customers/")) return { group: "Borrower Decisions", label: "Customer Risk Report" };
  return { group: "Home", label: "Overview" };
}
