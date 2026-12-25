import type { CaseStudy } from '../types.ts';

export const cutToUs: CaseStudy = {
  intro:
    'Search for a film or a show, put it on the watch list, and after watching it both people rate it from 1 to 10 and can write what they thought. A wheel picks something when neither can decide. It is used by two people and is closed to everyone else.',
  facts: [
    { label: 'Runs on', value: 'One Netlify Function in front of everything, with Netlify Blobs for storage' },
    { label: 'Film and show data', value: 'TVmaze, Apple and IMDb, or TMDB when a token is set' },
    { label: 'Local development', value: 'The same request handler behind Express, with a file as storage' },
    { label: 'Source', value: 'Private repository' },
  ],
  sections: [
    {
      id: 'conflicts',
      heading: 'Two people, one list, no database',
      blocks: [
        {
          type: 'text',
          text: 'Netlify Blobs stores values under keys. It needs no setup, and it has no transactions. Keeping the whole list in one value would mean that two people saving at the same moment could erase each other’s review, and neither would notice.',
        },
        {
          type: 'text',
          text: 'Each title is its own record, and each record has a version that changes with every write. The rules are short:',
        },
        {
          type: 'list',
          items: [
            'Adding a title only works if it is not there yet, so adding it twice cannot reset its reviews.',
            'Saving sends the version you were looking at. If somebody else has saved since, the write is refused and the app asks you to refresh.',
            'Deleting replaces the record with a marker instead of removing it. A phone that still shows the old list cannot save the title back into existence.',
          ],
        },
        {
          type: 'shot',
          shot: {
            view: 'review',
            alt: 'A dialog for the sample film Nine Clocks with its poster, a synopsis and two short reviews. Sam gives it 9 out of 10 and Alex gives it 10.',
            caption: 'One record holds the film, both ratings and both reviews. The film and the names are samples.',
          },
        },
        {
          type: 'text',
          text: 'A test sends two edits of the same title at the same time and expects exactly one success and one conflict. Another deletes a title and then replays an old save against it.',
        },
        {
          type: 'text',
          text: 'The browser has the same problem on a smaller scale. The list refreshes every 30 seconds and whenever the tab regains focus, so a slow refresh can arrive after a newer save. Every refresh takes a number, a save moves the count on, and an answer that is no longer the latest is dropped.',
        },
      ],
    },
    {
      id: 'the-gate',
      heading: 'Locking the site, scripts included',
      blocks: [
        {
          type: 'text',
          text: 'Most passcode pages on static hosting are a curtain: the application’s files are public, and a script decides whether to show them. Here the public folder holds little more than a robots file. The built application is packed inside the function, and nothing leaves it before the session has been checked.',
        },
        {
          type: 'list',
          items: [
            'The server stores a salted scrypt hash and compares it in constant time. The passcode is not in the code or in the browser.',
            'A session is a signed cookie that scripts cannot read. It lasts 12 hours and is tied to the site’s address and to the current passcode, so changing the passcode signs everybody out.',
            'Failed logins are counted per address. The counter uses the same versioned writes as the collection, so parallel guesses cannot slip past it.',
            'If the session store cannot be reached, the site stays closed.',
          ],
        },
      ],
    },
    {
      id: 'login-bug',
      heading: 'The login form that rejected everyone',
      blocks: [
        {
          type: 'text',
          text: 'The login endpoint refuses requests that come from another site by comparing the `Origin` header with its own address. The pages also asked browsers to send no referrer at all, which sounded like the private choice. Together they broke the form: under a `no-referrer` policy, browsers send `Origin: null` with a normal form submission, so a correct passcode looked like an attack.',
        },
        {
          type: 'text',
          text: 'The fix is one header value, `same-origin`, which still tells outside sites nothing. A test now checks the policy, submits the form as a browser would, and confirms that `Origin: null` is still refused.',
        },
      ],
    },
    {
      id: 'search',
      heading: 'Search that survives a missing source',
      blocks: [
        {
          type: 'text',
          text: 'No free source covers both films and shows well. A search asks TVmaze for shows and Apple for films at the same time, and falls back to IMDb’s suggestions when Apple returns nothing. If one side fails, the results from the other still appear, with a note about what is missing. Only when both are down does the search report an error.',
        },
        {
          type: 'text',
          text: 'Answers are kept for ten minutes, so typing, deleting and typing again does not ask the same question twice.',
        },
      ],
    },
    {
      id: 'wheel',
      heading: 'A wheel that is fair',
      blocks: [
        {
          type: 'text',
          text: 'Taking a random 32-bit number modulo the number of titles favours the first few slightly. The wheel throws away numbers from the uneven end of the range and draws again, then works out the rotation that lands on the chosen title. The result is decided before the wheel moves.',
        },
        {
          type: 'shot',
          shot: {
            view: 'wheel',
            alt: 'A dialog with a wheel divided into eight film titles. The pointer has stopped at Merrow Ferry, which is shown below it as the pick for tonight.',
            caption: 'The wheel, with sample titles.',
          },
        },
      ],
    },
  ],
};
