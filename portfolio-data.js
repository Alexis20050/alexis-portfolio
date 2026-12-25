/* ALEXIS / PORTFOLIO DATA — Unified structured registry for Essential Space,
   cross-app context (Skills <-> Projects), and smart recruiter answers. */
'use strict';

(() => {
  const PortfolioData = {
    profile: {
      name: 'Alexis Genille S. Palicte',
      shortName: 'Alexis Palicte',
      role: '3rd-Year BSIT Student & Aspiring Web Developer',
      university: 'University of Mindanao',
      location: 'Davao City, Philippines',
      coordinates: '07.07° N, 125.61° E',
      timezone: 'Asia/Manila',
      timezoneLabel: 'PHT',
      email: 'a.palicte.558276@umindanao.edu.ph',
      githubHandle: 'Alexis20050',
      githubUrl: 'https://github.com/Alexis20050',
      linkedinUrl: 'https://www.linkedin.com/in/alexis-genille-palicte-8194b232a',
      facebookUrl: 'https://www.facebook.com/kyrie.strong.3',
      availability: 'Open to internships (OJT), junior web roles, and collaborative projects.',
      summary: '3rd-year BSIT student at the University of Mindanao in Davao City building functional, user-friendly web, desktop, and cross-platform software with Laravel, Flutter/Dart, Python/PyQt, and vanilla web technologies.'
    },

    skills: [
      {
        id: 'laravel',
        name: 'Laravel',
        category: 'Web applications',
        summary: 'MVC architecture, relational database integration, role-based authentication, and full-stack workflows.',
        projectIndices: [1, 0],
        keywords: ['laravel', 'php', 'mvc', 'backend', 'full-stack', 'fullstack', 'mysql', 'database', 'auth']
      },
      {
        id: 'flutter',
        name: 'Flutter / Dart',
        category: 'Cross-platform',
        summary: 'Cross-platform mobile and multi-device interfaces using Dart and reusable UI widgets.',
        projectIndices: [],
        keywords: ['flutter', 'dart', 'mobile', 'android', 'ios', 'app', 'cross-platform']
      },
      {
        id: 'html',
        name: 'HTML',
        category: 'Structure',
        summary: 'Semantic, accessible, standards-compliant markup with strong keyboard and screen-reader ergonomics.',
        projectIndices: [3, 0, 1],
        keywords: ['html', 'html5', 'semantic', 'accessibility', 'a11y', 'frontend', 'web']
      },
      {
        id: 'css',
        name: 'CSS',
        category: 'Design',
        summary: 'Responsive grid/flex architectures, design tokens, dark/light theming, and Nothing OS–inspired interfaces.',
        projectIndices: [3, 0, 1],
        keywords: ['css', 'css3', 'design', 'ui', 'ux', 'responsive', 'styling', 'frontend', 'nothing']
      },
      {
        id: 'java',
        name: 'Java',
        category: 'Applications',
        summary: 'Object-oriented architecture, data structures, and desktop application engineering.',
        projectIndices: [],
        keywords: ['java', 'oop', 'object-oriented', 'desktop']
      },
      {
        id: 'networking',
        name: 'Networking',
        category: 'Foundations',
        summary: 'Core networking concepts, routing/switching fundamentals, configuration, and security basics.',
        projectIndices: [],
        keywords: ['network', 'networking', 'tcp', 'ip', 'security', 'cisco', 'infrastructure']
      },
      {
        id: 'python',
        name: 'Python / PyQt',
        category: 'Desktop & scripting',
        summary: 'Desktop GUI software, inventory/POS tooling, database connectivity, and automation scripting.',
        projectIndices: [2],
        keywords: ['python', 'pyqt', 'qt', 'desktop', 'pos', 'inventory', 'scripting', 'mysql']
      }
    ],

    projects: [
      {
        index: 0,
        id: 'veritas-core',
        label: 'Veritas Core',
        title: 'Veritas Core — College Demo',
        category: 'web',
        eyebrow: '01 / Latest project',
        year: '2026',
        role: 'Web Developer',
        status: 'LIVE DEMO',
        stack: ['Web Application', 'College Demo', 'Frontend', 'Hosted'],
        demoUrl: 'https://veritas-core-college-demo.onrender.com/',
        summary: 'Hosted college demo web application built to test real-world academic workflows and responsive web delivery.',
        highlights: [
          'Deployed live on Render as an interactive college demonstration.',
          'Focused on clean navigation, fast load behavior, and clear interface hierarchy.',
          'Built to translate academic system requirements into a usable browser experience.'
        ],
        keywords: ['veritas', 'core', 'college', 'demo', 'latest', 'web', 'render']
      },
      {
        index: 1,
        id: 'dormihub',
        label: 'DormiHub',
        title: 'DormiHub – Dormitory Management System',
        category: 'web',
        eyebrow: '02 / Featured project',
        year: '2026',
        role: 'Full-Stack Developer',
        status: 'LIVE DEMO',
        stack: ['Laravel', 'Full-Stack', 'MySQL', 'MVC'],
        demoUrl: 'https://dormihub.onrender.com/',
        summary: 'Full-stack Laravel platform for dormitory room tracking, resident applications, occupancy analytics, and maintenance requests with role-based dashboards.',
        highlights: [
          'Role-based dashboards tailored for admins, staff, and dormitory residents.',
          'Real-time room occupancy metrics, pricing visibility, and application workflows.',
          'Structured Laravel MVC backend backed by relational MySQL storage.'
        ],
        keywords: ['dormihub', 'dorm', 'dormitory', 'laravel', 'mysql', 'mvc', 'featured', 'full-stack', 'dashboard', 'web']
      },
      {
        index: 2,
        id: 'pos-system',
        label: 'POS System',
        title: 'POS Computer Parts and Services System',
        category: 'desktop',
        eyebrow: '03 / Academic System',
        year: '2025',
        role: 'Desktop Developer',
        status: 'ARCHIVE',
        stack: ['Python', 'PyQt', 'MySQL', 'Inventory'],
        demoUrl: null,
        summary: 'Desktop Point of Sale software built in Python and PyQt for managing computer hardware inventory, checkout transactions, customer records, and repair/service tracking.',
        highlights: [
          'Combined parts inventory control with service/repair ticket tracking in one GUI.',
          'Database-backed sales logging and real-time reporting views.',
          'Keyboard-friendly desktop workflow designed for counter transactions.'
        ],
        keywords: ['pos', 'point of sale', 'python', 'pyqt', 'desktop', 'inventory', 'computer', 'hardware', 'mysql']
      },
      {
        index: 3,
        id: 'portfolio-website',
        label: 'Portfolio',
        title: 'Personal Portfolio Website',
        category: 'web',
        eyebrow: '04 / Portfolio System',
        year: '2026',
        role: 'Design & Engineering',
        status: 'ACTIVE OS',
        stack: ['HTML', 'CSS', 'JavaScript', 'Nothing OS'],
        demoUrl: null,
        summary: 'Zero-dependency Nothing OS–inspired single-page portfolio featuring a draggable window manager, Glyph Matrix LED display, Essential Space smart search, and built-in dot-matrix arcade.',
        highlights: [
          'Zero runtime frameworks: pure HTML5, CSS3 tokens, and modular vanilla JavaScript.',
          'Accessible window lifecycle with keyboard movement, snapping, focus return, and mobile overlay.',
          'Interactive Glyph Matrix LED canvas, optional Web Audio acoustics, and automated browser tests.'
        ],
        keywords: ['portfolio', 'nothing', 'nothing os', 'glyph', 'essential', 'html', 'css', 'javascript', 'spa', 'window']
      }
    ],

    contactIntents: [
      {
        id: 'ojt',
        label: 'Internship / OJT',
        subject: 'Internship / OJT Inquiry — Alexis Palicte',
        body: 'Hi Alexis,\n\nI saw your portfolio and would like to connect regarding an internship / OJT opportunity.\n\nBest regards,'
      },
      {
        id: 'collab',
        label: 'Project Collab',
        subject: 'Project Collaboration — Alexis Palicte',
        body: 'Hi Alexis,\n\nI have a web or software project idea I would love to discuss with you.\n\nBest regards,'
      },
      {
        id: 'hello',
        label: 'General Hello',
        subject: 'Hello from your portfolio!',
        body: 'Hi Alexis,\n\nJust explored your Nothing OS portfolio and wanted to say hello.\n\nBest regards,'
      }
    ],

    qa: [
      {
        id: 'who',
        title: 'Profile Brief',
        triggers: ['who', 'alexis', 'about', 'bio', 'student', 'university', 'mindanao', 'davao', 'background', 'education'],
        answer: 'Alexis Genille S. Palicte is a 3rd-year BSIT student at the University of Mindanao (Davao City, PH) focused on web development, full-stack systems, and thoughtful UI engineering.',
        actions: [
          { label: 'Open About', type: 'app', value: 'about' },
          { label: 'Print Spec Sheet', type: 'command', value: 'print-spec' }
        ]
      },
      {
        id: 'availability',
        title: 'Availability & Roles',
        triggers: ['available', 'hire', 'hiring', 'ojt', 'intern', 'internship', 'work', 'job', 'freelance', 'collab', 'collaborate', 'resume', 'cv'],
        answer: 'Yes — Alexis is open to OJT/internship placements, junior web developer opportunities, and collaborative software projects. Based in Davao City (UTC+8, PHT) and comfortable working async or remotely.',
        actions: [
          { label: 'Open Contact', type: 'app', value: 'contact' },
          { label: 'Copy Email', type: 'command', value: 'copy-email' },
          { label: 'Print Spec Sheet', type: 'command', value: 'print-spec' }
        ]
      },
      {
        id: 'stack',
        title: 'Technical Stack',
        triggers: ['stack', 'skill', 'skills', 'tech', 'technologies', 'language', 'languages', 'framework', 'know', 'tools', 'use'],
        answer: 'Core toolkit includes Laravel (MVC & MySQL), Flutter / Dart, HTML5, CSS3, Vanilla JavaScript, Python / PyQt, Java, and Networking fundamentals.',
        actions: [
          { label: 'Open Skills', type: 'app', value: 'skills' },
          { label: 'Explore Projects', type: 'app', value: 'projects' }
        ]
      },
      {
        id: 'best-project',
        title: 'Featured Engineering Work',
        triggers: ['best', 'featured', 'project', 'projects', 'built', 'work', 'demo', 'live', 'dormihub', 'veritas'],
        answer: 'Highlights include DormiHub (a full-stack Laravel + MySQL dormitory management platform with role-based dashboards) and Veritas Core (live hosted college demo), plus a Python/PyQt POS system and this Nothing OS portfolio.',
        actions: [
          { label: 'Open DormiHub', type: 'project', value: 1 },
          { label: 'Open Veritas Core', type: 'project', value: 0 },
          { label: 'All Projects', type: 'app', value: 'projects' }
        ]
      },
      {
        id: 'contact',
        title: 'Direct Transmission Channels',
        triggers: ['contact', 'email', 'mail', 'reach', 'message', 'linkedin', 'github', 'social', 'facebook', 'talk'],
        answer: 'Reach Alexis directly at a.palicte.558276@umindanao.edu.ph, via LinkedIn, or browse code on GitHub (@Alexis20050).',
        actions: [
          { label: 'Copy Email', type: 'command', value: 'copy-email' },
          { label: 'Copy GitHub', type: 'command', value: 'copy-github' },
          { label: 'Open Contact', type: 'app', value: 'contact' }
        ]
      },
      {
        id: 'games',
        title: 'Nothing OS Arcade (04)',
        triggers: ['game', 'games', 'play', 'snake', 'rock', 'paper', 'scissors', 'rps', 'arcade', 'memory', 'reflex', 'reaction', 'simon', 'fun', 'bored'],
        answer: 'Take a break with 4 built-in monochrome games: Rock Paper Scissors, 20×20 Dot-Matrix Snake, 3×3 Glyph Memory, and the Signal Reflex millisecond reaction timer.',
        actions: [
          { label: 'Play Snake', type: 'command', value: 'open-snake' },
          { label: 'Glyph Memory', type: 'command', value: 'open-memory' },
          { label: 'Signal Reflex', type: 'command', value: 'open-reflex' },
          { label: 'Play RPS', type: 'app', value: 'game' }
        ]
      }
    ]
  };

  window.PortfolioData = PortfolioData;
})();
