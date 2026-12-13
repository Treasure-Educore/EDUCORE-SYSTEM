// Translates between the staff screens and what the backend stores.
// Job titles shown in the UI decide the system role (which controls permissions) via TITLE_TO_ROLE.

export const teacherTitles = ["Teacher", "Class Teacher", "Head of Department", "Deputy Head Teacher", "Director of Studies", "Games Teacher"];
export const administrativeTitles = ["Accountant", "Librarian", "Secretary", "Nurse", "ICT Administrator"];
export const allTitles = [...teacherTitles, ...administrativeTitles];

const TITLE_TO_ROLE = {
  "Director of Studies": "dos",
  "Deputy Head Teacher": "head_teacher",
  Accountant: "bursar",
};

export const backendRoleLabel = {
  admin: "Principal",
  head_teacher: "Head Teacher",
  dos: "Director of Studies",
  teacher: "Teacher",
  bursar: "Bursar",
  non_teaching: "Administrator",
};

const TEACHING_ROLES = ["teacher", "dos", "head_teacher"];

export function titleToBackendRole(title, staffType) {
  return TITLE_TO_ROLE[title] || (staffType === "teacher" ? "teacher" : "non_teaching");
}

export function staffTypeOf(member) {
  return member.extra?.staffType || (TEACHING_ROLES.includes(member.role) ? "teacher" : "non-teaching");
}

export function primaryRoleOf(member) {
  return member.extra?.primaryRole || backendRoleLabel[member.role] || member.role;
}

export function nameParts(fullName = "") {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] || "", lastName: parts.slice(1).join(" ") };
}

export function initials(fullName = "") {
  const { firstName, lastName } = nameParts(fullName);
  return `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase() || "S";
}

export function parseList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Backend staff detail -> staff form state */
export function detailToForm(detail) {
  const extra = detail?.extra || {};
  const { firstName, lastName } = nameParts(detail?.fullName);
  const staffType = detail ? staffTypeOf(detail) : "teacher";
  return {
    staffType,
    firstName,
    lastName,
    gender: detail?.gender || "",
    dateOfBirth: extra.dateOfBirth || "",
    nationalId: extra.nationalId || "",
    phoneNumber: detail?.phone || "",
    email: detail?.email || "",
    password: "",
    address: extra.address || "",
    dateOfEmployment: extra.dateOfEmployment || "",
    profilePhoto: extra.profilePhoto || "",
    status: detail?.status === "Inactive" ? "inactive" : "active",
    subjectIds: detail?.subjectIds || [],
    departmentId: detail?.departmentId || "",
    qualification: extra.qualification || "",
    classAssigned: detail?.classTeacher && detail.classTeacher !== "—" ? detail.classTeacher : "",
    position: extra.position || "",
    primaryRole: detail ? primaryRoleOf(detail) : "Teacher",
    additionalRoles: (extra.additionalRoles || []).join(", "),
  };
}

/** Staff form state -> request body for POST/PATCH /staff/ */
export function formToPayload(form, { includeRole = true, creating = false } = {}) {
  const payload = {
    full_name: `${form.firstName} ${form.lastName}`.replace(/\s+/g, " ").trim(),
    email: form.email.trim(),
    phone: form.phoneNumber.trim(),
    gender: form.gender,
    department_id: form.departmentId || null,
    subject_ids: form.staffType === "teacher" ? form.subjectIds : [],
    class_teacher_stream: form.staffType === "teacher" ? form.classAssigned : "",
    status: form.status === "inactive" ? "Inactive" : "Active",
    extra: {
      staffType: form.staffType,
      dateOfBirth: form.dateOfBirth,
      nationalId: form.nationalId,
      address: form.address,
      dateOfEmployment: form.dateOfEmployment,
      profilePhoto: form.profilePhoto,
      qualification: form.qualification,
      position: form.position,
      primaryRole: form.primaryRole,
      additionalRoles: parseList(form.additionalRoles),
    },
  };
  if (includeRole) payload.role = titleToBackendRole(form.primaryRole, form.staffType);
  if (creating) {
    payload.password = form.password;
    delete payload.status; // new accounts always start Active
  }
  return payload;
}