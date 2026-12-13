// Shared helpers that turn backend dashboard data into card props.
const accents = ["blue", "emerald", "violet", "gold"];

function iconFor(label) {
  const text = label.toLowerCase();
  if (text.includes("student")) return "students";
  if (text.includes("staff") || text.includes("teacher")) return "teachers";
  if (text.includes("class") || text.includes("lesson") || text.includes("subject")) return "classes";
  if (text.includes("attendance")) return "attendance";
  return "revenue";
}

export function metricToCard(metric, index) {
  return {
    title: metric.label,
    value: typeof metric.value === "number" ? metric.value.toLocaleString() : metric.value,
    trend: metric.trend || "",
    trendDirection: "none",
    subtitle: "",
    accent: accents[index % accents.length],
    icon: iconFor(metric.label),
  };
}

export function recentStudents(students, count = 6) {
  return [...students]
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, count);
}

export function studentRow(student) {
  return {
    id: student.studentNumber,
    name: student.fullName,
    className: student.stream || "Unassigned",
    guardian: student.parentDetails,
    status: student.status,
  };
}

export function countBy(items, keyFn) {
  const counts = new Map();
  items.forEach((item) => {
    const key = keyFn(item) || "Unassigned";
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts.entries()].map(([label, value]) => ({ label, value }));
}