import { cueUsIn } from './case-studies/cue-us-in.ts';
import { cutToUs } from './case-studies/cut-to-us.ts';
import { houseRules } from './case-studies/house-rules.ts';
import type { EarlierProject, Project, ProjectWithCaseStudy } from './types.ts';

/** In the order in which both versions show them. */
export const projects: Project[] = [
  {
    slug: 'house-rules',
    name: 'House Rules',
    kind: 'Multiplayer game night',
    year: '2026',
    summary:
      'A self-hosted game night in the browser: 19 games around one 3D table, with live rooms, video calls and shared music.',
    challenge:
      'The server owns every rule and sends each player a different view of the same room, so a hidden hand or a secret role never reaches the wrong browser. Twelve optional chaos rules can move scores, hands and turns in the middle of a game. A policy table decides which of them each game can survive, and the tests check that no card or chip is created or lost.',
    technologies: ['TypeScript', 'Node.js', 'WebSockets', 'WebRTC', 'Three.js', 'Vite'],
    cover: {
      view: 'table',
      alt: 'Six low-poly players around a poker table in a bar. Below them are the shared cards, the pot of 600 chips and the player’s own hand.',
      caption: 'Poker, on the river, with six players.',
    },
    // The default branch on GitHub is an older copy; `master` holds the current game.
    source: { access: 'public', href: 'https://github.com/saifalushi1/House-Rules/tree/master' },
    caseStudy: houseRules,
  },
  {
    slug: 'cut-to-us',
    name: 'Cut to Us',
    kind: 'Shared film journal',
    year: '2026',
    summary:
      'A private film journal for two people: find a title, keep a watch list, then rate and review it together.',
    challenge:
      'Two people edit one list from different devices, on storage that has no transactions. Every title is its own record with a version, a save only succeeds if that version still matches, and a delete leaves a marker so that a stale edit cannot bring the title back. The whole site, its JavaScript included, stays behind a passcode that is checked on the server.',
    technologies: ['TypeScript', 'React', 'Netlify Functions', 'Netlify Blobs', 'Express', 'Vitest'],
    cover: {
      view: 'watchlist',
      alt: 'The Cut to Us watch list: a row of film and show posters with their titles, years and genres.',
      caption: 'The shared watch list. The titles and posters are samples.',
    },
    source: { access: 'private' },
    caseStudy: cutToUs,
  },
  {
    slug: 'cue-us-in',
    name: 'Cue Us In',
    kind: 'Cinema room for two',
    year: '2026',
    summary:
      'A private cinema room for two: one person streams a film or their screen, and both talk over video, voice and chat while it plays.',
    challenge:
      'The film, its sound, a camera and a microphone share one WebRTC connection, and each can be switched on or off without interrupting the others. All four channels are agreed once, and tracks are then swapped inside them. When the network drops, only the host restarts the connection, up to three times, so the two browsers never make competing offers.',
    technologies: ['TypeScript', 'React', 'WebRTC', 'Socket.IO', 'Express', 'Web Audio'],
    cover: {
      view: 'room',
      alt: 'The Cue Us In room: a film of a lighthouse at dusk, with the sound controls and the cameras of both people below it.',
      caption: 'The room during a film. The film and the two people are computer-drawn samples.',
    },
    source: { access: 'public', href: 'https://github.com/saifalushi1/Cue-us-in' },
    caseStudy: cueUsIn,
  },
  {
    slug: 'hollow-elm',
    name: 'Hollow Elm',
    kind: 'Horror investigation',
    year: '2026',
    summary:
      'A first-person horror investigation in the browser: search a farmhouse for a missing woman, and stay out of its owner’s way.',
    challenge:
      'The owner hunts by sound, so the house has to carry sound the way a house does. It is a map of rooms joined by doors, and every noise takes the shortest way to her ear. A closed door swallows part of it, and only the loudest noises pass through a wall, so a door shut in time can hide a footstep. What the player hears is worked out in the same way.',
    technologies: ['TypeScript', 'Three.js', 'Vite'],
    cover: {
      view: 'main',
      alt: 'A clapboard farmhouse at night, seen across a stone wall. The porch light and a few windows are lit, and bare woods stand behind it.',
      caption: 'The farmhouse on the first night. Every shape, surface and sound in the game is made in code.',
    },
    source: { access: 'public', href: 'https://github.com/saifalushi1/Hollow-Elm' },
  },
];

export const projectsWithCaseStudy = projects.filter(
  (project): project is ProjectWithCaseStudy => project.caseStudy !== undefined,
);

export const earlierProjects: EarlierProject[] = [
  {
    name: 'Mack',
    year: '2022',
    summary: 'A Slack-style chat app, built to learn TypeScript, WebSockets and better SQL.',
    technologies: ['TypeScript', 'React', 'Socket.IO', 'Express', 'Postgres'],
    link: { label: 'Code', href: 'https://github.com/saifalushi1/mack' },
  },
  {
    name: 'Tider',
    summary: 'A Reddit-style site, and my capstone project at General Assembly.',
    technologies: ['Next.js', 'Tailwind', 'Django', 'Postgres'],
    link: { label: 'Code', href: 'https://github.com/saifalushi1/tider-frontend' },
  },
  {
    name: 'Grouper',
    summary: 'A calendar app with accounts and saved events, built by a team of two.',
    technologies: ['React', 'React Router', 'Reactstrap'],
    link: { label: 'Code', href: 'https://github.com/saifalushi1/grouper' },
  },
  {
    name: 'Otaku Emporium',
    summary: 'Top-ten lists and detail pages for anime and manga from the Jikan API, plus a random pick.',
    technologies: ['React', 'Jikan API'],
    link: { label: 'Site', href: 'https://otaku-emporium.netlify.app' },
  },
];
