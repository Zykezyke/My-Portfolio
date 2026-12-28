/* Approved facts only. Source: PROJECT_INSTRUCTIONS.md section 2. */

export const profile = {
  name: 'Zyke R. Victoria',
  email: 'victoriazyke@gmail.com',
  github: 'https://github.com/Zykezyke',
  linkedin: 'https://www.linkedin.com/in/zyke-victoria/',
  /** In public/. This copy leaves out the phone number, and has to stay that way. */
  resume: '/zyke-victoria-resume.pdf',
  location: 'Quezon City, Philippines',
}

export const site = {
  name: 'This website',
  year: '2026',
  role: 'Direction, design decisions and testing',
  summary:
    'A portfolio, a blog with a private editor and a browser game with a leaderboard, in one codebase. I set the requirements, decided the design, tested the changes and approved what went live. Claude, Anthropic’s AI, wrote the code.',
  highlights: [
    'Changes go live only after automated tests pass, and the score server is updated before the site.',
    'The leaderboard replays each run on the server instead of trusting the score a browser sends.',
    'Drafts and private files are protected by database rules, with tests for who can read what.',
  ],
  tech: ['React', 'TypeScript', 'Supabase (PostgreSQL)', 'Cloudflare Pages', 'Playwright', 'GitHub Actions'],
  github: 'https://github.com/Zykezyke/My-Portfolio',
  post: '/blog/how-a-change-reaches-this-site',
}

export const formfix = {
  name: 'FormFix',
  year: '2024',
  role: 'Project manager and developer',
  fullTitle:
    'FormFix: A Web and Mobile-Based Exercise Monitoring and Form Corrector Application Using Image Detection',
  summary:
    'An Android fitness app that watches you exercise through the camera, counts your repetitions, and tells you on screen and out loud how your form is doing. My team of four built it on RepDetect, an open-source workout app.',
  contributions: [
    'Adapted RepDetect’s pose recognition and repetition counting, which use Google’s ML Kit, to our exercises, and added a live form score to each of them.',
    'Worked on the parts our team added: saving workouts to Firebase, the weekly planner, the journal and the progress charts.',
    'Coordinated with the course coordinator, technical adviser, panelists and validators, and helped set the team’s goals and decisions.',
    'Refined features, prepared the documentation, and deployed the app and its promotional website.',
  ],
  tech: [
    'Android',
    'Kotlin',
    'Java',
    'ML Kit pose detection (built on BlazePose, as in MediaPipe)',
    'OpenCV for movement data',
    'Firebase Authentication',
    'Firebase Realtime Database',
  ],
  basedOn: 'https://github.com/giaongo/RepDetect',
  github: 'https://github.com/Zykezyke/PoseExercise',
}

export const otherProjects = [
  {
    name: 'Selene Printing Studio website',
    year: '2023–2024',
    role: 'Project developer and QA tester',
    summary:
      'A website for a printing studio, with customer accounts, an admin area and messaging. Built for the Software Engineering course at the University of Santo Tomas. I worked on development and tested the site.',
    tech: ['C#', 'ASP.NET Core', 'Entity Framework Core', 'PostgreSQL'],
    github: 'https://github.com/Zykezyke/Selene_Website-main',
  },
]

export const skillGroups = [
  {
    name: 'Web development',
    skills: ['HTML', 'CSS', 'JavaScript', 'PHP', 'React', 'Node.js', 'ASP.NET Core', 'PostgreSQL'],
    note: 'I used React for UI/UX work during my internship at CloudSwyft.',
  },
  {
    name: 'Software development',
    skills: ['Python', 'Java', 'Kotlin', 'C#', 'Object-oriented programming', 'Git', 'Agile'],
    note: 'I managed and helped develop FormFix, an Android application, as my capstone.',
  },
  {
    name: 'Design and quality',
    skills: ['UI/UX', 'Figma', 'QA and testing', 'Technical documentation'],
    note: 'I designed for CloudSwyft, and tested the Selene website.',
  },
  {
    name: 'Security and enterprise',
    skills: ['SAP Security (foundational)', 'Enterprise technology exposure'],
    note: 'This is the area I’m growing in now, through my role and training at Accenture.',
  },
]

export const milestones = [
  {
    period: 'May 2026 to present',
    title: 'Security Managed Services Associate',
    place: 'Accenture, Taguig',
    body: 'I work in managed security services and keep building my foundation through structured training.',
    training: [
      {
        name: 'ATCP Cybersecurity University foundational training',
        detail:
          'A 15-day bootcamp from June 10 to July 2, 2026. It covered SOC and incident response, digital forensics, threat hunting and intelligence, vulnerability management, penetration testing, GRC, IAM, Microsoft and cloud security, SAP, IT service management, and cyber AI.',
      },
      { name: 'SAP Security foundational training', detail: 'Completed.' },
      { name: 'Agentic AI training and certifications', detail: 'Completed levels 1 to 4.' },
    ],
  },
  {
    period: 'February to May 2025',
    title: 'UI/UX Developer and IT Course Development Intern',
    place: 'CloudSwyft Global Systems, Ltd., Makati',
    body: 'I developed UI/UX work using React and Figma, and contributed to IT course development modules.',
  },
  {
    period: '2021 to 2025',
    title: 'BS Information Technology, Cum Laude',
    place: 'University of Santo Tomas, College of Information and Computing Sciences',
    body: 'My capstone project was FormFix, which I managed and helped develop.',
  },
]

export const disclaimer =
  'This is an unofficial, non-commercial personal portfolio and fan-inspired project referencing Kagurabachi by Takeru Hokazono. Kagurabachi and its associated characters, terminology, and fictional concepts belong to their respective rights holders. This website is independently created and is not affiliated with, sponsored by, or endorsed by the author or publisher. All original website artwork, code, animations, and interface designs are independently created.'
