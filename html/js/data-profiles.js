/* =========================================================
   LVB Pluto — extended member profiles (member.html only)
   SAMPLE CONTENT: replace with each member's real details.
   Any section left empty or missing is hidden on the profile.
     services:     [{ icon, title, text }]
     gives / asks: ['...']
     products:     [{ title, img }]   img: 'assets/members/xyz.jpg' ('' shows a branded tile)
     videos:       [{ title, youtube }] youtube: video ID, e.g. 'dQw4w9WgXcQ'
     testimonials: [{ from: memberId } or { name, business }, text ]
   ========================================================= */
(function () {
  var X = {
    21: {
      services: [
        { icon: 'heart', title: 'Consultation', text: 'OPD consultation across specialities with experienced doctors.' },
        { icon: 'search', title: 'Diagnostics', text: 'Pathology, imaging and preventive health check-up packages.' },
        { icon: 'building', title: 'In-patient care', text: 'Admission, surgery and round-the-clock nursing care.' },
        { icon: 'users', title: 'Corporate health', text: 'Employee health check-ups and tie-ups for companies.' }
      ],
      gives: ['Priority appointments for LVB members and their families', 'Health talks for member companies and societies', 'Guidance on choosing the right specialist'],
      asks: ['HR heads of companies with 50+ employees', 'Housing societies planning health camps', 'Insurance advisors and TPA contacts'],
      products: [{ title: 'Executive health check-up', img: '' }, { title: 'Family wellness package', img: '' }, { title: 'Corporate health camp', img: '' }],
      videos: [{ title: 'A walk through Luxor Hospital', youtube: '' }],
      testimonials: [
        { from: 1, text: 'Referred a patient for an urgent admission. The team handled everything smoothly and kept the family informed.' },
        { from: 6, text: 'Our company health camp was well organised and on time. Employees appreciated the care.' }
      ]
    },
    1: {
      services: [
        { icon: 'sprout', title: 'General dentistry', text: 'Check-ups, cleaning, fillings and root canal treatment.' },
        { icon: 'star', title: 'Cosmetic dentistry', text: 'Smile design, whitening and veneers.' },
        { icon: 'target', title: 'Aligners & braces', text: 'Teeth straightening for children and adults.' }
      ],
      gives: ['Free dental check-up for referred families', 'Dental awareness sessions at schools and offices'],
      asks: ['Schools and pre-schools', 'Corporate HR teams', 'Wedding planners (pre-wedding smile makeovers)'],
      products: [{ title: 'Smile makeover', img: '' }, { title: 'Clear aligners', img: '' }],
      testimonials: [{ from: 21, text: 'Professional, gentle and very clear about treatment and costs. Highly recommended.' }]
    },
    13: {
      services: [
        { icon: 'star', title: 'Skin & aesthetics', text: 'Skin, hair and aesthetic treatments.' },
        { icon: 'sprout', title: 'Homoeopathy', text: 'Constitutional homoeopathic treatment for chronic conditions.' }
      ],
      gives: ['Skin and wellness consultation for members', 'Talks on lifestyle and skin care'],
      asks: ['Salons and beauty studios', 'Gyms and wellness centres'],
      testimonials: [{ from: 1, text: 'Thoughtful and patient approach. My referral was very happy with the results.' }]
    },
    2: {
      services: [
        { icon: 'building', title: 'Interior design', text: 'Homes, offices and retail spaces from concept to execution.' },
        { icon: 'star', title: 'Brand spaces', text: 'Showrooms and experience centres that reflect your brand.' },
        { icon: 'grid', title: '3D visualisation', text: 'Realistic renders before work begins on site.' }
      ],
      gives: ['Design consultation for members planning a new office', 'Contacts of trusted contractors and vendors'],
      asks: ['Builders and real-estate developers', 'Businesses opening a new showroom or office', 'Architects looking for an execution partner'],
      products: [{ title: 'Office interior', img: '' }, { title: 'Retail showroom', img: '' }, { title: 'Residence', img: '' }, { title: 'Café interior', img: '' }],
      videos: [{ title: 'Studio walkthrough', youtube: '' }],
      testimonials: [{ from: 3, text: 'Redesigned our office in record time. Clean, functional and exactly what we needed.' }]
    },
    3: {
      services: [
        { icon: 'link', title: 'Networking', text: 'Structured cabling, Wi-Fi and network setup for offices and campuses.' },
        { icon: 'grid', title: 'IT hardware', text: 'Laptops, servers, firewalls and CCTV supply.' },
        { icon: 'refresh', title: 'AMC & support', text: 'Annual maintenance and on-call IT support.' }
      ],
      gives: ['Free IT audit for member offices', 'Advice on network security'],
      asks: ['Schools and colleges', 'Factories in GIDC areas', 'Hospitals and clinics'],
      products: [{ title: 'Campus Wi-Fi', img: '' }, { title: 'Server room setup', img: '' }, { title: 'CCTV systems', img: '' }],
      testimonials: [{ from: 2, text: 'Reliable team. Our studio network has run without issues since the setup.' }]
    },
    4: {
      services: [
        { icon: 'star', title: 'Branding', text: 'Logos, brand identity and guidelines.' },
        { icon: 'image', title: 'Print & packaging', text: 'Brochures, catalogues and packaging design.' },
        { icon: 'calendar', title: 'Event branding', text: 'Stage, standees and promotional material.' }
      ],
      gives: ['Brand review for members', 'Printing vendor contacts'],
      asks: ['Startups launching a new brand', 'Event organisers', 'Manufacturers needing packaging'],
      products: [{ title: 'Brand identity', img: '' }, { title: 'Packaging', img: '' }]
    },
    5: {
      services: [{ icon: 'briefcase', title: 'Business supply', text: 'Dependable supply of materials for local businesses.' }],
      gives: ['Supplier contacts across Vadodara'],
      asks: ['Purchase managers at manufacturing units']
    },
    6: {
      services: [
        { icon: 'sprout', title: 'Rooftop solar', text: 'Solar systems for homes with subsidy guidance.' },
        { icon: 'building', title: 'Commercial solar', text: 'On-grid systems for factories and commercial buildings.' },
        { icon: 'refresh', title: 'Maintenance', text: 'Cleaning and performance monitoring.' }
      ],
      gives: ['Free site survey for members', 'Help with solar subsidy paperwork'],
      asks: ['Housing society committees', 'Factory owners with high electricity bills', 'Builders of new projects'],
      products: [{ title: 'Residential rooftop', img: '' }, { title: 'Industrial plant', img: '' }, { title: 'Society installation', img: '' }],
      videos: [{ title: 'How rooftop solar works', youtube: '' }],
      testimonials: [{ from: 7, text: 'Our electricity bill dropped noticeably after installation. Smooth process from survey to commissioning.' }]
    },
    7: {
      services: [
        { icon: 'trend', title: 'Mutual funds', text: 'Goal-based investment planning and SIPs.' },
        { icon: 'target', title: 'Financial planning', text: 'Retirement, education and family planning.' },
        { icon: 'award', title: 'Insurance', text: 'Life and health insurance advice.' }
      ],
      gives: ['Free portfolio review for members', 'Financial literacy sessions for teams'],
      asks: ['Salaried professionals and business owners', 'Chartered accountants'],
      testimonials: [{ from: 6, text: 'Clear, honest advice. He explained every option before recommending anything.' }]
    },
    8: {
      services: [
        { icon: 'globe', title: 'Websites', text: 'Business websites and e-commerce stores.' },
        { icon: 'instagram', title: 'Social media', text: 'Content and management for Instagram and Facebook.' },
        { icon: 'trend', title: 'Digital marketing', text: 'Google and Meta ads that bring enquiries.' }
      ],
      gives: ['Free website audit for members', 'Tips on Google Business Profile'],
      asks: ['Businesses without a website', 'Clinics, restaurants and retail stores', 'Startups preparing to launch'],
      products: [{ title: 'Business website', img: '' }, { title: 'E-commerce store', img: '' }, { title: 'Social media campaign', img: '' }],
      testimonials: [{ from: 4, text: 'Quick turnaround and good communication. Our new website brings regular enquiries.' }]
    }
  };
  window.LVB.members.concat(window.LVB.directors).forEach(function (m) { m.profile = X[m.id] || {}; });
})();
