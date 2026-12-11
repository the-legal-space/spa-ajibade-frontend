import { DEMO, daysAgo, demoId } from "@/lib/admin/demo";
import { LAWYERS, demo } from "@/lib/admin/data";
import {
  createLivePost,
  deleteLivePost,
  getLivePost,
  listLiveOpenings,
  listLivePosts,
  listLiveReviewers,
  saveLiveNoOpenings,
  saveLiveOpening,
  saveLivePost,
} from "@/lib/admin/posts-live";

/** Insights & News posts (with review and comments) and Careers openings. Sample data in demo mode. */

export const POST_TYPES = ["Article", "Announcement", "Regulatory update", "Event", "Photo gallery", "Newsletter issue", "External publication", "Video", "Essay entry"] as const;
export type PostType = (typeof POST_TYPES)[number];
export const POST_TYPE_HINT: Record<PostType, string> = {
  Article: "A long read by one of our lawyers",
  Announcement: "Firm news: hires, promotions, rankings",
  "Regulatory update": "A short note on a new law or rule",
  Event: "A date, a place and optional registration",
  "Photo gallery": "Photos from an event, with captions",
  "Newsletter issue": "Emailed to subscribers, and kept here",
  "External publication": "Links to a piece we wrote elsewhere",
  Video: "A YouTube or Vimeo video with notes",
  "Essay entry": "An entry to the annual essay competition",
};
export type PostStatus = "live" | "draft" | "review" | "scheduled";
export type PostComment = { id: string; by: string; at: string; quote: string; text: string; resolved: boolean };
export type Post = {
  id: string;
  title: string;
  type: PostType;
  category: "Insights" | "News" | "Newsletters" | "Events";
  areas: string[];
  author: string;
  reviewer: string;
  status: PostStatus;
  date: string;
  scheduledFor?: string;
  summary: string;
  cover: string;
  body: string;
  onHome: boolean;
  note?: string;
  comments: PostComment[];
  event?: { when: string; where: string; registration: boolean; capacity: number; registered: { name: string; email: string; checkedIn: boolean }[] };
};

const body = "[Opening paragraph: what has changed, who it affects and from when.]\n\n## [Subheading: what the new rules say]\n\n[Second paragraph: the key provisions, with section numbers.]\n\n## What to do now\n\n[Practical steps for clients.]";
const p = (title: string, type: PostType, area: string, days: number, extra: Partial<Post> = {}): Post => ({
  id: demoId(),
  title,
  type,
  category: type === "Event" ? "Events" : type === "Newsletter issue" ? "Newsletters" : type === "Announcement" ? "News" : "Insights",
  areas: area ? [area] : [],
  author: "Dr. John Onyido",
  reviewer: "Dr. Kolawole Mayomi",
  status: "live",
  date: daysAgo(days),
  summary: `A short summary of “${title}”, shown on cards and in search results.`,
  cover: `cover-${days}.jpg · 1600 × 900`,
  body,
  onHome: days < 30,
  comments: [],
  ...extra,
});

const names = ["Adaeze Okafor", "Tunde Bakare", "Ngozi Eze", "Ibrahim Musa", "Funmi Adeyemi", "Chinedu Obi"];
let POSTS: Post[] = [
  p("Double Allocation of Land: Conflicting Titles and the Doctrine of Priority", "Article", "Real Estate and Succession", 28),
  p("Exemption from NDPC Registration Does Not Mean Exemption from Data Protection Compliance", "Regulatory update", "Data Protection and Privacy", 35),
  p("18th Annual Business Luncheon", "Event", "", 36, {
    event: { when: daysAgo(-14, 12), where: "Eko Hotel, Victoria Island, Lagos", registration: true, capacity: 120, registered: names.map((n, i) => ({ name: n, email: `${n.split(" ")[0]!.toLowerCase()}@example.com`, checkedIn: i < 2 })) },
  }),
  p("A Review of the Business Rules for Mobile Virtual Network Operations", "Article", "Telecommunications Regulatory", 43),
  p("Confidentiality Role of Paralegals in the Nigerian Legal Sector", "Article", "Dispute Resolution and Arbitration", 50),
  p("Content Distribution in the Digital Age: Balancing Accessibility and Rights", "Article", "Intellectual Property", 57),
  p("S.P.A. Ajibade & Co. ranked in Chambers Global 2026", "Announcement", "", 60),
  p("Newsletter: Q3 2026 Legal Review", "Newsletter issue", "", 70),
  p("[New tax article title]", "Article", "Tax", 0, { status: "review", author: "[Associate name]", note: "Ready for a first look. I would like this out next week if possible.", comments: [
    { id: demoId(), by: "Dr. John Onyido", at: daysAgo(0, 10, 12), quote: "Second paragraph: the key provisions", text: "Add the date the new rules take effect.", resolved: false },
    { id: demoId(), by: "Dr. John Onyido", at: daysAgo(0, 10, 15), quote: "What to do now", text: "Move this up: it's what clients read first.", resolved: false },
  ] }),
  p("[Draft: Finance Act 2026 explained]", "Regulatory update", "Tax", 1, { status: "draft", author: "Faruq Anifowose" }),
  p("[Scheduled: Arbitration week recap]", "Announcement", "Dispute Resolution and Arbitration", 0, { status: "scheduled", scheduledFor: daysAgo(-3, 9) }),
];

export const listPosts = () => (DEMO ? demo("Insights & News", () => POSTS) : listLivePosts());
export const getPost = (id: string) => (DEMO ? demo("This post", () => POSTS.find((x) => x.id === id) ?? null) : getLivePost(id));
/** Who a post can be sent to for review. */
export const listReviewers = () => (DEMO ? demo("Reviewers", () => LAWYERS.map((l) => l.name)) : listLiveReviewers());
export function createPost(type: PostType) {
  if (!DEMO) return createLivePost(type);
  return demo("New posts", () => {
    const post = p(type === "Event" ? "[New event]" : `[New ${type.toLowerCase()} title]`, type, "", 0, { status: "draft", author: "you", comments: [], onHome: false });
    if (type === "Event") post.event = { when: daysAgo(-30, 18), where: "", registration: false, capacity: 100, registered: [] };
    POSTS = [post, ...POSTS];
    return post;
  });
}
export function savePost(id: string, patch: Partial<Post>) {
  if (!DEMO) return saveLivePost(id, patch);
  return demo("Saving posts", () => {
    const post = POSTS.find((x) => x.id === id);
    if (!post) throw new Error("That post no longer exists.");
    Object.assign(post, patch);
    return post;
  });
}
export function deletePost(id: string) {
  if (!DEMO) return deleteLivePost(id);
  return demo("Deleting posts", () => {
    POSTS = POSTS.filter((x) => x.id !== id);
  });
}
/** A suggested summary for the card and search results, built from the title and opening paragraph. */
export async function suggestSummary(post: Pick<Post, "title" | "body">) {
  const text = post.body.replace(/<[^>]+>/g, " ");
  const first = text.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? "";
  return `${post.title.replace(/[[\]]/g, "")}: ${first.replace(/[[\]]/g, "").trim().slice(0, 120)}`.trim();
}

/* Careers */

export type Opening = {
  id: string;
  title: string;
  office: "Lagos" | "Abuja" | "Ibadan";
  area: string;
  type: "Full time" | "Part time" | "One year" | "Internship" | "NYSC";
  closes: string;
  autoClose: boolean;
  status: "open" | "closed" | "draft";
  about: string;
  need: string;
  apply: string;
};
let OPENINGS: Opening[] = [
  { id: demoId(), title: "Associate, Tax", office: "Lagos", area: "Tax", type: "Full time", closes: daysAgo(-5), autoClose: true, status: "open", about: "Advise clients on tax planning and disputes.", need: "LL.B, B.L, 2–4 years' post-call.", apply: "Send your CV to careers@spaajibade.com" },
  { id: demoId(), title: "Trainee (NYSC)", office: "Abuja", area: "General practice", type: "One year", closes: daysAgo(-20), autoClose: true, status: "open", about: "A year rotating through our practice groups.", need: "Called to the Nigerian Bar, posted to Abuja.", apply: "Send your CV to careers@spaajibade.com" },
  { id: demoId(), title: "Associate, Dispute Resolution", office: "Lagos", area: "Dispute Resolution and Arbitration", type: "Full time", closes: daysAgo(-30), autoClose: true, status: "open", about: "Litigation and arbitration.", need: "3–5 years' post-call.", apply: "Send your CV to careers@spaajibade.com" },
  { id: demoId(), title: "Paralegal", office: "Ibadan", area: "Real Estate and Succession", type: "Full time", closes: daysAgo(40), autoClose: true, status: "closed", about: "Support the property team.", need: "OND/HND in Law or related.", apply: "Send your CV to careers@spaajibade.com" },
];
let NO_OPENINGS = "No openings right now. Send your CV to careers@spaajibade.com and we'll keep it on file.";

export const listOpenings = () => (DEMO ? demo("Careers", () => ({ openings: OPENINGS, noOpenings: NO_OPENINGS })) : listLiveOpenings());
export function saveOpening(o: Opening) {
  if (!DEMO) return saveLiveOpening(o);
  return demo("Saving roles", () => {
    OPENINGS = OPENINGS.some((x) => x.id === o.id) ? OPENINGS.map((x) => (x.id === o.id ? o : x)) : [o, ...OPENINGS];
    return o;
  });
}
export const newOpening = (): Opening => ({ id: demoId(), title: "", office: "Lagos", area: "", type: "Full time", closes: daysAgo(-30), autoClose: true, status: "draft", about: "", need: "", apply: "Send your CV to careers@spaajibade.com" });
export function saveNoOpenings(text: string) {
  if (!DEMO) return saveLiveNoOpenings(text);
  return demo("Saving", () => {
    NO_OPENINGS = text;
  });
}
