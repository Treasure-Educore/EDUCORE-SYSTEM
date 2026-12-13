// Who may do what in the UI. The backend enforces the same rules; this only hides buttons.
export const canRegisterStudents = (role) => ["principal", "head-teacher", "non-teaching-staff"].includes(role);
export const canDeleteStudents = (role) => ["principal", "head-teacher"].includes(role);
export const canManageStaff = (role) => ["principal", "head-teacher"].includes(role);
export const canPostAnnouncements = (role) => ["principal", "head-teacher"].includes(role);
export const canTakeAttendance = (role) => ["principal", "head-teacher", "dos", "teacher"].includes(role);
export const canViewAttendance = (role) => ["principal", "head-teacher", "dos", "teacher", "non-teaching-staff"].includes(role);