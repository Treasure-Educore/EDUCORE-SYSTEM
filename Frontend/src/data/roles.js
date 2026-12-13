export const roles = [
  {
    key: "principal",
    label: "Principal",
    description: "Manage the entire school operations",
    href: "/login?role=principal",
  },
  {
    key: "head-teacher",
    label: "Head Teacher",
    description: "Supervise academics and school activities",
    href: "/login?role=head-teacher",
  },
  {
    key: "dos",
    label: "Director of Studies (DOS)",
    description: "Coordinate curriculum and examinations",
    href: "/login?role=dos",
  },
  {
    key: "teacher",
    label: "Teacher",
    description: "Manage classes, assessments and attendance",
    href: "/login?role=teacher",
  },
  {
    key: "non-teaching-staff",
    label: "Administrator",
    description: "Access administrative and support services",
    href: "/login?role=non-teaching-staff",
  },
  {
    key: "bursar",
    label: "Bursar",
    description: "Manage fees, payments and school expenses",
    href: "/login?role=bursar",
  },
];

// Backend role -> role key used by this app's screens and permissions.
export const backendRoleToFrontend = {
  admin: "principal",
  head_teacher: "head-teacher",
  dos: "dos",
  teacher: "teacher",
  non_teaching: "non-teaching-staff",
  bursar: "bursar",
};

export const frontendRoleToBackend = Object.fromEntries(
  Object.entries(backendRoleToFrontend).map(([backend, frontend]) => [frontend, backend]),
);

export function roleLabelFor(roleKey) {
  return roles.find((role) => role.key === roleKey)?.label || roleKey;
}

const SELECTED_ROLE_KEY = "educore.selectedRole";

export function persistSelectedRole(roleKey) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(SELECTED_ROLE_KEY, roleKey);
  } catch {
    // Ignore storage failures so role selection never crashes the landing page.
  }
}

export function loadSelectedRole() {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(SELECTED_ROLE_KEY);
  } catch {
    return null;
  }
}

export function clearSelectedRole() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(SELECTED_ROLE_KEY);
  } catch {
    // Ignore storage failures so logout still completes.
  }
}