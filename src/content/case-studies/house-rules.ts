import type { CaseStudy } from '../types.ts';

export const houseRules: CaseStudy = {
  intro:
    'One person starts the server on their own computer and sends a link. Everyone else joins from a browser, on a laptop or a phone, and sits down at the same 3D table. There are 19 games to choose from, including poker, Tarneeb, pool, darts, Wordle and Werewolf, and the host can change the rules of each one.',
  facts: [
    { label: 'Runs on', value: 'One Node.js process that holds rooms in memory and serves the built client' },
    { label: 'Room size', value: 'Up to 8 players, plus as many as 32 spectators' },
    { label: 'Runtime dependencies', value: 'Two: `three` and `ws`' },
    { label: 'Tests', value: 'Node’s own test runner, including tests that start the real server and connect to it' },
  ],
  sections: [
    {
      id: 'private-views',
      heading: 'A different view for every player',
      blocks: [
        {
          type: 'text',
          text: 'Cards and secret roles make a game-night server a privacy problem. If the server sends the whole room and trusts the client to hide what it should not show, anyone who opens the browser’s developer tools can read every hand.',
        },
        {
          type: 'text',
          text: 'So the browser never receives it. After each accepted action the server builds a separate view of the room for each connection. Your own hand is in it. Everyone else’s is a number. The deck, poker’s burned cards, Werewolf roles and the Charades prompt are left out unless you are the person who should know them.',
        },
        {
          type: 'code',
          lang: 'ts',
          code: `for (const s of sessions.values())
  if (s.room === r.code && s.socket)
    send(s.socket, { type: 'state', room: view(r, s.id) });`,
          caption: 'From `server/index.ts`, reformatted. `view` decides what one player may know.',
        },
        {
          type: 'text',
          text: 'Sending a full view each time costs more bandwidth than sending changes. In return, a reload, a dropped connection and a late spectator need no special path: they get the same message as everyone else. A test starts the production server, joins with two WebSocket clients, deals a deck and checks that neither player’s view contains the other’s cards.',
        },
        {
          type: 'text',
          text: 'The hardest case is Blackout, a rule that hides what most of the table is doing for ten seconds. Hiding it on screen would not be enough, because a reload would fetch it again. The server keeps a private copy of the room from the moment the lights went out, and tells you about the other players from that copy until the lights come back on.',
        },
      ],
    },
    {
      id: 'shots',
      heading: 'Shots that feel instant and are scored by the server',
      blocks: [
        {
          type: 'text',
          text: 'Darts and cup pong are timing games: a marker sweeps across the target and you press to stop it. Judging the press when it reaches the server would punish anyone with a slow connection. Letting the browser report where the dart landed would let anyone hit the bullseye every time.',
        },
        {
          type: 'text',
          text: 'The browser sends only the moment of the press. The server accepts it if it is at most 300 ms old and no more than 50 ms ahead, works out where the marker was at that moment, adds a small random error and scores the result.',
        },
        {
          type: 'text',
          text: 'Pool goes further. A shot is an angle, a power and a called pocket. The server runs the whole shot as a fixed-step simulation at 180 steps a second, keeps the ball positions about 30 times a second, and sends those frames to every browser to play back. Fouls and the next turn are settled when the balls have stopped, from the same simulation that everyone just watched.',
        },
        {
          type: 'shot',
          shot: {
            view: 'pool',
            alt: 'A pool table seen from above with a dotted aiming line from the cue ball. The controls below it set the aim, the power and the called pocket.',
            caption: '8-ball: the browser sends the shot, and the server plays it.',
          },
        },
      ],
    },
    {
      id: 'chaos',
      heading: 'Chaos that cannot corrupt a game',
      blocks: [
        {
          type: 'text',
          text: 'The host can switch on twelve chaos rules: hands that travel around the table, a die that changes the turn order, a vote to rewind the last move. Twelve rules across 19 games is far more combinations than a pile of special cases can hold.',
        },
        {
          type: 'text',
          text: 'A single policy file answers one question for each pair: what does this rule do to the real cards, chips or score of this game, or why must it stay off? The lobby offers only the rules that work, each with its effect in that game. Two that stay off:',
        },
        {
          type: 'list',
          items: [
            'Rewind is off in blackjack, because taking back a hit would reveal the next card in the shoe.',
            'Doubling the winnings is off in poker, because the pot would no longer equal what the players put in.',
          ],
        },
        {
          type: 'shot',
          shot: {
            view: 'lobby',
            alt: 'The lobby for the card game Tarneeb. Four players sit at a table in a forest clearing, with the list of games on the left and switches for the rules on the right.',
            caption: 'The lobby. The host picks a game on the left and sets its rules on the right.',
          },
        },
        {
          type: 'text',
          text: 'Rewind itself works by copying the whole room before each action that can be undone. A player has 30 seconds to ask for it, and a majority has to agree. In poker the copy is thrown away as soon as a new street is dealt, because nobody can forget a card they have seen.',
        },
      ],
    },
    {
      id: 'side-pots',
      heading: 'Side pots, one layer at a time',
      blocks: [
        {
          type: 'text',
          text: 'When several players go all-in with different stacks, each of them can win only the part of the pot they were able to match. The settlement sorts the different amounts people put in and treats each step between them as its own small pot. Folded money stays in its layer, a layer with one contributor is a refund, and odd chips go to the first winner left of the dealer.',
        },
        {
          type: 'code',
          lang: 'ts',
          code: `let previous = 0;
for (const level of levels) {
  const contributors = g.seats.filter((s) => s.total >= level);
  const amount = (level - previous) * contributors.length;
  previous = level;
  if (contributors.length === 1) {
    payout(r, contributors[0].id, amount, 'Uncalled chips returned', true);
    continue;
  }
  const eligible = contributors.filter((s) => !s.folded);
  // find the best hand among \`eligible\`, then split \`amount\` between its owners
}`,
          caption: 'From `server/poker.ts`, shortened and reformatted.',
        },
        {
          type: 'text',
          text: 'Hand-picked examples cover the known edge cases. For the unknown ones, a test plays 75 random all-in tournaments and checks that the number of chips at the table never changes.',
        },
      ],
    },
    {
      id: 'calls-and-music',
      heading: 'Calls and music at the same table',
      blocks: [
        {
          type: 'text',
          text: 'Video calls reuse the connection code from Cue Us In, reduced to one microphone and one camera for each pair of players. The media goes directly between browsers, and the server only passes on the messages that set a connection up. It refuses to do so between people who have not joined the call, and it ends the call for everyone when night falls in Werewolf.',
        },
        {
          type: 'shot',
          shot: {
            view: 'tabletop',
            alt: 'Five players around a grid map in a stone dungeon, with controls for attacks, spells and dice below it and a panel for the call on the right.',
            caption: 'The call panel stays beside every game. This one is a small dungeon adventure.',
          },
        },
        {
          type: 'text',
          text: 'Shared music follows the server’s clock. Each browser works out where the song should be and jumps only when it has drifted by more than three seconds, so small delays do not turn into skips. Volume stays personal.',
        },
      ],
    },
    {
      id: 'limits',
      heading: 'What it leaves out',
      blocks: [
        {
          type: 'text',
          text: 'Rooms live in memory, so restarting the server ends every game. There are no accounts, and a room code is an invitation rather than a login. Every extra person on a call adds a connection for everyone else, so cameras are capped at 350 kbit/s. For friends who know each other, and a server that runs for one evening, those were fair trades for something that starts from one launcher file.',
        },
      ],
    },
  ],
};
