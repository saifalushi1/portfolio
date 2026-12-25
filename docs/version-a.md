# Version A: design

**Readers.** A recruiter with ten seconds and a list of names, on a laptop or a phone. After them, an engineer who reads one case study properly. Nobody arrives to play chess.

**Idea.** The page is a board: a dark field and a light field side by side, and the split changes sides from row to row. The dark field is the person, the light field is the work.

| Row | Left | Right |
| --- | --- | --- |
| 1 | Dark, narrow: name, role, links, chess | Light, wide: projects |
| 2 | Light, wide: experience | Dark, narrow: skills, education |
| 3 | Dark, wide: about | Light, narrow: contact |

There are no chess words in the navigation or headings, and no pieces used as decoration. Corners are square, because the fields are.

**Colour.** Rosewood and boxwood, the woods of a real set, against a cool stone grey. In a dark colour scheme the stone turns to graphite and the rosewood stays.

**Type.** Grenze for names and headings: a roman with the cut edges of blackletter. Libre Franklin, an American gothic, for everything that is read. Code uses the system's own monospace font.

**Layout by width**

| Width | Layout |
| --- | --- |
| Up to 1023 px | One column: person, projects, chess, experience, skills, about, contact. From 640 px, text sits in two columns inside a section. |
| From 1024 px | Dark side a third of the width, between 400 and 560 px. |
| From 1920 px | The work stops growing at 1248 px, and both fields run on to the edges of the window. |

**Chess.** It stands under the name on the dark side and stays in view while the projects scroll past. It is a third of the width or less, and it comes after the projects in the source, so the keyboard and screen readers reach the work first. "Open larger" moves the same game into a dialog. On phones it follows the projects.

**Alternative that was tried.** A full-width band with the name on top, projects on the left and the board on the right. The first picture fell below the fold at 1440 × 900 and the board competed with it.
