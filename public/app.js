import { localReview, prompts, redact } from "./local.js";
const $ = (id) => document.getElementById(id);
function node(tag, cls = "", text = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
function button(text, fn, cls = "secondary") {
  const b = node("button", cls, text);
  b.onclick = fn;
  return b;
}
const icons = {
  shield: "M12 3 4 6v6q0 6 8 10 8-4 8-10V6z M8 12l3 3 5-6",
  down: "m6 9 6 6 6-6",
  play: "M8 5v14l11-7z",
  file: "M5 3h9l5 5v13H5z M14 3v6h5M9 13h6M9 17h6",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  case: "M3 7h18v13H3zM8 7V4h8v3M3 12q9 5 18 0M12 13v3",
  paste: "M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  download: "M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4",
};
for (const item of document.querySelectorAll("[data-icon]")) {
  item.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[item.dataset.icon] +
    '"/></svg>';
}
let mode = "local",
  key = "",
  current = null,
  tab = "evidence",
  filter = "all",
  timer,
  controller;
const labels = { direct: "Direct", partial: "Partial", missing: "Missing" };
const storage = "roleproof-reviews-v1";
function saved() {
  try {
    return JSON.parse(localStorage.getItem(storage) || "[]");
  } catch {
    return [];
  }
}
function persist(items) {
  try {
    localStorage.setItem(storage, JSON.stringify(items));
    $("savedCount").textContent = items.length;
    return true;
  } catch {
    notice("Storage is unavailable. Export a copy instead.");
    return false;
  }
}
$("savedCount").textContent = saved().length;
function notice(message) {
  clearTimeout(timer);
  $("notice").textContent = message;
  $("notice").hidden = false;
  timer = setTimeout(() => ($("notice").hidden = true), 5500);
}
function show(page) {
  for (const id of ["workspace", "report", "saved"]) $(id).hidden = id !== page;
  $("resumeReview").hidden = !current || page !== "workspace";
  $("home").classList.toggle("active", page !== "saved");
  $("history").classList.toggle("active", page === "saved");
  $("notice").hidden = true;
  window.scrollTo(0, 0);
}
function modal(title, ...els) {
  $("modalTitle").textContent = title;
  $("body").replaceChildren(...els);
  $("modal").showModal();
}
const close = () => $("modal").close();
$("close").onclick = close;
$("modal").addEventListener("close", () => {
  $("body").replaceChildren();
});
const para = (t) => node("p", "", t);
$("guide").onclick = () =>
  modal(
    "How reviews work",
    para(
      "1. Import a text-based PDF or paste your résumé and one job description. Check the extracted text before continuing.",
    ),
    para(
      "2. Local mode matches words across up to 12 role statements. AI mode uses a private code and reviews up to eight selected requirements with two specialist agents.",
    ),
    para(
      "3. Inspect the quotes. Adjust labels, practice questions, and save a copy on your device or export a text file.",
    ),
    para(
      "A “missing” label means the review found no supporting line. It says nothing about whether you can do the work.",
    ),
    button(
      "Try the sample",
      () => {
        close();
        sample();
      },
      "primary",
    ),
  );
$("policy").onclick = () =>
  modal(
    "Privacy & limitations",
    para(
      "Local review runs in your browser. File parsing uses a bundled copy of PDF.js. No document content goes to the server in local mode.",
    ),
    para(
      "AI review sends text through Vercel to Google Gemini or Mistral after confirmation. Basic email, phone and link masking can miss details. Names and employers may remain. Remove private or confidential information yourself. Provider retention policies apply.",
    ),
    para(
      "Saved reviews include your inputs and notes in unencrypted browser storage. Anyone using this browser profile can read them. Delete them from Saved.",
    ),
    para(
      "Labels and coaching may be inaccurate. A citation confirms the source text only. This tool does not predict hiring outcomes, submit applications or contact anyone.",
    ),
  );
function setMode(next, code = "") {
  mode = next;
  key = code;
  $("modeLabel").textContent =
    mode === "local"
      ? "Local mode"
      : mode === "auto"
        ? "AI · Auto"
        : mode === "gemini"
          ? "AI · Gemini"
          : "AI · Mistral";
  $("mode").classList.toggle("ai", mode !== "local");
  if (current && !$("report").hidden && tab === "practice") render();
  $("privacy").textContent =
    mode === "local"
      ? "Local analysis keeps both documents in this browser."
      : "You’ll preview the masked text before AI review.";
}
$("mode").onclick = () => {
  const select = node("select");
  select.setAttribute("aria-label", "Review mode");
  for (const [value, label] of Object.entries({
    local: "Local · keyword matching",
    auto: "AI · automatic routing",
    gemini: "AI · Gemini only",
    mistral: "AI · Mistral only",
  })) {
    select.add(new Option(label, value));
  }
  select.value = mode;
  const pass = node("input");
  pass.type = "password";
  pass.autocomplete = "off";
  pass.placeholder = "Private access code";
  pass.setAttribute("aria-label", "Private access code");
  pass.value = key;
  const help = para(
    "AI mode uses a private access code kept in memory for this tab. Automatic routing may use both Google and Mistral. The sample shows a recorded run without needing a code.",
  );
  const change = () => {
    pass.hidden = select.value === "local";
    help.hidden = pass.hidden;
  };
  select.onchange = change;
  change();
  modal(
    "Review mode",
    select,
    help,
    pass,
    button(
      "Use this mode",
      () => {
        if (!pass.hidden && !pass.value.trim()) {
          pass.focus();
          pass.placeholder = "Enter your code first";
          return;
        }
        setMode(select.value, pass.hidden ? "" : pass.value.trim());
        close();
      },
      "primary",
    ),
  );
};
function counts() {
  $("rCount").textContent =
    $("resume").value.length.toLocaleString("en-US") + " / 12,000";
  $("jCount").textContent =
    $("job").value.length.toLocaleString("en-US") + " / 8,000";
}
for (const id of ["resume", "job"]) $(id).oninput = counts;
function fill(resume = "", job = "") {
  $("resume").value = resume;
  $("job").value = job;
  $("filename").textContent = "PDF, TXT or MD · 5 MB max";
  counts();
}
$("reset").onclick = () => {
  if (!$("resume").value && !$("job").value) return;
  modal(
    "Clear both inputs?",
    para("Saved reviews stay on this device."),
    button(
      "Clear inputs",
      () => {
        fill();
        current = null;
        $("resumeReview").hidden = true;
        close();
      },
      "primary",
    ),
  );
};
$("paste").onclick = async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text.length > 8000) throw Error("long");
    $("job").value = text;
    counts();
  } catch (e) {
    $("job").focus();
    notice(
      e.message === "long"
        ? "Paste a shorter excerpt of up to 8,000 characters."
        : "Paste directly into the job description field.",
    );
  }
};
$("upload").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  if (!file) return;
  $("file").value = "";
  $("upload").disabled = true;
  $("filename").textContent = "Reading file…";
  try {
    if (file.size > 5242880) throw Error("Use a file under 5 MB.");
    let text = "";
    if (/\.pdf$/i.test(file.name)) {
      const pdf = await import("./vendor/pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
      const doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
        enableXfa: false,
        disableFontFace: true,
      }).promise;
      try {
        if (doc.numPages > 12)
          throw Error("Use a résumé of 12 pages or fewer.");
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i),
            content = await page.getTextContent();
          text +=
            content.items
              .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
              .join("") + "\n";
        }
      } finally {
        await doc.destroy();
      }
    } else if (/\.(txt|md)$/i.test(file.name)) text = await file.text();
    else throw Error("Choose a PDF, TXT or MD file.");
    text = text.replace(/[ \t]+/g, " ").trim();
    if (text.length < 30)
      throw Error("No readable text found. Paste the résumé text instead.");
    if (text.length > 12000)
      throw Error("Choose an excerpt of up to 12,000 characters and paste it.");
    $("resume").value = text;
    $("filename").textContent = file.name;
    counts();
  } catch (e) {
    $("filename").textContent = "Import unsuccessful";
    notice(
      e.name === "Error"
        ? e.message
        : "Could not read the file. Paste its text instead.",
    );
  } finally {
    $("upload").disabled = false;
  }
};
async function sample() {
  if (controller) return;
  try {
    const [inputs, result] = await Promise.all(
      ["sample", "example"].map((name) =>
        fetch("/" + name + ".json").then((r) => r.json()),
      ),
    );
    openReview({
      ...inputs,
      ...result,
      kind: "sample",
      title: "Machine Learning Engineer · Sample",
    });
  } catch {
    notice("Could not load the sample. Please try again.");
  }
}
$("sample").onclick = sample;
$("home").onclick = () => show("workspace");
$("resumeReview").onclick = () => {
  show("report");
  render();
};
$("back").onclick = () => {
  fill(current.resume, current.job);
  show("workspace");
};
$("new").onclick = () => {
  show("workspace");
  if ($("resume").value || $("job").value) $("reset").click();
};
function busy(state) {
  $("progress").hidden = !state;
  for (const id of [
    "run",
    "reset",
    "upload",
    "paste",
    "sample",
    "resume",
    "job",
    "mode",
    "history",
  ])
    $(id).disabled = state;
}
$("cancel").onclick = () => controller?.abort();
async function runAI(data) {
  controller = new AbortController();
  busy(true);
  const cutoff = setTimeout(() => controller?.abort(), 115000);
  try {
    const response = await fetch("/api/review", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.trace?.some((t) => t.kind?.includes("RateLimit")))
        throw Error(
          "Provider rate limit reached. Try Auto mode or review locally.",
        );
      throw Error(result.error || "Review could not finish.");
    }
    openReview({ ...data, ...result, kind: "ai" });
  } catch (e) {
    notice(
      e.name === "AbortError"
        ? "Stopped waiting. An in-flight model call may still finish."
        : e instanceof SyntaxError
          ? "Service unavailable. Try local review."
          : e.message,
    );
  } finally {
    clearTimeout(cutoff);
    busy(false);
    controller = null;
  }
}
$("run").onclick = () => {
  const resume = $("resume").value.trim(),
    job = $("job").value.trim();
  if (resume.length < 60 || job.length < 40) {
    notice(
      "Add at least 60 résumé characters and 40 job description characters.",
    );
    $(resume.length < 60 ? "resume" : "job").focus();
    return;
  }
  if (mode === "local") {
    try {
      openReview({ resume, job, ...localReview(resume, job) });
    } catch (e) {
      notice(e.message);
    }
    return;
  }
  const data = { resume: redact(resume), job: redact(job), mode };
  const panels = ["resume", "job"].map((id) => {
    const d = node("details");
    d.append(
      node(
        "summary",
        "",
        id === "resume" ? "Preview résumé" : "Preview job description",
      ),
      node("pre", "", data[id]),
    );
    return d;
  });
  const providers =
    mode === "auto"
      ? "Google Gemini and possibly Mistral"
      : mode === "gemini"
        ? "Google Gemini"
        : "Mistral";
  modal(
    "Approve AI review",
    para(
      "Send the following text through Vercel to " +
        providers +
        "? Check for sensitive information. Names may remain. This uses your provider quota.",
    ),
    ...panels,
    button(
      "Approve and run",
      () => {
        close();
        runAI(data);
      },
      "primary",
    ),
    button("Go back and edit", close, "plain"),
  );
};
function openReview(data) {
  current = {
    id: crypto.randomUUID(),
    answers: {},
    feedback: {},
    checks: {},
    notes: "",
    ...data,
  };
  if (!current.practice?.length) {
    current.practice = prompts(current.rows);
    current.templates = true;
  }
  tab = "evidence";
  filter = "all";
  show("report");
  render();
}
function count(status) {
  return current.rows.filter((r) => r.status === status).length;
}
function render() {
  $("runLabel").textContent = {
    local: "LOCAL KEYWORD REVIEW",
    sample: "RECORDED AI SAMPLE",
    ai: "AI REVIEW",
  }[current.kind];
  $("interpret").textContent =
    current.kind === "local"
      ? "Local labels reflect word overlap. Verify every match before using it."
      : "Review each quote against the requirement. You can change the evidence and labels.";
  $("summary").replaceChildren(
    ...Object.keys(labels).map((k) => {
      const box = node("div", k);
      box.append(node("b", "", count(k)), labels[k]);
      return box;
    }),
  );
  for (const b of document.querySelectorAll("[data-tab]")) {
    b.classList.toggle("active", b.dataset.tab === tab);
    b.setAttribute("aria-pressed", b.dataset.tab === tab);
    b.onclick = () => {
      tab = b.dataset.tab;
      render();
    };
  }
  const panel = $("panel");
  panel.replaceChildren();
  ({ evidence, practice, notes, trace })[tab](panel);
}
function editEvidence(row) {
  const list = node("select");
  list.setAttribute("aria-label", "Supporting résumé excerpt");
  list.add(new Option("No supporting excerpt", ""));
  const parts = [
    ...new Set(
      [
        row.evidence,
        ...current.resume.split(/[\n•]+|(?<=[.!?])\s+/).map((s) => s.trim()),
      ].filter(Boolean),
    ),
  ];
  for (const part of parts) list.add(new Option(part.slice(0, 100), part));
  list.value = row.evidence;
  const text = para(list.value);
  list.onchange = () => (text.textContent = list.value);
  modal(
    "Choose supporting evidence",
    para(
      "Select an existing excerpt from the résumé. Review the label after changing it.",
    ),
    list,
    text,
    button(
      "Apply excerpt",
      () => {
        current.practice.forEach((item, i) => {
          if (current.rows[item.row] === row) delete current.feedback[i];
        });
        row.evidence = list.value;
        row.status = list.value ? "partial" : "missing";
        row.edited = true;
        row.flags = [];
        row.matched = [];
        row.resumeId = null;
        close();
        filter = "all";
        render();
      },
      "primary",
    ),
  );
}
function evidence(panel) {
  const bar = node("div", "filters");
  for (const k of ["all", ...Object.keys(labels)])
    bar.append(
      button(
        k === "all"
          ? "All (" + current.rows.length + ")"
          : labels[k] + " (" + count(k) + ")",
        () => {
          filter = k;
          render();
        },
        filter === k ? "active" : "",
      ),
    );
  panel.append(bar);
  for (const r of current.rows) {
    if (filter !== "all" && filter !== r.status) continue;
    const card = node("div", "block evidence"),
      controls = node("div"),
      left = node("div"),
      right = node("div");
    const select = node("select", r.status);
    select.setAttribute("aria-label", "Review label for " + r.requirement);
    for (const k of Object.keys(labels)) select.add(new Option(labels[k], k));
    select.value = r.status;
    select.onchange = () => {
      if (!r.evidence && select.value !== "missing") {
        select.value = "missing";
        editEvidence(r);
        return;
      }
      r.status = select.value;
      r.edited = true;
      render();
    };
    controls.append(
      select,
      button("Edit evidence", () => editEvidence(r), "plain"),
    );
    left.append(
      node("span", "caption", "Job excerpt " + (r.jobId + 1)),
      node("div", "quote", r.requirement),
    );
    right.append(
      node(
        "span",
        "caption",
        r.edited
          ? "Your review"
          : r.resumeId != null
            ? "Résumé excerpt " + (r.resumeId + 1)
            : "Résumé evidence",
      ),
      node(
        "div",
        "quote",
        r.evidence ? "“" + r.evidence + "”" : "No matching excerpt found.",
      ),
    );
    if (r.flags?.length)
      right.append(
        node("p", "hint", "Check for missing terms — " + r.flags.join(", ")),
      );
    if (r.matched?.length)
      right.append(node("p", "hint", "Shared terms — " + r.matched.join(", ")));
    card.append(controls, left, right);
    panel.append(card);
  }
  if (panel.children.length === 1)
    panel.append(para("No requirements have this label."));
}
function feedbackBox(feedback) {
  const el = node("div", "feedback");
  for (const [field, title] of [
    ["strength", "What works"],
    ["improvement", "Make it stronger"],
    ["followUp", "Follow-up question"],
  ]) {
    el.append(node("b", "", title), para(feedback[field]));
  }
  el.append(node("span", "caption", feedback.model));
  return el;
}
function assess(i, item, r, card) {
  const draft = current.answers[i]?.trim() || "";
  if (draft.length < 30) {
    notice("Write at least 30 characters before reviewing your answer.");
    return;
  }
  if (mode === "local") {
    const quantified = /\d/.test(draft);
    const action =
      /\bI\s+(?:built|changed|designed|led|created|implemented|measured|wrote|tested|investigated|would|plan|analyzed|evaluated)/i.test(
        draft,
      );
    const task = {
      strength: action
        ? "You described a personal action."
        : "You have a first draft to rehearse.",
      improvement: !action
        ? "Explain your individual contribution using a concrete action."
        : !quantified
          ? "Add a verifiable outcome or a specific test. Use numbers only if you measured them."
          : "Check your numerical claims against the evidence and explain how you measured the result.",
      followUp:
        "What alternative did you consider, and what constraint led to your decision?",
      model: "Local writing checklist · English rules only",
    };
    current.feedback[i] = task;
    render();
    return;
  }
  const data = {
    question: redact(item.question),
    answer: redact(draft),
    evidence: redact(r.evidence),
    mode,
  };
  const session = current;
  modal(
    "Review this answer?",
    para(
      "Only the following question, answer and evidence will be sent through Vercel to " +
        (mode === "auto"
          ? "Google Gemini or Mistral"
          : mode === "mistral"
            ? "Mistral"
            : "Google Gemini") +
        ". Check for sensitive details first.",
    ),
    node("pre", "", [data.question, data.answer, data.evidence].join("\n\n")),
    button(
      "Approve feedback",
      async () => {
        close();
        const b = card.querySelector("button");
        b.disabled = true;
        b.textContent = "Reviewing…";
        try {
          const res = await fetch("/api/review?task=answer", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + key,
            },
            body: JSON.stringify(data),
            signal: AbortSignal.timeout(110000),
          });
          const result = await res.json();
          if (!res.ok) throw Error(result.error || "Feedback unavailable.");
          if (
            session !== current ||
            current.answers[i].trim() !== draft ||
            redact(r.evidence) !== data.evidence
          ) {
            notice("The answer or evidence changed. Please review it again.");
            return;
          }
          current.feedback[i] = {
            ...result.feedback,
            model: result.trace.find((stage) => stage.ok).model,
          };
          if (tab === "practice") render();
        } catch (e) {
          notice(e.message || "Feedback unavailable.");
        } finally {
          b.disabled = false;
          b.textContent = "Review answer";
        }
      },
      "primary",
    ),
  );
}

function practice(panel) {
  panel.append(
    node(
      "p",
      "hint",
      current.templates
        ? "These prompts use local templates. Write a short answer, then check it against your evidence."
        : "These questions come from the original AI review. Feedback requires approval in AI mode. Save the review to keep your notes.",
    ),
  );
  const grid = node("div", "practicegrid");
  current.practice.forEach((item, i) => {
    const card = node("div", "block"),
      r = current.rows[item.row];
    const input = node("textarea");
    input.placeholder = "Draft your answer…";
    input.value = current.answers[i] || "";
    input.maxLength = 4000;
    input.setAttribute("aria-label", "Answer " + (i + 1));
    input.oninput = () => {
      current.answers[i] = input.value;
      delete current.feedback[i];
      card.querySelector(".feedback")?.remove();
    };
    const d = node("details");
    d.append(
      node("summary", "", "Show supporting evidence"),
      para(
        r.evidence ||
          "No supporting excerpt yet. Avoid claiming experience you do not have.",
      ),
    );
    card.append(
      node("span", "caption", "Question " + (i + 1) + " · " + labels[r.status]),
      node("h3", "", item.question),
      para(item.exercise),
      d,
      input,
    );
    card.append(
      button(mode === "local" ? "Check draft locally" : "Review answer", () =>
        assess(i, item, r, card),
      ),
    );
    if (current.feedback[i]) card.append(feedbackBox(current.feedback[i]));
    grid.append(card);
  });
  panel.append(grid);
}
function actionItems() {
  return current.rows
    .map((r, i) => ({
      i,
      text:
        {
          direct: "Prepare a concrete example for ",
          partial: "Clarify the evidence for ",
          missing: "Plan a small learning project for ",
        }[r.status] +
        "“" +
        r.requirement +
        "”",
      status: r.status,
    }))
    .sort(
      (a, b) =>
        ["missing", "partial", "direct"].indexOf(a.status) -
        ["missing", "partial", "direct"].indexOf(b.status),
    );
}
function notes(panel) {
  const done = actionItems().filter((x) => current.checks[x.i]).length;
  panel.append(
    node(
      "h3",
      "",
      done + " of " + current.rows.length + " preparation tasks complete",
    ),
  );
  for (const item of actionItems()) {
    const label = node("label", "block check"),
      box = node("input");
    box.type = "checkbox";
    box.checked = !!current.checks[item.i];
    box.onchange = () => {
      current.checks[item.i] = box.checked;
      panel.querySelector("h3").textContent =
        actionItems().filter((x) => current.checks[x.i]).length +
        " of " +
        current.rows.length +
        " preparation tasks complete";
    };
    label.append(box, node("span", "", item.text));
    panel.append(label);
  }
  const card = node("div", "block"),
    input = node("textarea");
  input.value = current.notes;
  input.placeholder =
    "Add a deadline, a question for the interviewer or a project idea…";
  input.maxLength = 6000;
  input.setAttribute("aria-label", "Personal notes");
  input.oninput = () => (current.notes = input.value);
  card.append(
    node("h3", "", "Personal notes"),
    input,
    para("Use Save to keep your work in this browser."),
  );
  panel.append(card);
}
function trace(panel) {
  const div = node("div", "block");
  div.append(node("h3", "", "How this review was produced"));
  if (current.kind === "local")
    div.append(
      para(
        "No model calls. A local matcher compares distinct normalized terms in each role excerpt with each résumé excerpt. At least two matching terms and 65% coverage earn a direct label. Any smaller overlap earns partial. It cannot verify expertise or experience length.",
      ),
    );
  else {
    div.append(
      para(
        (current.kind === "sample"
          ? "Recorded example with fictional inputs. "
          : "") +
          "Original run time " +
          current.duration +
          " seconds. Citations are drawn from the supplied text. The agents can still misinterpret it.",
      ),
    );
    for (const stage of current.trace) {
      const row = node("div", "row trace");
      row.append(
        node("b", "", stage.stage),
        node("span", "", stage.model || stage.provider),
        node(
          "span",
          "pill " + (stage.ok ? "direct" : "partial"),
          stage.ok ? "Completed" : "Unavailable",
        ),
      );
      div.append(row);
    }
    if (current.templates)
      div.append(
        para(
          "The coach did not return a valid plan. Interview prompts use local templates.",
        ),
      );
  }
  div.append(
    para(
      "You edited " +
        current.rows.filter((r) => r.edited).length +
        " finding(s). This review is for your preparation only. It does not assess your eligibility.",
    ),
  );
  panel.append(div);
}
$("save").onclick = () => {
  const title = node("input");
  title.placeholder = "Role or company";
  title.maxLength = 100;
  title.value = current.title || current.job.split("\n")[0].slice(0, 70);
  title.setAttribute("aria-label", "Review title");
  modal(
    "Save on this device",
    para(
      "The documents, excerpts, and notes will be stored in this browser without encryption. Save only on a trusted device.",
    ),
    title,
    button(
      "Save review",
      () => {
        const items = saved().filter((x) => x.id !== current.id);
        if (items.length >= 20) {
          close();
          notice("Remove an older review first. This browser holds up to 20.");
          return;
        }
        current.title = title.value.trim() || "Untitled review";
        current.savedAt = Date.now();
        close();
        if (persist([current, ...items])) notice("Saved on this device.");
      },
      "primary",
    ),
  );
};
function historyPage() {
  show("saved");
  const list = $("list");
  list.replaceChildren();
  for (const item of saved()) {
    const card = node("div", "row block"),
      title = node("div"),
      buttons = node("div");
    title.append(
      node("h3", "", item.title),
      para(
        new Date(item.savedAt).toLocaleDateString() +
          " · " +
          item.rows.length +
          " requirements",
      ),
    );
    buttons.append(
      button("Open", () => openReview(item)),
      button(
        "Delete",
        () =>
          modal(
            "Delete this review?",
            para(item.title),
            button(
              "Delete from this browser",
              () => {
                if (
                  persist(saved().filter((s) => s.id !== item.id)) &&
                  current?.id === item.id
                ) {
                  current = null;
                  fill();
                }
                close();
                historyPage();
              },
              "primary",
            ),
          ),
        "danger",
      ),
    );
    card.append(title, buttons);
    list.append(card);
  }
  if (!list.children.length)
    list.append(
      node(
        "div",
        "block",
        "No saved reviews yet. Open a review and choose Save to keep it here.",
      ),
    );
}
$("history").onclick = historyPage;
function exportText() {
  const lines = [
    current.title || "RoleProof — evidence review",
    "Review type: " + current.kind,
    "",
    "EVIDENCE",
  ];
  for (const r of current.rows)
    lines.push(
      "",
      labels[r.status] + " · " + r.requirement,
      r.evidence || "No supporting excerpt found.",
    );
  lines.push("", "INTERVIEW PRACTICE");
  current.practice.forEach((item, i) =>
    lines.push(
      "",
      i + 1 + ". " + item.question,
      item.exercise,
      current.answers[i] || "",
      ...(current.feedback[i] ? Object.values(current.feedback[i]) : []),
    ),
  );
  lines.push(
    "",
    "ACTION PLAN",
    ...actionItems().map(
      (x) => (current.checks[x.i] ? "[x] " : "[ ] ") + x.text,
    ),
    "",
    current.notes,
  );
  const a = node("a");
  a.href = URL.createObjectURL(
    new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "RoleProof-review.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("export").onclick = exportText;
show("workspace");
counts();
