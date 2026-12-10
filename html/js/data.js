/* LVB Pluto — site content. Edit this file to update members, leadership and events. */
(function () {
  var P = 'https://lvbpluto.com/assets/frontassets/images/members/';
  var D = P + 'dteam/';
  var E = 'https://lvbpluto.com/assets/frontassets/images/events/';
  var tones = ['#DCEAF3', '#D6E6F0', '#E2EEF6', '#D3E3EE', '#E6F0F7', '#D9E8F2'];

  var members = [
    { id: 21, name: 'Dr. Suhani Nayak', role: 'President', lt: true, business: 'Luxor Hospital', category: 'Healthcare', specialty: 'Multi Speciality Hospital', photo: P + '1767872975695f99cfbaad5.jpg',
      about: 'Multi speciality hospital in Vadodara offering consultation, diagnosis and in-patient care.',
      refer: 'A family, company or individual looking for a trusted hospital for treatment or health check-ups.' },
    { id: 1, name: 'Dr. Aesha Patel', role: 'Vice-President', lt: true, business: 'Monarch Dental Clinic', category: 'Healthcare', specialty: 'Dental Care', photo: '',
      about: 'Dental clinic providing general and cosmetic dental treatment.',
      refer: 'Anyone planning dental treatment, smile correction or a routine dental check-up.' },
    { id: 13, name: 'Dr. Drashti Mankad', role: 'Secretary Treasurer', lt: true, business: "Drashti's Aesthetic and Homoeopathy Clinic", category: 'Healthcare', specialty: 'Aesthetics & Homoeopathy', photo: '',
      about: 'Clinic offering aesthetic treatments and homoeopathic care.',
      refer: 'Someone looking for skin and aesthetic care or homoeopathic treatment.' },
    { id: 2, name: 'Suddhanshu Makwwana', role: 'Member', business: 'Ggridz Design Studio', category: 'Design & Creative', specialty: 'Design Studio', photo: '',
      about: 'Design studio working on spaces and brand experiences.',
      refer: 'A business or homeowner planning a new space, office or brand refresh.' },
    { id: 3, name: 'Ankit Parikh', role: 'Member', business: 'Bytenap Networks Pvt Ltd', category: 'Technology', specialty: 'IT & Networking', photo: '',
      about: 'IT and networking company setting up and supporting business infrastructure.',
      refer: 'An office, school or factory that needs networking, IT hardware or support.' },
    { id: 4, name: 'Tushar Malik', role: 'Member', business: 'Creative Concepts', category: 'Design & Creative', specialty: 'Creative Agency', photo: '',
      about: 'Creative agency for branding, print and promotional work.',
      refer: 'A business launching a product, event or campaign that needs creative support.' },
    { id: 5, name: 'Kaushik Ramchandani', role: 'Member', business: 'J K Enterprise', category: 'Trade & Supply', specialty: 'Trade & Supply', photo: '',
      about: 'Enterprise serving businesses in Vadodara with reliable supply.',
      refer: 'A business looking for a dependable local supplier.' },
    { id: 6, name: 'Amit Patel', role: 'Member', business: 'Meetsun Renewable Technology', category: 'Energy', specialty: 'Solar & Renewable', photo: '',
      about: 'Renewable energy company installing solar solutions.',
      refer: 'A home, factory or society that wants to reduce electricity bills with solar.' },
    { id: 7, name: 'Mahesh Sonavane', role: 'Member', business: 'Jupiter Wealth', category: 'Finance', specialty: 'Wealth Management', photo: '',
      about: 'Wealth management and financial planning for individuals and families.',
      refer: 'Someone who wants to plan investments, savings or long-term financial goals.' },
    { id: 8, name: 'Irfan Pathan', role: 'Member', business: 'Pixelbird', category: 'Technology', specialty: 'Digital Studio', photo: '',
      about: 'Digital studio building websites and online presence for businesses.',
      refer: 'A business that needs a website, social media or digital marketing.' }
  ];

  var directors = [
    { id: 101, name: 'Chintan Makkad', role: 'Executive Director', lt: true, business: 'LVB Vadodara', category: 'Leadership', specialty: 'Executive Director', photo: D + '695bb3504762d_1767617360.jpg',
      about: 'Executive Director of LVB Vadodara, a community of 200+ entrepreneurs.',
      refer: 'An entrepreneur who wants to grow through referrals and join an LVB chapter.' },
    { id: 102, name: 'Vaishakh Patel', role: 'Executive Director', lt: true, business: 'LVB Vadodara', category: 'Leadership', specialty: 'Executive Director', photo: D + '695bb5eb93db3_1767618027.jpg',
      about: 'Executive Director of LVB Vadodara, a community of 200+ entrepreneurs.',
      refer: 'An entrepreneur who wants to grow through referrals and join an LVB chapter.' },
    { id: 103, name: 'Devang Patel', role: 'Support Director', lt: true, business: 'LVB Pluto', category: 'Leadership', specialty: 'Support Director', photo: D + '695b8d957bd36_1767607701.jpg',
      about: 'Support Director of LVB Pluto.',
      refer: 'A business owner who would benefit from visiting a Pluto meeting.' }
  ];

  function deco(m, i) {
    var parts = m.name.replace(/^Dr\.\s*/, '').split(' ');
    m.initials = (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    m.bg = tones[i % tones.length];
    return m;
  }
  members.forEach(deco);

  /* Member contact links — REPLACE placeholders with each member's real details.
     Leave any field '' to hide that icon on the card. Phone/WhatsApp: digits with country code. */
  var contacts = {
    21: { phone: '919825000021', whatsapp: '919825000021', email: 'info@luxorhospital.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: 'https://www.facebook.com/' },
    1:  { phone: '919825000001', whatsapp: '919825000001', email: 'hello@monarchdental.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: '', facebook: 'https://www.facebook.com/' },
    13: { phone: '919825000013', whatsapp: '919825000013', email: 'care@drashticlinic.example', website: '', instagram: 'https://www.instagram.com/', linkedin: '', facebook: 'https://www.facebook.com/' },
    2:  { phone: '919825000002', whatsapp: '919825000002', email: 'studio@ggridz.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: '' },
    3:  { phone: '919825000003', whatsapp: '919825000003', email: 'sales@bytenap.example', website: 'https://example.com', instagram: '', linkedin: 'https://www.linkedin.com/', facebook: '' },
    4:  { phone: '919825000004', whatsapp: '919825000004', email: 'hello@creativeconcepts.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: '', facebook: 'https://www.facebook.com/' },
    5:  { phone: '919825000005', whatsapp: '919825000005', email: 'jkenterprise@example.com', website: '', instagram: '', linkedin: '', facebook: '' },
    6:  { phone: '919825000006', whatsapp: '919825000006', email: 'info@meetsun.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: '' },
    7:  { phone: '919825000007', whatsapp: '919825000007', email: 'invest@jupiterwealth.example', website: 'https://example.com', instagram: '', linkedin: 'https://www.linkedin.com/', facebook: '' },
    8:  { phone: '919825000008', whatsapp: '919825000008', email: 'hello@pixelbird.example', website: 'https://example.com', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: 'https://www.facebook.com/' },
    101: { phone: '919825000101', whatsapp: '919825000101', email: '', website: 'https://www.lvb-india.com/', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: '' },
    102: { phone: '919825000102', whatsapp: '919825000102', email: '', website: 'https://www.lvb-india.com/', instagram: 'https://www.instagram.com/', linkedin: 'https://www.linkedin.com/', facebook: '' },
    103: { phone: '919825000103', whatsapp: '919825000103', email: '', website: 'https://lvbpluto.com/', instagram: 'https://www.instagram.com/lvbpluto', linkedin: '', facebook: 'https://facebook.com/lvbpluto' }
  };
  /* Business logos — add a path per member, e.g. 21: 'assets/logos/luxor.png'.
     Transparent PNG or SVG works best. Empty = a monogram of the business name is shown. */
  var logos = {
    21: '', 1: '', 13: '', 2: '', 3: '', 4: '', 5: '', 6: '', 7: '', 8: '',
    101: 'assets/logo.png', 102: 'assets/logo.png', 103: 'assets/logo.png'
  };
  members.concat(directors).forEach(function (m) { m.contact = contacts[m.id] || {}; m.logo = logos[m.id] || ''; });
  directors.forEach(function (d, i) { deco(d, i + 2); });

  window.LVB = {
    members: members,
    directors: directors,
    // About page
    journey: [
      { year: 'Aug 12', title: 'LVB is founded', text: 'Started by two childhood friends who have known each other for over 20 years, on a foundation of trust and shared values.' },
      { year: '5 years', title: 'Fastest-growing network', text: 'LVB grows into one of India\u2019s fastest-growing business networking communities, driving growth for SMEs.' },
      { year: '95+ cities', title: 'Across India', text: 'Chapters and members in 95+ cities, with 6,710+ members in the network.' },
      { year: '4+ years', title: 'LVB Pluto, Vadodara', text: 'LVB Pluto becomes one of the chapters of LVB Vadodara, a community of 200+ entrepreneurs.' }
    ],
    benefits: [
      { icon: 'phone', title: 'LVB app access', text: 'Connect with members city-wise and search by business category.' },
      { icon: 'award', title: 'Onboarding training', text: 'Learn how LVB works and how to get the most out of the network.' },
      { icon: 'refresh', title: 'Business referrals', text: 'Receive references from members who know and trust your work.' },
      { icon: 'trend', title: 'Business expansion', text: 'Grow your network and reach new markets through members.' },
      { icon: 'globe', title: 'Inter-city connection', text: 'Networking sessions and events with chapters in other cities.' },
      { icon: 'handshake', title: 'Collaboration', text: 'Find partners for joint projects and new opportunities.' },
      { icon: 'calendar', title: 'Business webinars', text: 'Regular webinars on growth, finance, leadership and more.' },
      { icon: 'users', title: 'Leadership development', text: 'Take up chapter roles and lead with impact.' },
      { icon: 'sprout', title: 'Skill development', text: 'Improve communication and business skills at every meeting.' }
    ],
    memberships: [
      { name: 'LVB Prime', tag: 'Standard plan', price: '\u20B92,499', note: 'Life membership \u00b7 excl. GST', href: 'https://www.lvb-india.com/prime-membership',
        features: ['Life membership', 'LVB mobile app access', 'Welcome kit delivered to you', 'Business growth series videos', 'Promotion in WhatsApp group and app', 'Inter-city networking sessions on Zoom', 'One business webinar every month', 'Discounts on LVB central events'] },
      { name: 'LVB Privilege', tag: 'Chapter membership', price: 'City-specific', note: 'One-year membership \u00b7 fee set by city', featured: true, href: 'https://www.lvb-india.com/privilege-membership',
        features: ['Everything in LVB Prime', 'Chapter meetings every 15 days', 'Welcome post and kit with name badge', 'Chapter WhatsApp community', 'Post your ask and give anytime', 'Category-wise member search', 'Chance to take a leadership role', 'Substitutes allowed at meetings'] }
    ],
    faqs: [
      { q: 'How often does LVB Pluto meet?', a: 'The chapter meets every 15 days. Members also meet one-to-one between meetings.' },
      { q: 'Can I attend a meeting before joining?', a: 'Yes. Fill in the visit form and the chapter team will call you to confirm the date and venue of the next meeting you can attend as a guest.' },
      { q: 'What membership options are there?', a: 'LVB offers Prime membership (a life membership with app access, webinars and inter-city sessions) and Privilege membership (a one-year chapter membership that includes Prime benefits and regular chapter meetings). Privilege fees are set by each city.' },
      { q: 'Is LVB Pluto part of LVB India?', a: 'Yes. LVB Pluto is a chapter of LVB Vadodara, which is part of LVB India, a business networking community present in 95+ cities.' }
    ],
    // Gallery — add your own photos: { img: 'assets/gallery/photo.jpg', album: 'Album name', caption: '...' }
    gallery: [
      { img: 'https://lvbpluto.com/assets/frontassets/images/about/1771939894_about.jpg', album: 'Chapter meetings', caption: 'LVB Pluto members' },
      { img: 'https://lvbpluto.com/assets/frontassets/images/events/1770631376_6989b0d0974c6.png', album: 'Mega V2V Conclave', caption: 'Mega V2V Conclave Vadodara' },
      { img: 'https://lvbpluto.com/assets/frontassets/images/events/1770640766_6989d57ed82de.jpg', album: 'Mega Visitor Day', caption: 'Mega Visitor Day, Grand Mercure' },
      { img: 'https://lvbpluto.com/assets/frontassets/images/events/1770641466_6989d83ad844b.jpg', album: 'Biz Sports', caption: 'Biz Sports 3' }
    ],
    // Hero slider — replace img with your own team photos (e.g. 'assets/team-1.jpg')
    slides: [
      { img: 'https://lvbpluto.com/assets/frontassets/images/about/1771939894_about.jpg', kicker: 'LVB Pluto · Vadodara', title: 'Where Vadodara\u2019s businesses <em>grow together.</em>', text: 'A business networking chapter of LVB India. Entrepreneurs from different industries meet every 15 days, pass referrals and grow as one network.' },
      { img: E + '1770631376_6989b0d0974c6.png', kicker: 'Mega V2V Conclave', title: 'One room. Every industry. <em>Real referrals.</em>', text: 'Members bring their networks together so every business in the chapter has more people talking about it.' },
      { img: E + '1770640766_6989d57ed82de.jpg', kicker: 'Mega Visitor Day', title: 'Your network is <em>your net worth.</em>', text: 'Visit a meeting as our guest, meet the members and see how structured networking works.' }
    ],
    features: [
      { icon: 'calendar', title: 'Meets every 15 days', text: 'Structured chapter meetings' },
      { icon: 'refresh', title: 'Referral-driven growth', text: 'Members pass business to each other' },
      { icon: 'globe', title: 'Part of LVB India', text: 'A network across 95+ cities' }
    ],
    categoryIcons: { 'Healthcare': 'heartPulse', 'Design & Creative': 'palette', 'Technology': 'code', 'Trade & Supply': 'box', 'Energy': 'sun', 'Finance': 'rupee', 'Leadership': 'award' },
    stats: [
      { n: 95, suf: '+', label: 'Cities across India', icon: 'globe' },
      { n: 6710, suf: '+', label: 'LVB members nationwide', icon: 'users' },
      { n: 200, suf: '+', label: 'Entrepreneurs in LVB Vadodara', icon: 'building' },
      { n: 4, suf: '+', label: 'Years of LVB Pluto', icon: 'award' }
    ],
    values: [
      { label: 'Integrity', icon: 'shield' },
      { label: 'Trust', icon: 'handshake' },
      { label: 'Respect', icon: 'heart' },
      { label: 'Growth through contribution', icon: 'sprout' }
    ],
    steps: [
      { icon: 'calendar', title: 'Meet every 15 days', short: 'Regular chapter meetings',
        desc: 'Every 15 days the chapter meets in person. Each member introduces their business and shares the kind of work they are looking for.',
        points: ['Short business introduction by every member', 'Share the referral you are looking for', 'Welcome visitors and new members'] },
      { icon: 'refresh', title: 'Give and ask referrals', short: 'Business passed between members',
        desc: 'Members pass genuine business references to one another, so every member has a group of people recommending their work.',
        points: ['Pass references from your own network', 'Post your ask and give on the chapter group or LVB app', 'Follow up so every referral turns into business'] },
      { icon: 'link', title: 'Build one-to-one trust', short: 'Know each other\u2019s business',
        desc: 'Between meetings, members meet individually to understand each other\u2019s work. Referrals are made with confidence when you know the business well.',
        points: ['Meet members one-to-one', 'Understand their services and ideal customers', 'Recommend with confidence'] },
      { icon: 'globe', title: 'Connect across cities', short: 'The LVB network beyond Vadodara',
        desc: 'LVB Pluto is part of a national network. Members connect with chapters in other cities through online sessions, the LVB app and large events.',
        points: ['Inter-city networking sessions on Zoom', 'Conclaves and events such as Mega V2V', 'Category-wise search of members in the LVB app'] },
      { icon: 'trend', title: 'Learn and lead', short: 'Training, webinars, leadership',
        desc: 'Members grow personally as well as professionally through LVB learning programmes and by taking up roles in the chapter.',
        points: ['Monthly business webinars', 'Onboarding training for new members', 'Opportunities to take a leadership role'] }
    ],
    messages: [
      { key: 'exec', tab: 'Executive Directors', people: [101, 102], title: 'Executive Directors\u2019 message',
        paragraphs: [
          'At LVB Vadodara, we\u2019re more than a networking group, we\u2019re a dynamic community of 200+ entrepreneurs committed to empowering local businesses through meaningful connections, structured collaboration and trusted referrals.',
          'As part of the 1,000+ strong national LVB network, we take pride in building an ecosystem where startups, solo-preneurs and seasoned professionals grow together. Our biweekly meetings, workshops and leadership forums are designed to create real opportunities, inspire innovation and foster strategic alliances.',
          'Guided by our core values \u2014 Integrity, Trust, Respect and Growth through Contribution \u2014 we aim to position Vadodara as a benchmark of entrepreneurial synergy in India.',
          'Join us in co-creating a future where every local voice contributes to national progress. Together, let\u2019s grow with purpose and lead with impact.'
        ],
        sign: 'Thank you', signRole: 'Executive Directors, LVB Vadodara' },
      { key: 'support', tab: 'Support Director', people: [103], title: 'Director\u2019s message',
        paragraphs: [
          'Dear Members and Esteemed Visitors, welcome to our LVB Pluto business networking chapter, a thriving community built on trust, collaboration and shared success. In today\u2019s fast-moving world, one truth stands tall:',
          '!Your network is your net worth.',
          'Here, we don\u2019t just exchange cards, we build relationships that grow businesses and transform lives.',
          'Every handshake, every referral and every conversation is a step toward mutual growth. As Director, I encourage each of you to actively participate, support one another and generously share your expertise. Together, let\u2019s create an ecosystem where businesses don\u2019t just survive, they thrive through connection.',
          'Let\u2019s grow forward together!'
        ],
        sign: 'Warm regards, Devang Patel', signRole: 'Support Director, LVB Pluto' }
    ],
    events: [
      { day: '23', mon: 'Mar 2026', title: 'Biz Sports 3', loc: 'Vadodara Sports Arena, Gujarat', img: E + '1770641466_6989d83ad844b.jpg', href: 'https://lvbpluto.com/event/2', desc: 'A sports championship designed for entrepreneurs and business leaders.' },
      { day: '17', mon: 'Jan 2026', title: 'Mega V2V Conclave Vadodara', loc: 'Reva Grand Party Lawn, Sevasi Rd', img: E + '1770631376_6989b0d0974c6.png', href: 'https://lvbpluto.com/event/1', desc: 'A gathering of industry leaders, innovators and members from across the LVB network.' },
      { day: '16', mon: 'Jul 2025', title: 'Mega Visitor Day', loc: 'Grand Mercure, Sayajigunj', img: E + '1770640766_6989d57ed82de.jpg', href: 'https://lvbpluto.com/event/3', desc: 'An open day for visitors to experience a chapter meeting and meet members.' }
    ]
  };
})();
