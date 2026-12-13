import type { ApiImage, StoryDetail } from "@/lib/api/schemas";

/**
 * The Lagos Food Bank story, shown with the API's stories until the firm enters it in the CMS. A CMS story with
 * the same slug replaces it, and this file can then be deleted.
 */
export const RESPONSIBLE_BUSINESS_STORY_SLUG =
  "lagos-food-bank-and-spa-ajibade-co-unite-against-food-insecurity-in-lagos-island";
const COVER_IMAGE: ApiImage = {
  url: "/figma/foodinsecurity.png",
  alt: "Lagos Food Bank and SPA Ajibade & Co. food insecurity outreach",
  width: 512,
  height: 512,
};

const MEDIA_DIR = "/responsible-business-mockup-pics/";
const MEDIA_NAME =
  "A heartfelt thank you to our esteemed partner, SPA Ajibade & Co, @spa_ajibade for their unwaveri";
const mediaUrl = (filename: string) =>
  `${MEDIA_DIR}${encodeURIComponent(filename)}`;

const PHOTOS = [
  "",
  " (1)",
  " (2)",
  " (3)",
  " (4)",
  " (5)",
  " (6)",
  " (7)",
  " (8)",
].map((n) => `${MEDIA_NAME}${n}.jpg`);
const VIDEOS = [
  ...["", " (1)", " (2)", " (3)"].map((n) => `${MEDIA_NAME}${n}.mp4`),
  "AQOxv1dkpYCyQ2h2JIPPhv_14AifLt5Q3NJohw8PD6UtjqRHVKsyZrMsfeqJidwkw5aykfhc3XXdRJeUmob86yc.mp4",
  "Today, we had the pleasure of hosting SPA Ajibade & Co @spa_ajibade at the food bank, and it was.mp4",
  "WhatsApp Video 2026-11-17 at 15.31.20.mp4",
];

export const BUILT_IN_STORIES: StoryDetail[] = [
  {
    slug: RESPONSIBLE_BUSINESS_STORY_SLUG,
    // Title, date and text follow the Lagos Food Bank's own article (the link below).
    title:
      "LAGOS FOOD BANK AND S.P.A AJIBADE & CO. UNITE AGAINST FOOD INSECURITY IN LAGOS ISLAND.",
    startDate: "2024-12-06",
    endDate: null,
    location: "Lagos Island",
    summary: null,
    cover: COVER_IMAGE,
    causes: [],
    body: `
      <p>Amidst the harsh economic conditions in recent times that have plunged many families living below the poverty line into deeper levels of food insecurity, <strong>Lagos Food Bank Initiative</strong> partnered with <strong>S.P.A. Ajibade &amp; Co.</strong> on the <strong>6th of December 2024</strong>, and set out to <strong>Lagos Island Community</strong> to support resilient women and families in need of food security with staple foods, decent clothing and relief items.</p>
      <p>Marking the end of a productive year with an impactful CSR activity, the partner organization, <strong>S.P.A. Ajibade &amp; Co.</strong>, demonstrated the true meaning of benevolence to the public, giving back to the society by supporting less privileged households in Lagos Island to foster resilience and good health through the <strong>Temporary Food Assistance Program (TEFAP)</strong> of the food bank.</p>
      <p>“Partnering with Lagos Food Bank to give back to the society has been therapeutic, and a wonderful feeling. Considering the period in which we find present economic situation, I believe this outreach is timely, and those who have benefited from today’s distribution will appreciate it deeply,” was the words of the <strong>Managing Partner of S.P.A. Ajibade &amp; Co., Dr. Babatunde Ajibade, SAN</strong>, who actively took part in the day’s activities, along with his team members, showing compassion, commitment and care for those in need of support.</p>
      <p>Addressing the attendees of the outreach, the <strong>Founder/Executive Director</strong> of the food bank, <strong>Dr. Michael Sunbola</strong>, expressed his gratitude to the partners of the day for their impactful initiative to cater for food insecure households in Lagos Island, highlighting the importance of providing nutrition for struggling families as a way of delivering hope and building stronger and healthier communities. He also acknowledged the unwavering efforts of the food bank volunteers who showed up in numbers to support community-driven projects.</p>
      <p>In the impactful journey of the Lagos Food Bank Initiative, Corporate Social Responsibility (CSR) activities have played a significant role in supporting communities within and beyond Lagos state, ensuring nourishment in far-to-reach communities through partnerships that prove to be a beacon of hope to underserved communities. The food bank remains steadfast in its mission to achieve a Zero-Hunger society for all, in alignment with the United Nations’ Sustainable Development Goal 2-Zero Hunger.</p>
    `,
    gallery: PHOTOS.map((name) => ({
      image: {
        url: mediaUrl(name),
        alt: "SPA Ajibade & Co. volunteering at the Lagos Food Bank",
        width: 1200,
        height: 900,
      },
      caption: null,
    })),
    videos: VIDEOS.map((name) => ({
      video: {
        url: mediaUrl(name),
        posterUrl: null,
        alt: "Lagos Food Bank community outreach video",
        width: null,
        height: null,
        mimeType: "video/mp4",
      },
      url: null,
      poster: null,
      caption: null,
    })),
    links: [
      {
        label: "lagosfoodbank.org",
        url: "https://lagosfoodbank.org/lagos-food-bank-and-s-p-a-ajibade-co-unite-against-food-insecurity-in-lagos-island/",
      },
    ],
    partners: [],
    impact: [],
    people: [],
    downloads: [],
    seo: {
      title: null,
      description: "SPA Ajibade & Co. community outreach with Lagos Food Bank.",
      ogImage: null,
    },
  },
];
