// Offline matching intentionally favors precision. Each citation is a literal input slice.
const stop = new Set(
  "the and with for from this that are you your our their role into have has job working using use will can responsible experience years should must including best required excellent relevant skills work build built create develop design manage maintain support strong ability team teams knowledge new understanding across building ensure looking proven preferred needed requirements responsibilities including such well like about writing write based plus professional highly seeking ideal candidate".split(
    " ",
  ),
);
function terms(s) {
  const normalized = s
    .toLowerCase()
    .replace(/\bk8s\b/g, "kubernetes")
    .replace(/\bml\b/g, "machine learning")
    .replace(/\bjs\b/g, "javascript")
    .replace(/\bci\/cd\b/g, "cicd");
  return [
    ...new Set(
      (normalized.match(/[a-z0-9][a-z0-9+#.-]*/g) || [])
        .map((w) => w.replace(/[.]+$/, ""))
        .filter((w) => w.length > 2 && !stop.has(w))
        .map((w) => (w.length > 4 ? w.replace(/s$/, "") : w)),
    ),
  ];
}
function split(text) {
  return text
    .split(/[\n•]+|(?<=[.!?])\s+/)
    .map((s) => s.trim().replace(/^[-*]\s+/, ""))
    .filter((s) => s.length > 5)
    .flatMap((s) => s.match(/[\s\S]{1,440}/g) || []);
}
export function localReview(resume, job) {
  const cv = split(resume).map((text, id) => ({
    text,
    id,
    words: new Set(terms(text)),
  }));
  const jobs = split(job),
    rows = [];
  for (const [jobId, requirement] of jobs.entries()) {
    if (
      jobs.length > 1 &&
      (requirement.endsWith(":") ||
        /^(about us|benefits|salary|equal opportunity|we offer|job title|apply now)/i.test(
          requirement,
        ))
    )
      continue;
    if (
      jobId === 0 &&
      jobs.length > 1 &&
      /^([\w /-]+ )?(engineer|analyst|developer|scientist|manager|designer)(\s*[·|–-].*)?$/i.test(
        requirement,
      )
    )
      continue;
    const keywords = terms(requirement);
    if (!keywords.length) continue;
    let best = null,
      matched = [];
    for (const line of cv) {
      const overlap = keywords.filter((k) => line.words.has(k));
      if (overlap.length > matched.length) {
        best = line;
        matched = overlap;
      }
    }
    const strong =
      matched.length >= 2 && matched.length / keywords.length >= 0.65;
    const status = strong ? "direct" : matched.length ? "partial" : "missing";
    rows.push({
      jobId,
      requirement,
      status,
      evidence: best?.text || "",
      resumeId: best?.id,
      matched,
    });
    if (rows.length === 12) break;
  }
  if (!rows.length)
    throw Error("Add more specific job requirements, preferably one per line.");
  return { rows, practice: [], trace: [], kind: "local" };
}
export function prompts(rows) {
  return rows.map((r, row) => ({
    row,
    question:
      r.status === "missing"
        ? "How would you get started on this requirement? “" +
          r.requirement +
          "”"
        : "Which project best demonstrates this requirement? “" +
          r.requirement +
          "”",
    exercise:
      r.status === "missing"
        ? "Design a small demonstration. Define an input, a measurable success criterion and a failure case. Be clear about what you have yet to try."
        : "Explain the situation, your individual contribution and one result. Describe a tradeoff and how you verified the outcome.",
  }));
}
export function redact(text) {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(/(?<!\w)\+?\d[\d ().-]{7,}\d(?!\w)/g, "[phone]")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "[link]");
}
