import { DEMO, daysAgo, demoId, weekAt } from "@/lib/admin/demo";
import { livePage, livePosts, liveRecognitions, publicData } from "@/lib/admin/demo-live";
import {
  getLiveBooking,
  getLiveMessage,
  listLiveBookings,
  listLiveFreeLawyers,
  listLiveFreeSlots,
  listLiveMessages,
  liveInboxCounts,
  updateLiveBooking,
  updateLiveMessage,
} from "@/lib/admin/inbox-live";
import {
  addLiveMedia,
  addLiveMediaFolder,
  fixLiveBrokenLink,
  listLiveBrokenLinks,
  listLiveMedia,
  listLiveMediaFolders,
  replaceLiveMedia,
  trashLiveMedia,
  updateLiveMedia,
} from "@/lib/admin/media-live";

/**
 * Data for the admin screens that the API doesn't serve yet (bookings, messages, media, users), shaped after
 * the admin design. In demo mode it comes from the sample data below; otherwise each call fails with
 * NotConnectedError until the screen is wired to the admin API document. Swap the bodies of these functions
 * for API calls then; the screens don't change.
 */

export class NotConnectedError extends Error {
  constructor(what: string) {
    super(`${what} isn't connected to the admin API yet.`);
    this.name = "NotConnectedError";
  }
}

export async function demo<T>(what: string, fn: () => T): Promise<T> {
  if (!DEMO) throw new NotConnectedError(what);
  return structuredClone(fn());
}

export const OFFICES = ["Lagos", "Abuja", "Ibadan"] as const;
export type Office = (typeof OFFICES)[number];

export type Lawyer = { id: string; name: string; initials: string; office: Office };
// Signed in, this list is replaced with the bookable lawyers from the API when bookings load.
export const LAWYERS: Lawyer[] = [
  { id: "l-onyido", name: "Dr. John Onyido", initials: "JO", office: "Lagos" },
  { id: "l-ajibade", name: "Dr. Babatunde Ajibade, SAN", initials: "BA", office: "Lagos" },
  { id: "l-mayomi", name: "Kolawole Mayomi", initials: "KM", office: "Abuja" },
  { id: "l-olalere", name: "Peter Olalere", initials: "PO", office: "Ibadan" },
];
export const lawyerById = (id: string) => LAWYERS.find((l) => l.id === id);

// --- Bookings (Discuss a Mandate) -------------------------------------------------------------------------

export const BOOKING_STATUSES = ["new", "on_hold", "confirmed", "met", "engaged", "declined", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  new: "New",
  on_hold: "On hold",
  confirmed: "Confirmed",
  met: "Met",
  engaged: "Engaged",
  declined: "Declined",
  cancelled: "Cancelled",
};

export type Booking = {
  id: string;
  clientName: string;
  company: string | null;
  email: string;
  phone: string;
  brief: string;
  lawyerId: string;
  office: Office;
  start: string;
  minutes: number;
  where: string;
  status: BookingStatus;
  conflict: { state: "not_run" | "clear" | "flagged"; at: string | null; note?: string };
  source: string;
  notes: { text: string; by: string; at: string }[];
  history: { at: string; text: string }[];
};

/** The booked lawyer's free times over the next four weeks, for rescheduling. */
export function listFreeSlots(b: Booking): Promise<string[]> {
  if (!DEMO) return listLiveFreeSlots(b.id);
  return demo("Free times", () => {
    const slots: string[] = [];
    for (let day = 1; day < 15; day++) {
      const at = new Date();
      at.setDate(at.getDate() + day);
      if (at.getDay() === 0 || at.getDay() === 6) continue;
      for (const hour of [10, 12, 15]) {
        at.setHours(hour, 0, 0, 0);
        if (at.toISOString() !== b.start) slots.push(at.toISOString());
      }
    }
    return slots;
  });
}

/** Other lawyers free at a booking's time, for reassigning. */
export function listFreeLawyers(b: Booking): Promise<Lawyer[]> {
  if (!DEMO) return listLiveFreeLawyers(b.id);
  return demo("Free lawyers", () => LAWYERS.filter((l) => l.id !== b.lawyerId));
}

/** Time the lawyer is busy (court, out of office), shown hatched in the calendar. */
export type Block = { id: string; lawyerId: string; label: string; start: string; minutes: number };

function booking(b: Omit<Booking, "notes" | "history" | "minutes" | "where" | "source"> & Partial<Booking>): Booking {
  return {
    minutes: 30,
    where: "Microsoft Teams",
    source: "/practice-areas/",
    notes: [],
    history: [{ at: b.conflict.at ?? daysAgo(2, 8, 14), text: "Booked through Discuss a Mandate" }],
    ...b,
  };
}

const bookings: Booking[] = [
  booking({ id: "b1", clientName: "Chiamaka Obi", company: "Obi Foods Ltd", email: "chiamaka.obi@example.com", phone: "+234 803 000 0101", brief: "VAT on services we export to Ghana. We were assessed last month and want advice before we reply.", lawyerId: "l-onyido", office: "Lagos", start: weekAt(1, 10), status: "new", conflict: { state: "clear", at: daysAgo(0, 8, 15) }, source: "/practice-areas/tax/", notes: [{ text: "Client previously wrote to us about VAT in 2025.", by: "BDM", at: daysAgo(0, 8, 30) }] }),
  booking({ id: "b2", clientName: "Ibrahim Danladi", company: null, email: "i.danladi@example.com", phone: "+234 803 000 0102", brief: "Shareholder dispute in a family company. Two directors have stopped attending board meetings.", lawyerId: "l-mayomi", office: "Abuja", start: weekAt(0, 14), status: "confirmed", conflict: { state: "clear", at: daysAgo(3) } }),
  booking({ id: "b3", clientName: "Folake Adeyemi", company: "Adeyemi Holdings", email: "folake@example.com", phone: "+234 803 000 0103", brief: "Acquiring a minority stake in a fintech. Need due diligence and the SPA reviewed.", lawyerId: "l-ajibade", office: "Lagos", start: weekAt(2, 11), status: "new", conflict: { state: "not_run", at: null } }),
  booking({ id: "b4", clientName: "Kunle Ajayi", company: "Ajayi Pay", email: "kunle@example.com", phone: "+234 803 000 0104", brief: "CBN licence application for a payment service provider.", lawyerId: "l-onyido", office: "Lagos", start: weekAt(3, 15), status: "confirmed", conflict: { state: "clear", at: daysAgo(4) } }),
  booking({ id: "b5", clientName: "Halima Yusuf", company: "Yusuf Logistics", email: "halima@example.com", phone: "+234 803 000 0105", brief: "Employment contracts for 40 drivers moving to a new entity.", lawyerId: "l-mayomi", office: "Abuja", start: weekAt(4, 9, 30), status: "new", conflict: { state: "not_run", at: null } }),
  booking({ id: "b6", clientName: "Ngozi Eze", company: null, email: "ngozi.eze@example.com", phone: "+234 803 000 0106", brief: "Probate for my late father's estate.", lawyerId: "l-olalere", office: "Ibadan", start: weekAt(-3, 12), status: "met", conflict: { state: "clear", at: daysAgo(8) } }),
  booking({ id: "b7", clientName: "Seun Oladipo", company: "Oladipo Tech", email: "seun@example.com", phone: "+234 803 000 0107", brief: "Data protection compliance audit before our Series A.", lawyerId: "l-onyido", office: "Lagos", start: weekAt(-4, 10), status: "engaged", conflict: { state: "clear", at: daysAgo(9) } }),
  booking({ id: "b8", clientName: "Bola Martins", company: "Martins Estates", email: "bola@example.com", phone: "+234 803 000 0108", brief: "Dispute with a contractor over a stalled building project.", lawyerId: "l-ajibade", office: "Lagos", start: weekAt(-2, 16), status: "declined", conflict: { state: "flagged", at: daysAgo(6), note: "The firm acts for the contractor." } }),
];

const blocks: Block[] = [
  { id: "k1", lawyerId: "l-onyido", label: "Court · Onyido", start: weekAt(0, 9), minutes: 60 },
  { id: "k2", lawyerId: "l-ajibade", label: "Court · Ajibade", start: weekAt(1, 15), minutes: 60 },
  { id: "k3", lawyerId: "l-mayomi", label: "Out · Mayomi", start: weekAt(2, 14), minutes: 90 },
  { id: "k4", lawyerId: "l-onyido", label: "Partners meeting", start: weekAt(3, 10), minutes: 60 },
];

export function listBookings() {
  if (!DEMO) return listLiveBookings();
  return demo("Bookings", () => ({ bookings, blocks }));
}

export function getBooking(id: string) {
  if (!DEMO) return getLiveBooking(id);
  return demo("Bookings", () => bookings.find((b) => b.id === id) ?? null);
}

export type BookingChange =
  /** `reason` and `note` stay inside the firm; only `message` is emailed to the client. */
  | { type: "status"; status: BookingStatus; reason?: string; note?: string; message?: string }
  | { type: "reschedule"; start: string; message?: string }
  | { type: "reassign"; lawyerId: string; tellClient: boolean }
  | { type: "conflict" }
  | { type: "note"; text: string };

const STATUS_HISTORY: Partial<Record<BookingStatus, string>> = {
  new: "Reopened",
  on_hold: "Put on hold",
  confirmed: "Confirmed, and the client was emailed",
  met: "Marked as met",
  engaged: "Moved to Engaged",
  declined: "Declined, with a message to the client",
  cancelled: "Cancelled, and the client was told",
};

export function updateBooking(id: string, change: BookingChange) {
  if (!DEMO) return updateLiveBooking(id, change);
  return demo("Bookings", () => {
    const b = bookings.find((x) => x.id === id);
    if (!b) throw new Error("That booking no longer exists.");
    const now = new Date().toISOString();
    if (change.type === "status") {
      b.status = change.status;
      const why = change.reason ?? change.note;
      b.history.push({ at: now, text: `${STATUS_HISTORY[change.status] ?? BOOKING_STATUS_LABEL[change.status]}${why ? `: ${why}` : ""}` });
    } else if (change.type === "reschedule") {
      b.start = change.start;
      b.history.push({ at: now, text: `Moved to ${new Date(change.start).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, and the client was told` });
    } else if (change.type === "reassign") {
      b.lawyerId = change.lawyerId;
      b.history.push({ at: now, text: `Reassigned to ${lawyerById(change.lawyerId)?.name}` });
    } else if (change.type === "conflict") {
      b.conflict = { state: "clear", at: now };
      b.history.push({ at: now, text: "Conflict check run: clear" });
    } else {
      b.notes.push({ text: change.text, by: "You", at: now });
    }
    return b;
  });
}

// --- Messages ("Message the firm") ------------------------------------------------------------------------

export const MESSAGE_STATUSES = ["new", "replied", "forwarded", "handled"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
export const MESSAGE_STATUS_LABEL: Record<MessageStatus, string> = {
  new: "New",
  replied: "Replied",
  forwarded: "Forwarded",
  handled: "Handled",
};

export type FirmMessage = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  body: string;
  office: Office;
  receivedAt: string;
  status: MessageStatus;
  source: string;
  reference?: string;
  replies: { at: string; text: string; by: string }[];
  forwards: { at: string; office: string; note: string; toldSender: boolean; by: string }[];
};

const messages: FirmMessage[] = [
  { id: "m1", name: "Adebola Martins", email: "adebola@example.com", phone: "+234 803 000 0201", subject: "Registering a company with a foreign shareholder", body: "What documents do we need, and how long does it take?", office: "Lagos", receivedAt: daysAgo(0, 9, 12), status: "new", source: "/practice-areas/ · FAQ block", replies: [], forwards: [] },
  { id: "m2", name: "Musa Ibrahim", email: "musa.ibrahim@example.com", phone: null, subject: "Land in Abuja", body: "I am buying land in Lugbe and want the title checked before I pay.", office: "Lagos", receivedAt: daysAgo(0, 8, 40), status: "new", source: "/faq/", replies: [], forwards: [] },
  { id: "m3", name: "Grace Okoro", email: "grace.okoro@example.com", phone: null, subject: "Internship for law students", body: "Do you take interns in the long vacation?", office: "Lagos", receivedAt: daysAgo(1, 16, 5), status: "new", source: "/careers/", replies: [], forwards: [] },
  { id: "m4", name: "Tunde Bakare", email: "tunde@example.com", phone: "+234 803 000 0204", subject: "Speaking invitation", body: "We would like a partner to speak at our fintech conference in March.", office: "Lagos", receivedAt: daysAgo(1, 11, 30), status: "new", source: "/about/", replies: [], forwards: [] },
  { id: "m5", name: "Amaka Nwosu", email: "amaka@example.com", phone: null, subject: "Question about a newsletter article", body: "Your article on the NDPC framework mentions a filing deadline. Does it apply to small firms?", office: "Ibadan", receivedAt: daysAgo(3, 14, 0), status: "new", source: "/insights/", replies: [], forwards: [] },
  { id: "m6", name: "Tobi Afolabi", email: "tobi.afolabi@example.com", phone: null, subject: "Probate question", body: "How do we start probate for my mother's estate?", office: "Ibadan", receivedAt: daysAgo(4, 10, 0), status: "replied", source: "/faq/", replies: [{ at: daysAgo(3, 12, 0), text: "Thank you for writing. Our Ibadan office will call you to explain the steps.", by: "COO" }], forwards: [{ at: daysAgo(4, 11, 0), office: "Ibadan", note: "Client is in Ibadan. Please call them.", toldSender: true, by: "COO" }] },
];

export function listMessages() {
  if (!DEMO) return listLiveMessages();
  return demo("Messages", () => messages);
}

export function getMessage(id: string) {
  if (!DEMO) return getLiveMessage(id);
  return demo("Messages", () => messages.find((m) => m.id === id) ?? null);
}

export type MessageChange =
  | { type: "handled" }
  | { type: "reopen" }
  | { type: "forward"; office: Office; note: string; tellSender: boolean }
  | { type: "reply"; text: string };

export function updateMessage(id: string, change: MessageChange) {
  if (!DEMO) return updateLiveMessage(id, change);
  return demo("Messages", () => {
    const m = messages.find((x) => x.id === id);
    if (!m) throw new Error("That message no longer exists.");
    const at = new Date().toISOString();
    if (change.type === "handled") m.status = "handled";
    else if (change.type === "reopen") m.status = "new";
    else if (change.type === "forward") {
      m.office = change.office;
      m.status = "forwarded";
      m.forwards.push({ at, office: change.office, note: change.note, toldSender: change.tellSender, by: "You" });
    } else {
      m.replies.push({ at, text: change.text, by: "You" });
      m.status = "replied";
    }
    return m;
  });
}

/** Sidebar badges: new bookings and new messages. */
export function inboxCounts() {
  if (!DEMO) return liveInboxCounts();
  return demo("Inbox", () => ({
    bookings: bookings.filter((b) => b.status === "new").length,
    messages: messages.filter((m) => m.status === "new").length,
  }));
}

// --- Media library ----------------------------------------------------------------------------------------

export type MediaFolder = { id: string; name: string; count: number };

export type MediaItem = {
  id: string;
  /** Sent back with a change, so two people can't overwrite each other. */
  revision?: number;
  name: string;
  kind: "image" | "pdf" | "video";
  /** The folder's name. */
  folder: string | null;
  bytes: number;
  /** The picture to show; null for PDFs, and for videos without a poster. */
  url: string | null;
  /** Where the file itself opens. */
  file?: string;
  alt: string;
  tags?: string[];
  usedBy: string[];
  uploadedAt: string;
};

const mediaFolders = ["Events", "People portraits", "Insights covers", "Insights PDFs", "Newsletters", "Practice areas", "Recognition badges", "Responsible Business"];
const media: MediaItem[] = [
  { id: "f1", name: "spaaco-house-onikan.jpg", kind: "image", folder: "Events", bytes: 2_100_000, url: "/figma/home-hero-second-slide.jpg", alt: "SPA Ajibade & Co. offices", usedBy: ["Home · hero"], uploadedAt: daysAgo(30) },
  { id: "f2", name: "dr-babatunde-ajibade.jpg", kind: "image", folder: "People portraits", bytes: 640_000, url: null, alt: "Dr. Babatunde Ajibade, SAN", usedBy: ["Our People · Dr. Babatunde Ajibade"], uploadedAt: daysAgo(60) },
  { id: "f3", name: "newsletter-november-2026.pdf", kind: "pdf", folder: "Newsletters", bytes: 2_400_000, url: null, alt: "", usedBy: ["Insights · November newsletter"], uploadedAt: daysAgo(12) },
  { id: "f4", name: "luncheon-2025-hall.jpg", kind: "image", folder: "Events", bytes: 3_000_000, url: null, alt: "Annual business luncheon 2025", usedBy: [], uploadedAt: daysAgo(90) },
  { id: "f5", name: "tax-practice-side.jpg", kind: "image", folder: "Practice areas", bytes: 1_200_000, url: null, alt: "Tax practice", usedBy: ["Practice Areas · Tax"], uploadedAt: daysAgo(45) },
  { id: "f6", name: "chambers-2026-badge.png", kind: "image", folder: "Recognition badges", bytes: 40_000, url: "/awards/chambers/firm-2026.jpg", alt: "Chambers Global 2026", usedBy: ["About Us · rankings"], uploadedAt: daysAgo(20) },
  { id: "f7", name: "lagos-food-bank-outreach.jpg", kind: "image", folder: "Responsible Business", bytes: 2_600_000, url: "/figma/csr-lagos-food-bank.jpg", alt: "Lagos Food Bank outreach", usedBy: ["Responsible Business · Lagos Food Bank"], uploadedAt: daysAgo(15) },
  { id: "f8", name: "firm-profile-2026.pdf", kind: "pdf", folder: null, bytes: 5_100_000, url: null, alt: "", usedBy: ["Footer · firm profile"], uploadedAt: daysAgo(40) },
  { id: "f9", name: "privacy-week-banner.jpg", kind: "image", folder: "Insights covers", bytes: 900_000, url: null, alt: "Privacy week", usedBy: [], uploadedAt: daysAgo(7) },
  { id: "f10", name: "abuja-office-gudu.jpg", kind: "image", folder: "Events", bytes: 1_600_000, url: null, alt: "Abuja office", usedBy: ["Our Offices · Abuja"], uploadedAt: daysAgo(100) },
];

/**
 * Demo mode: the pictures the live site uses (portraits, practice areas, award badges, page pictures and post
 * covers), each with where it's used, in place of the samples. Read once. File sizes aren't public.
 */
let liveMediaLoaded: Promise<void> | null = null;
function loadLiveMedia() {
  type Pic = { url: string; alt?: string | null; sizes?: { sm?: string } | null } | null | undefined;
  liveMediaLoaded ??= (async () => {
    const [people, areas, recognitions, posts, pages, snapshot] = await Promise.all([
      publicData<{ displayName: string; photo?: Pic }[]>("/people?pageSize=50"),
      publicData<{ title: string; image?: Pic }[]>("/practice-areas?pageSize=50"),
      liveRecognitions(),
      livePosts(),
      Promise.all(
        (["home", "about", "practice-areas", "people", "careers", "responsible-business"] as const).map(async (key) => [
          key,
          await livePage<{ hero?: { images?: Pic[]; image?: Pic } | null; images?: Pic[] }>(key),
        ] as const),
      ),
      import("@/lib/admin/demo-media-snapshot"),
    ]);
    if (!people && !areas && !recognitions) return;
    const found = new Map<string, MediaItem>();
    const add = (pic: Pic, folder: string, use: string, at: string) => {
      if (!pic?.url) return;
      const item = found.get(pic.url);
      if (item) {
        if (!item.usedBy.includes(use)) item.usedBy.push(use);
        return;
      }
      found.set(pic.url, {
        id: pic.url,
        name: decodeURIComponent(pic.url.split("/").pop() ?? "picture"),
        kind: "image",
        folder,
        bytes: 0,
        // The small copy for the grid; the file itself opens full size.
        url: pic.sizes?.sm ?? pic.url,
        file: pic.url,
        alt: pic.alt ?? "",
        usedBy: [use],
        uploadedAt: at,
      });
    };
    const PAGE_NAMES: Record<string, string> = {
      home: "Home",
      about: "About Us",
      "practice-areas": "Practice Areas",
      people: "Our People",
      careers: "Careers",
      "responsible-business": "Responsible Business",
    };
    for (const [key, page] of pages) {
      const folder = key === "responsible-business" ? "Responsible Business" : "Events";
      for (const pic of [page?.hero?.image, ...(page?.hero?.images ?? []), ...(page?.images ?? [])]) {
        add(pic, folder, `${PAGE_NAMES[key]} · page header`, daysAgo(30));
      }
    }
    for (const person of people ?? []) add(person.photo, "People portraits", `Our People · ${person.displayName}`, daysAgo(60));
    for (const area of areas ?? []) add(area.image, "Practice areas", `Practice Areas · ${area.title}`, daysAgo(45));
    for (const award of recognitions?.achievements ?? []) {
      add(award.badge, "Recognition badges", `Awards · ${award.title} (${award.year})`, daysAgo(20));
    }
    // All 617 insights share 18 cover pictures between them.
    for (const post of posts ?? []) add(post.coverImage, "Insights covers", `Insights · ${post.title}`, post.publishedAt);
    // The PDFs the insights link to. They sit in each article's text, so they come from a snapshot of the live site.
    for (const [file, at, by] of snapshot.ARTICLE_PDFS) {
      found.set(file, {
        id: file,
        name: decodeURIComponent(file.split("/").pop() ?? "file.pdf").replace(/_[a-z0-9]{6}(\.pdf)$/i, "$1"),
        kind: "pdf",
        folder: "Insights PDFs",
        bytes: 0,
        url: null,
        file,
        alt: "",
        usedBy: by.map((title) => `Insights · ${title}`),
        uploadedAt: at,
      });
    }
    media.splice(0, media.length, ...found.values());
  })();
  return liveMediaLoaded;
}

export async function listMedia() {
  if (!DEMO) return listLiveMedia();
  await loadLiveMedia();
  return demo("Media", () => media);
}

export async function listMediaFolders(): Promise<MediaFolder[]> {
  if (!DEMO) return listLiveMediaFolders();
  await loadLiveMedia();
  return demo("Folders", () => mediaFolders.map((name) => ({ id: name, name, count: media.filter((m) => m.folder === name).length })));
}

export function addMediaFolder(name: string) {
  if (!DEMO) return addLiveMediaFolder(name);
  return demo("Folders", () => {
    if (mediaFolders.some((f) => f.toLowerCase() === name.toLowerCase())) throw new Error(`There's already a folder called ${name}.`);
    mediaFolders.push(name);
  });
}

/** Uploads one file. Its name becomes the alt text, to be improved in the library. */
export function addMedia(file: File, folder: string | null) {
  if (!DEMO) return addLiveMedia(file, folder);
  return demo("Media", () => {
    const url = URL.createObjectURL(file);
    const added: MediaItem = {
      id: demoId(),
      name: file.name,
      kind: file.type === "application/pdf" ? "pdf" : file.type.startsWith("video/") ? "video" : "image",
      folder,
      bytes: file.size,
      url: file.type.startsWith("image/") ? url : null,
      file: url,
      alt: fileTitle(file.name),
      usedBy: [],
      uploadedAt: new Date().toISOString(),
    };
    media.unshift(added);
    return added;
  });
}

/** "annual-luncheon_2025.jpg" as words: "annual luncheon 2025". */
export const fileTitle = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();

export type MediaPatch = Partial<Pick<MediaItem, "name" | "alt" | "folder" | "tags">>;

export function updateMedia(item: MediaItem, patch: MediaPatch) {
  if (!DEMO) return updateLiveMedia(item, patch);
  return demo("Media", () => {
    const m = media.find((x) => x.id === item.id);
    if (!m) throw new Error("That file no longer exists.");
    Object.assign(m, patch);
    return m;
  });
}

/** Swaps the file everywhere it's used. The old one goes to Trash for 30 days. */
export function replaceMedia(item: MediaItem, file: File) {
  if (!DEMO) return replaceLiveMedia(item, file);
  return demo("Media", () => {
    const m = media.find((x) => x.id === item.id);
    if (!m) throw new Error("That file no longer exists.");
    const url = URL.createObjectURL(file);
    Object.assign(m, { bytes: file.size, file: url, url: m.kind === "image" ? url : null });
    return { ...m };
  });
}

/** Moves files to Trash. Ones still in use stay, and come back in `skipped` with the reason. */
export function trashMedia(ids: string[]): Promise<{ trashed: string[]; skipped: { id: string; message: string }[] }> {
  if (!DEMO) return trashLiveMedia(ids);
  return demo("Media", () => {
    const inUse = (id: string) => media.find((m) => m.id === id)?.usedBy.length;
    const skipped = ids.filter(inUse).map((id) => ({ id, message: "Still in use." }));
    const trashed = ids.filter((id) => !inUse(id));
    for (const id of trashed) {
      const at = media.findIndex((m) => m.id === id);
      if (at >= 0) media.splice(at, 1);
    }
    return { trashed, skipped };
  });
}

export type BrokenLink = { url: string; reason: string; places: string[] };
let brokenLinks: BrokenLink[] | null = null;

/** Links on the site that go nowhere, from the API's nightly check. */
export function listBrokenLinks(): Promise<{ checkedAt: string | null; links: BrokenLink[] }> {
  if (!DEMO) return listLiveBrokenLinks();
  return import("@/lib/admin/demo-media-snapshot").then(({ DEAD_LINKS }) => {
    // The real "Download PDF" links on the live site that still point to the old website, which no longer has them.
    brokenLinks ??= DEAD_LINKS.map(([url, titles]) => ({ url, reason: "On the old website, which no longer has it", places: titles.map((t) => `Insights: ${t}`) }));
    const links = brokenLinks;
    return demo("Broken links", () => ({ checkedAt: daysAgo(0, 2), links }));
  });
}

export type LinkFix = { mediaId: string } | { to: string } | { remove: true };

/** Points a broken link somewhere that works (or removes it) everywhere at once. Returns how many places changed. */
export function fixBrokenLink(url: string, fix: LinkFix) {
  if (!DEMO) return fixLiveBrokenLink(url, fix);
  return demo("Broken links", () => {
    const places = brokenLinks?.find((l) => l.url === url)?.places.length ?? 0;
    brokenLinks = (brokenLinks ?? []).filter((l) => l.url !== url);
    return places;
  });
}
