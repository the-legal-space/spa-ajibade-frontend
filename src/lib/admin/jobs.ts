// Careers: the openings (/admin/content/jobs), the text shown when there are none, and job applications.

import {
  adminJson,
  publishDoc,
  saveDoc,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import { liveJobs, livePage } from "@/lib/admin/demo-live";
import { DEMO, daysAgo, demoDelay, demoId } from "@/lib/admin/demo";
import { listAreas } from "@/lib/admin/directory";
import { listPickOptions, type PickOption } from "@/lib/admin/pick-options";

export const JOB_TYPES: [string, string][] = [
  ["full_time", "Full time"],
  ["part_time", "Part time"],
  ["one_year", "One year"],
  ["contract", "Contract"],
  ["internship", "Internship"],
  ["nysc", "NYSC"],
];
export const WORK_MODES: [string, string][] = [
  ["onsite", "In the office"],
  ["hybrid", "Hybrid"],
  ["remote", "Remote"],
];

/** What the form edits, named as the API names it. Dates are the closing day, in Lagos. */
export type JobFields = {
  title: string;
  office: string | null;
  practiceArea: string | null;
  employmentType: string;
  workMode: string;
  description: string;
  requirements: string | null;
  experience: string | null;
  closingDate: string | null;
  autoClose: boolean;
  applyBy: "email" | "form";
  applyEmail: string | null;
  applySubject: string | null;
  applyUrl: string | null;
};
export type JobStatus = "open" | "closed" | "draft";
export type Job = Editable &
  JobFields & {
    status: "draft" | "published";
    isOpen: boolean;
    /** Closed by hand or by its date. The API works this out. */
    closed: boolean;
    [key: string]: unknown;
  };

export function statusOf(job: Job): JobStatus {
  if (job.status !== "published") return "draft";
  return job.closed ? "closed" : "open";
}

export const newJob = (): JobFields => ({
  title: "",
  office: null,
  practiceArea: null,
  employmentType: "full_time",
  workMode: "onsite",
  description: "",
  requirements: null,
  experience: null,
  closingDate: daysAgo(-30).slice(0, 10),
  autoClose: true,
  applyBy: "email",
  applyEmail: null,
  applySubject: null,
  applyUrl: null,
});

const JOBS = "/admin/content/jobs";
const json = (body: unknown) => JSON.stringify(body);

/** The last minute of a day in Lagos, which is when a role closes. */
const endOfDay = (day: string) =>
  new Date(`${day.slice(0, 10)}T23:59:00+01:00`).toISOString();

export type Openings = {
  jobs: Job[];
  offices: PickOption[];
  areas: PickOption[];
  noOpenings: NoOpenings;
};

export async function listOpenings(): Promise<Openings> {
  const [offices, areas] = await Promise.all([
    listPickOptions("offices"),
    listAreas(),
  ]);
  const areaOptions = areas.map((a) => ({ id: a.id, name: a.title }));
  if (DEMO) {
    await loadLiveCareers();
    await demoDelay();
    return {
      jobs: structuredClone(demoJobs),
      offices,
      areas: areaOptions,
      noOpenings: demoNoOpenings,
    };
  }
  const [jobs, noOpenings] = await Promise.all([
    adminJson<Page<Job>>(JOBS, { query: { page: 1, pageSize: 50 } }),
    getNoOpenings(),
  ]);
  return { jobs: jobs.data, offices, areas: areaOptions, noOpenings };
}

/** Checks the form before it's sent. Returns what to fix, or null. */
export function jobProblem(fields: JobFields) {
  if (!fields.title.trim()) return "Give the role a title.";
  if (!fields.description.trim()) return "Say what the role is about.";
  if (fields.autoClose && !fields.closingDate) {
    return "Pick a closing date, or turn off closing by itself.";
  }
  if (
    fields.applyBy === "form" &&
    !/^https?:\/\//.test(fields.applyUrl ?? "")
  ) {
    return "Paste the link to the application form.";
  }
  return null;
}

/** Saves a role and leaves it a draft, opens it (publishes) or closes it. */
export async function saveJob(
  job: Job | null,
  fields: JobFields,
  status: JobStatus,
) {
  const body = {
    ...fields,
    closingDate: fields.closingDate ? endOfDay(fields.closingDate) : null,
    applyEmail: fields.applyBy === "email" ? fields.applyEmail || null : null,
    applySubject:
      fields.applyBy === "email" ? fields.applySubject || null : null,
    applyUrl: fields.applyBy === "form" ? fields.applyUrl : null,
    isOpen: status !== "closed",
  };
  if (DEMO) return demoSaveJob(job, body, status);

  let saved: Job;
  if (job) {
    const changed = { ...job, ...body };
    saved = await saveDoc<Job>(
      `${JOBS}/${job.id}`,
      changed,
      ["status", "order"],
      "PATCH",
    );
  } else {
    const created = await adminJson<{ data: Job }>(JOBS, {
      method: "POST",
      body: json(body),
    });
    saved = created.data;
  }
  // Closing a live role has to be published too, or the site keeps showing it.
  if (status !== "draft") await publishDoc(`${JOBS}/${saved.id}`);
}

export async function deleteJob(id: string) {
  if (DEMO) {
    demoJobs = demoJobs.filter((job) => job.id !== id);
    return;
  }
  await adminJson(`${JOBS}/${id}`, { method: "DELETE" });
}

// --- When nothing is open ----------------------------------------------------------------------------------

/** Shown on Careers instead of the list when no role is open. It lives in the Careers page's jobs section. */
export type NoOpenings = {
  title: string;
  body: string;
  ctaLabel: string;
  email: string | null;
};
type CareersPage = Editable & {
  jobsSection: { emptyState: NoOpenings | null } & Record<string, unknown>;
  [key: string]: unknown;
};

const CAREERS = "/admin/pages/careers";
const BLANK: NoOpenings = {
  title: "No openings right now",
  body: "",
  ctaLabel: "Send your CV",
  email: null,
};

async function getNoOpenings() {
  const { data } = await adminJson<{ data: CareersPage }>(CAREERS);
  return data.jobsSection?.emptyState ?? BLANK;
}

/** Saves and publishes the message. */
export async function saveNoOpenings(message: NoOpenings) {
  if (DEMO) {
    demoNoOpenings = message;
    return;
  }
  const { data: page } = await adminJson<{ data: CareersPage }>(CAREERS, {
    fresh: true,
  });
  const next = {
    ...page,
    jobsSection: { ...page.jobsSection, emptyState: message },
  };
  await saveDoc(CAREERS, next, ["key"]);
  await publishDoc(CAREERS, { note: "No-openings message" });
}

// --- Applications ------------------------------------------------------------------------------------------

export const APPLICATION_STATUSES: [ApplicationStatus, string][] = [
  ["new", "New"],
  ["shortlisted", "Shortlisted"],
  ["rejected", "Not this time"],
  ["hired", "Hired"],
];
export type ApplicationStatus = "new" | "shortlisted" | "rejected" | "hired";
export type Application = {
  id: string;
  reference: string;
  job: { title: string } | null;
  fullName: string;
  email: string;
  phone: string | null;
  coverNote: string | null;
  /** The CV can be opened once it has passed the virus scan. */
  cv: { originalName: string; scanStatus: string };
  status: ApplicationStatus;
  createdAt: string;
};

const APPLICATIONS = "/admin/applications";

export async function listApplications(
  status: ApplicationStatus | "all",
  page: number,
) {
  if (DEMO) {
    await demoDelay();
    const list = demoApplications.filter(
      (a) => status === "all" || a.status === status,
    );
    return { applications: list, total: list.length, pages: 1 };
  }
  const { data, meta } = await adminJson<Page<Application>>(APPLICATIONS, {
    query: {
      status: status === "all" ? undefined : status,
      page,
      pageSize: 25,
    },
  });
  return { applications: data, total: meta.total, pages: meta.totalPages };
}

export async function moveApplication(id: string, status: ApplicationStatus) {
  if (DEMO) {
    demoApplications = demoApplications.map((a) =>
      a.id === id ? { ...a, status } : a,
    );
    return;
  }
  await adminJson(`${APPLICATIONS}/${id}`, {
    method: "PATCH",
    body: json({ status }),
  });
}

/** A link to the CV that works for five minutes. Each one asked for is logged with the person's name. */
export async function getCvLink(id: string) {
  if (DEMO) throw new Error("There's no CV on this sample application.");
  const { data } = await adminJson<{ data: { url: string } }>(
    `${APPLICATIONS}/${id}/cv`,
    { fresh: true },
  );
  return data.url;
}

/** Demo mode: the roles the live site lists (none open today) and its "no openings" message. Read once. */
let liveCareersLoaded: Promise<void> | null = null;
function loadLiveCareers() {
  liveCareersLoaded ??= Promise.all([
    liveJobs(),
    livePage<{ jobsSection?: { emptyState?: NoOpenings | null } }>("careers"),
  ]).then(([jobs, page]) => {
    if (jobs) demoJobs = jobs.map((job) => sampleJob({ id: job.id, title: job.title, office: job.office ?? "Lagos" }));
    const empty = page?.jobsSection?.emptyState;
    if (empty) demoNoOpenings = { ...BLANK, ...empty };
  });
  return liveCareersLoaded;
}

// --- Demo records ------------------------------------------------------------------------------------------

const sampleJob = (values: Partial<Job>): Job => ({
  ...newJob(),
  id: demoId(),
  revision: 1,
  status: "published",
  isOpen: true,
  closed: false,
  office: "Lagos",
  description: "<p>Advise clients and support the team.</p>",
  requirements: "<p>LL.B, B.L, 2 to 4 years' post-call.</p>",
  ...values,
});
let demoJobs: Job[] = [
  sampleJob({ title: "Associate, Tax", practiceArea: "6abbcc2311fbbe763d07aea3" }),
  sampleJob({
    title: "Trainee (NYSC)",
    office: "Abuja",
    employmentType: "nysc",
  }),
  sampleJob({
    title: "Paralegal",
    office: "Ibadan",
    closed: true,
    closingDate: daysAgo(40),
  }),
];
let demoNoOpenings: NoOpenings = {
  ...BLANK,
  body: "<p>Send your CV and we'll keep it on file.</p>",
  email: "careers@spaajibade.com",
};
let demoApplications: Application[] = [
  {
    id: "app-1",
    reference: "APP-1001",
    job: { title: "Associate, Tax" },
    fullName: "Adaeze Okafor",
    email: "adaeze@example.com",
    phone: "0800 000 0000",
    coverNote: "I have three years' experience in tax disputes.",
    cv: { originalName: "adaeze-okafor-cv.pdf", scanStatus: "clean" },
    status: "new",
    createdAt: daysAgo(1),
  },
  {
    id: "app-2",
    reference: "APP-1000",
    job: { title: "Trainee (NYSC)" },
    fullName: "Tunde Bakare",
    email: "tunde@example.com",
    phone: null,
    coverNote: null,
    cv: { originalName: "tunde-bakare.pdf", scanStatus: "pending" },
    status: "shortlisted",
    createdAt: daysAgo(4),
  },
];

async function demoSaveJob(
  job: Job | null,
  fields: Partial<Job>,
  status: JobStatus,
) {
  await demoDelay();
  const next = sampleJob({
    ...job,
    ...fields,
    status: status === "draft" ? "draft" : "published",
    closed: status === "closed",
  });
  demoJobs = job
    ? demoJobs.map((x) => (x.id === job.id ? next : x))
    : [next, ...demoJobs];
}
