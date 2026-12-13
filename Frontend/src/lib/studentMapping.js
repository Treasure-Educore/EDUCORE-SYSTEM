// Translates between the multi-step admission form and what the backend stores.
// Core columns go to real fields; everything else rides in `extra` (never files or photos).

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function splitStreamName(displayName = "") {
  const [className = "", ...rest] = String(displayName).trim().split(" ");
  return { className, stream: rest.join(" ") };
}

export function fullNameFromDraft(personal) {
  return [personal.firstName, personal.middleName, personal.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
}

function admissionYear(draft) {
  const fromDate = String(draft.academic.admissionDate || "").slice(0, 4);
  const fromYear = String(draft.academic.academicYear || "").match(/\d{4}/)?.[0];
  return (/^\d{4}$/.test(fromDate) && fromDate) || fromYear || String(new Date().getFullYear());
}

/** Admission draft -> request body for POST/PATCH /students/ */
export function draftToPayload(draft, { streams = [], dormitories = [] } = {}) {
  const { personal, academic, guardians } = draft;
  const guardian = guardians[0] || {};
  const stream = streams.find((item) => item.id === academic.streamId);
  const dormitory = dormitories.find((item) => item.id === academic.dormitoryId);

  const extra = clone({
    admissionNumber: draft.admissionNumber || "",
    personal: { ...personal, photo: "" },
    guardians,
    academic: { ...academic },
    medical: draft.medical,
    transport: draft.transport,
    fees: draft.fees,
  });
  // Files and photos are not stored by the backend yet.
  delete extra.documents;

  return {
    full_name: fullNameFromDraft(personal),
    date_of_birth: personal.dateOfBirth,
    gender: personal.gender,
    parent_details: [guardian.name, guardian.phoneNumber].filter(Boolean).join(" - "),
    year_of_entry: admissionYear(draft),
    stream: stream?.id || null,
    dormitory: dormitory?.id || null,
    club: null,
    status: academic.status === "Inactive" ? "Inactive" : "Active",
    extra,
  };
}

/** API student detail -> the record shape `createEmptyStudentAdmission` understands. */
export function detailToRecord(detail) {
  if (!detail) return null;
  const extra = detail.extra || {};
  const names = String(detail.fullName || "").split(" ").filter(Boolean);
  const { className, stream } = splitStreamName(detail.stream);

  return {
    id: detail.id,
    admissionNumber: extra.admissionNumber || "",
    studentNumber: detail.studentNumber,
    personal: {
      firstName: names[0] || "",
      lastName: names.length > 1 ? names[names.length - 1] : "",
      middleName: names.slice(1, -1).join(" "),
      ...(extra.personal || {}),
      gender: detail.gender,
      dateOfBirth: detail.dateOfBirth,
    },
    guardians: extra.guardians,
    academic: {
      ...(extra.academic || {}),
      className,
      stream,
      streamId: detail.streamId || "",
      dormitoryId: detail.dormitoryId || "",
      house: detail.dormitory || (extra.academic || {}).house || "",
      status: detail.status,
    },
    medical: extra.medical,
    transport: extra.transport,
    fees: extra.fees,
    guardianName: (detail.parentDetails || "").split(" - ")[0],
    phoneNumber: (detail.parentDetails || "").split(" - ")[1] || "",
    confirmationAccepted: false,
  };
}