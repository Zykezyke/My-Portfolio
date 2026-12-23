/* Approved facts only. Source: PROJECT_INSTRUCTIONS.md section 2. */

export const profile = {
  name: 'Zyke R. Victoria',
  email: 'victoriazyke@gmail.com',
  github: 'https://github.com/Zykezyke',
  location: 'Quezon City, Philippines',
}

export const formfix = {
  name: 'FormFix',
  year: '2024',
  role: 'Project manager and developer',
  fullTitle:
    'FormFix: A Web and Mobile-Based Exercise Monitoring and Form Corrector Application Using Image Detection',
  summary:
    'An Android fitness app that watches you exercise through the camera, counts your repetitions, and tells you on screen and out loud how your form is doing.',
  contributions: [
    'Implemented the core pose recognition, repetition counting and form estimation.',
    'Coordinated with the course coordinator, technical adviser, panelists and validators, and helped set the team’s goals and decisions.',
    'Refined features, prepared the documentation, and deployed the app and its promotional website.',
  ],
  tech: ['Android', 'MediaPipe', 'OpenCV', 'Firebase Authentication', 'Firebase Realtime Database'],
  github: 'https://github.com/Zykezyke/PoseExercise',
}

export const otherProjects = [
  {
    name: 'Selene Printing Studio website',
    year: '2023–2024',
    role: 'Project developer and QA tester',
    summary:
      'A website for a printing studio, built for the Software Engineering course at the University of Santo Tomas. I worked on development and tested the site.',
    github: 'https://github.com/Zykezyke/Selene_Website-main',
  },
  {
    name: 'Save Sierra Madre website',
    year: '2023',
    role: 'UI/UX designer',
    summary:
      'A project for the College of Information and Computing Sciences at the University of Santo Tomas. I designed the interface and user experience.',
  },
]

export const skillGroups = [
  {
    name: 'Web development',
    skills: ['HTML', 'CSS', 'JavaScript', 'PHP', 'React', 'Node.js'],
    note: 'I used React for UI/UX work during my internship at CloudSwyft.',
  },
  {
    name: 'Software development',
    skills: ['Python', 'Java', 'C#', 'Object-oriented programming', 'Git', 'Agile'],
    note: 'I managed and helped develop FormFix, an Android application, as my capstone.',
  },
  {
    name: 'Design and quality',
    skills: ['UI/UX', 'Figma', 'QA and testing', 'Technical documentation'],
    note: 'I designed for CloudSwyft and Save Sierra Madre, and tested the Selene website.',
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
