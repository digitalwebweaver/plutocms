import type { IconName } from '@/components/ui/icon';

/**
 * Inner-page copy from the owner's template (html/js/data.js), word for word. These pages are not yet
 * editable at /lt/chapter (only the home blocks are); see dev/CURRENT-STATUS.md, open decisions.
 */

const IMG = 'https://lvbpluto.com/assets/frontassets/images';

/** Site navigation (app.js NAV). */
export const NAV: { key: string; label: string; href: string; icon: IconName }[] = [
  { key: 'home', label: 'Home', href: '/', icon: 'home' },
  { key: 'about', label: 'About', href: '/about-us', icon: 'info' },
  { key: 'leadership', label: 'Leadership', href: '/leadership-team', icon: 'award' },
  { key: 'members', label: 'Members', href: '/chapter-members', icon: 'users' },
  { key: 'events', label: 'Events', href: '/events', icon: 'calendar' },
  { key: 'gallery', label: 'Gallery', href: '/gallery', icon: 'image' },
  { key: 'contact', label: 'Contact', href: '/contact-us', icon: 'mail' },
];
export const VISIT_HREF = '/contact-us#visit-form';

export const JOURNEY = [
  {
    year: 'Aug 12',
    title: 'LVB is founded',
    text: 'Started by two childhood friends who have known each other for over 20 years, on a foundation of trust and shared values.',
  },
  {
    year: '5 years',
    title: 'Fastest-growing network',
    text: 'LVB grows into one of India’s fastest-growing business networking communities, driving growth for SMEs.',
  },
  {
    year: '95+ cities',
    title: 'Across India',
    text: 'Chapters and members in 95+ cities, with 6,710+ members in the network.',
  },
  {
    year: '4+ years',
    title: 'LVB Pluto, Vadodara',
    text: 'LVB Pluto becomes one of the chapters of LVB Vadodara, a community of 200+ entrepreneurs.',
  },
];

export const BENEFITS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'phone',
    title: 'LVB app access',
    text: 'Connect with members city-wise and search by business category.',
  },
  {
    icon: 'award',
    title: 'Onboarding training',
    text: 'Learn how LVB works and how to get the most out of the network.',
  },
  {
    icon: 'refresh',
    title: 'Business referrals',
    text: 'Receive references from members who know and trust your work.',
  },
  {
    icon: 'trend',
    title: 'Business expansion',
    text: 'Grow your network and reach new markets through members.',
  },
  {
    icon: 'globe',
    title: 'Inter-city connection',
    text: 'Networking sessions and events with chapters in other cities.',
  },
  {
    icon: 'handshake',
    title: 'Collaboration',
    text: 'Find partners for joint projects and new opportunities.',
  },
  {
    icon: 'calendar',
    title: 'Business webinars',
    text: 'Regular webinars on growth, finance, leadership and more.',
  },
  { icon: 'users', title: 'Leadership development', text: 'Take up chapter roles and lead with impact.' },
  {
    icon: 'sprout',
    title: 'Skill development',
    text: 'Improve communication and business skills at every meeting.',
  },
];

export const MEMBERSHIPS = [
  {
    name: 'LVB Prime',
    tag: 'Standard plan',
    price: '₹2,499',
    note: 'Life membership · excl. GST',
    featured: false,
    href: 'https://www.lvb-india.com/prime-membership',
    features: [
      'Life membership',
      'LVB mobile app access',
      'Welcome kit delivered to you',
      'Business growth series videos',
      'Promotion in WhatsApp group and app',
      'Inter-city networking sessions on Zoom',
      'One business webinar every month',
      'Discounts on LVB central events',
    ],
  },
  {
    name: 'LVB Privilege',
    tag: 'Chapter membership',
    price: 'City-specific',
    note: 'One-year membership · fee set by city',
    featured: true,
    href: 'https://www.lvb-india.com/privilege-membership',
    features: [
      'Everything in LVB Prime',
      'Chapter meetings every 15 days',
      'Welcome post and kit with name badge',
      'Chapter WhatsApp community',
      'Post your ask and give anytime',
      'Category-wise member search',
      'Chance to take a leadership role',
      'Substitutes allowed at meetings',
    ],
  },
];

export const VISION = [
  'Connect locally. Build meaningful relationships.',
  'Collaborate, grow and succeed together.',
  'Empower local people and businesses.',
];

export const FAQS = [
  {
    q: 'How often does LVB Pluto meet?',
    a: 'Twice a month, on alternate Wednesdays at 7:30 AM, at Hotel Express Tower, 8th Floor, Oaks Hall, Vadodara. Between meetings, members meet one-to-one (V2V) to understand each other’s work.',
  },
  {
    q: 'Can I attend a meeting before joining?',
    a: 'Yes. Fill in the visit form, or ask any member, and the chapter team will confirm the next meeting you can attend as a guest. Every visitor gets 20 seconds to introduce their business.',
  },
  {
    q: 'What membership options are there?',
    a: 'LVB offers Prime membership (a life membership with app access, webinars and inter-city sessions) and Privilege membership (a one-year chapter membership that includes Prime benefits and regular chapter meetings). Privilege fees are set by each city.',
  },
  {
    q: 'Is LVB Pluto part of LVB India?',
    a: 'Yes. LVB Pluto is a chapter of LVB Vadodara, which is part of LVB India, a business networking community present in 95+ cities.',
  },
];

export const GALLERY = [
  { img: `${IMG}/about/1771939894_about.jpg`, album: 'Chapter meetings', caption: 'LVB Pluto members' },
  {
    img: `${IMG}/events/1770631376_6989b0d0974c6.png`,
    album: 'Mega V2V Conclave',
    caption: 'Mega V2V Conclave Vadodara',
  },
  {
    img: `${IMG}/events/1770640766_6989d57ed82de.jpg`,
    album: 'Mega Visitor Day',
    caption: 'Mega Visitor Day, Grand Mercure',
  },
  { img: `${IMG}/events/1770641466_6989d83ad844b.jpg`, album: 'Biz Sports', caption: 'Biz Sports 3' },
];

export const VALUE_ICONS: IconName[] = ['shield', 'handshake', 'heart', 'sprout', 'star', 'target'];

/** Chapter contact cards (contact.html): LVB India head office and the chapter's social accounts. */
export const SOCIAL = [
  { href: 'https://www.instagram.com/lvbpluto', label: 'Instagram', icon: 'instagram' as IconName },
  { href: 'https://facebook.com/lvbpluto', label: 'Facebook', icon: 'facebook' as IconName },
  { href: 'https://www.youtube.com/@lvbpluto', label: 'YouTube', icon: 'youtube' as IconName },
];
