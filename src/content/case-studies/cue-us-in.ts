import type { CaseStudy } from '../types.ts';

export const cueUsIn: CaseStudy = {
  intro:
    'The host opens a room, sends one link, and starts a film from their own disk or shares a screen. The guest needs only a browser. Both can turn on a camera and a microphone, move the camera picture out of the way in full screen, and write in the chat.',
  facts: [
    { label: 'Media', value: 'Browser to browser over WebRTC, encrypted, or through a TURN relay if one is set up' },
    { label: 'Server', value: 'Express and Socket.IO, for the page, the connection setup and the chat' },
    { label: 'Picture', value: 'Up to 720p, 1080p or 1440p, with a target of 30 or 60 frames per second' },
    { label: 'Works best in', value: 'Chrome or Edge on a desktop for the host' },
  ],
  sections: [
    {
      id: 'four-channels',
      heading: 'Four channels, agreed once',
      blocks: [
        {
          type: 'text',
          text: 'Adding a track to a running WebRTC call normally means negotiating the connection again. Turn on a camera while the other person starts a film and both sides may try to do it at the same moment, which stalls the picture or breaks the call.',
        },
        {
          type: 'text',
          text: 'The host opens four channels at the start, in a fixed order, whether or not there is anything to send. Switching a camera on puts a track into its waiting channel, and switching it off takes the track out. Nothing is negotiated again, and the film carries on.',
        },
        {
          type: 'code',
          lang: 'ts',
          code: `// voice, camera, film picture, film sound
['audio', 'video', 'video', 'audio'].forEach((kind, i) => {
  pc.addTransceiver(this.tracks[i] || kind, {
    direction: 'sendrecv',
    streams: [new MediaStream()],
  });
});

// later, to switch anything on or off
await pc.getTransceivers()[index].sender.replaceTrack(track);`,
          caption: 'From `src/connection.ts`, shortened and reformatted.',
        },
        {
          type: 'text',
          text: 'Because the film’s sound and the voices travel separately, the guest can mute the film and keep talking.',
        },
      ],
    },
    {
      id: 'recovery',
      heading: 'Coming back after the network drops',
      blocks: [
        {
          type: 'text',
          text: 'Wi-Fi drops for a second all the time, and most of those gaps heal without help. The connection gets four seconds to do so. After that it is restarted in place, which finds a new network path and keeps the film, the cameras and the microphones as they were.',
        },
        {
          type: 'list',
          items: [
            'Only the host sends restart offers. The guest can ask for one, so the two sides never offer at the same time.',
            'An offer that gets no answer is rolled back before the next attempt. Otherwise the connection would wait for that answer forever.',
            'Each connection has its own id. Messages that belong to an earlier one are ignored, and network candidates that arrive too early wait until they can be used.',
            'After three attempts the app stops and says what to check, including whether a relay is missing.',
          ],
        },
        {
          type: 'text',
          text: 'Unit tests drive this with a fake connection and a fake clock. A separate page connects two real ones, forces a restart and checks that the same tracks are still playing on both sides.',
        },
      ],
    },
    {
      id: 'the-film',
      heading: 'The film never touches the server',
      blocks: [
        {
          type: 'text',
          text: 'A film from disk plays in a normal video element on the host’s side, and its picture and sound are captured from there. The guest watches a live stream, so play, pause and seeking stay with the host and there is nothing to keep in step.',
        },
        {
          type: 'shot',
          shot: {
            view: 'fullscreen',
            alt: 'A film of a lighthouse at dusk fills the screen, with the other person’s camera in a small window in the lower right corner.',
            caption: 'The guest’s view in full screen. The film and the person are computer-drawn samples.',
          },
        },
        {
          type: 'text',
          text: 'The chosen quality sets a ceiling: larger films are scaled down to it, and smaller ones are never scaled up. When bandwidth runs short, the stream gives up frame rate before sharpness.',
        },
      ],
    },
    {
      id: 'two-seats',
      heading: 'A room with exactly two seats',
      blocks: [
        {
          type: 'text',
          text: 'The invitation is 24 random bytes in the part of the link after the `#`, which browsers do not send with a page request. The right to be the host is a second key that never appears in the link, so a guest cannot take over the room. The server also decides who may share: a guest who claims to be sharing a film is ignored.',
        },
        {
          type: 'shot',
          shot: {
            view: 'start',
            alt: 'The start page of Cue Us In, with a field for a name and a button that creates a room.',
            caption: 'The host types a name, creates a room and sends the link.',
          },
        },
        {
          type: 'text',
          text: 'A test starts the server and plays all three parts. The host and the guest get in, the third person is refused, and nothing said in the room reaches them.',
        },
      ],
    },
    {
      id: 'limits',
      heading: 'Known limits',
      blocks: [
        {
          type: 'text',
          text: 'Some home and mobile networks block direct connections, and those need a relay that is not included. Services with copy protection show a black picture, and the app does not try to get around that. Rooms and chat exist only in memory, and an empty room closes after 30 minutes.',
        },
      ],
    },
  ],
};
