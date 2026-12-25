import type { Education, Employer, Profile, SkillGroup } from './types.ts';

export const profile: Profile = {
  name: 'Saif Alushi',
  role: 'Software Engineer',
  employer: 'Pampered Chef',
  location: 'Chicago',
  intro:
    'At Pampered Chef I build the cart, checkout, subscription and product systems, and cut API response times by more than 53%. In my own time I build real-time browser apps.',
  description:
    'Saif Alushi is a full-stack software engineer in Chicago. He works on cart, checkout and subscriptions at Pampered Chef, and builds real-time browser apps with TypeScript, WebSockets and WebRTC.',
  about: [
    'I started by teaching myself C++ from a friend’s old college textbook, right before I began college myself. The first thing I built was a snake game.',
    'From there I studied for an associate degree and worked in sales. At Uber for Business I noticed that I looked forward to the end of the day, because that was when I went home to build web apps. So I quit and finished my studies in software engineering at General Assembly.',
    'I joined Pampered Chef in 2022 as a junior engineer and was promoted in 2025. In my own time I build things to use with the people I know: a game night, a cinema room, a film journal. I also really like chess.',
  ],
  email: 'alushisaif@gmail.com',
  resume: '/resume.pdf',
  github: 'https://github.com/saifalushi1',
  linkedin: 'https://www.linkedin.com/in/saif-alushi/',
};

export const employers: Employer[] = [
  {
    name: 'Pampered Chef',
    location: 'Addison, Illinois',
    roles: [
      {
        title: 'Software Engineer',
        start: '2025-03',
        points: [
          'Promoted for contributions and leadership. I continue to own full-stack work on the cart, checkout, subscription and product systems.',
          'Designed and deployed a machine learning model that recommends products, so that customers discover more of the range.',
          'Reduced pre-production bugs by 27% by improving the QA workflow and test coverage.',
          'Mentored two junior engineers through onboarding, code review and best practices.',
        ],
      },
      {
        title: 'Junior Software Engineer',
        start: '2022-07',
        end: '2025-03',
        points: [
          'Researched API performance problems and cut response times by more than 53% with an async queue.',
          'Built features and services in TypeScript with Node.js, Express, RxJS, React, Angular, MongoDB and Kafka, across a set of microservices.',
          'Wrote the nightly subscription batch jobs that run on AWS Lambda and SQS.',
          'Worked test-first with domain-driven design, and deployed through Jenkins to AWS ECS.',
        ],
      },
    ],
  },
  {
    name: 'FDM Group',
    location: 'Chicago',
    roles: [
      {
        title: 'Software Consultant',
        start: '2022-04',
        end: '2022-07',
        summary: 'Full-stack consultant on a project for a financial services company in New York.',
        points: [
          'Moved an internal tool from Java 8 to Java 11.',
          'Wrote API endpoints in Python with Django and deployed them on AWS ECS.',
          'Took 30 seconds off the build with cached modules and multi-stage builds.',
        ],
      },
    ],
  },
  {
    name: 'Uber',
    location: 'Chicago',
    beforeSoftware: true,
    roles: [
      {
        title: 'SMB Consultant, Uber for Business',
        start: '2021-08',
        end: '2022-01',
        points: [
          'Led six account executives and raised team revenue by 23% over two quarters.',
          'Ran two pilots that grew Uber’s share of the business market by 3%.',
        ],
      },
    ],
  },
  {
    name: 'SwHaus',
    location: 'Chicago',
    beforeSoftware: true,
    roles: [
      {
        title: 'Senior Account Executive',
        start: '2020-09',
        end: '2021-08',
        points: [
          'Managed four sales representatives at an early start-up and brought in more than $1M in revenue.',
          'Used company data to aim the go-to-market plan at the right customers.',
        ],
      },
    ],
  },
];

export const education: Education[] = [
  {
    school: 'General Assembly',
    credential: 'Software Engineering Immersive',
    location: 'Chicago',
  },
  {
    school: 'Moraine Valley Community College',
    credential: 'Associate of Science',
    location: 'Palos Hills, Illinois',
  },
];

export const skillGroups: SkillGroup[] = [
  { label: 'Languages', skills: ['TypeScript', 'JavaScript', 'Python', 'Java', 'SQL'] },
  { label: 'Front end', skills: ['React', 'Redux', 'Angular', 'RxJS', 'Three.js'] },
  {
    label: 'Back end',
    skills: ['Node.js', 'Express', 'Django', 'Kafka', 'MongoDB', 'Postgres', 'WebSockets', 'WebRTC', 'Swagger'],
  },
  {
    label: 'Cloud and operations',
    skills: ['AWS Lambda', 'SQS', 'ECS', 'EC2', 'S3', 'CloudFormation', 'Jenkins', 'OpenTelemetry', 'Splunk', 'Dynatrace'],
  },
  { label: 'Testing', skills: ['Mocha', 'Chai', 'Sinon', 'Jest'] },
  { label: 'Spoken', skills: ['English', 'Arabic'] },
];
