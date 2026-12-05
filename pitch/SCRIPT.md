# loompa pitch: 90 seconds, 11 slides

Record one short webcam clip per slide and name it by its number: `1.mov` … `11.mov` (any format is
fine). Do as many takes as you like and keep the best. The slide lasts as long as the clip, after the
silence at each end is trimmed, so pauses before and after you speak are fine.

Slides 7 and 9 are videos, not webcam clips (already in place: the before and after screen recordings, sped up to 10 s each, silent): **before** (the permit desk today) and **after** (the same
work with loompa's app). Name them `7.mov` and `9.mov`; they fill the whole frame with their own sound,
and there is no bubble. Check their trim in `cuts.json`: the silence trim is made for speech.

Aim for about 2.5 words a second. The word counts below fit the planned lengths, which add up to 90 s.

The angle: loompa is for the organisation. It shows how people really spend their time, finds the
repeated work, and turns it into requirements and apps: user research that runs itself.

| # | Slide | Planned | Say (draft; make it yours) | Words |
|---|---|---|---|---|
| 1 | **This is loompa:** logo, "See how the work really gets done.", team | 5 s | "Hi! This is loompa. See how the work really gets done." | 11 |
| 2 | **Another kind of factory:** the chocolate factory | 6 s | "Our inspiration: another kind of factory, run by tireless little workers. The more efficient they are, the more chocolate they make." | 21 |
| 3 | **Pure Imagination:** hot take | 8 s | "What you can imagine, you can make. Hot take: most organisations can't see where their people's time goes." | 18 |
| 4 | **A day at the permit desk** | 8 s | "We role-played a city hall permit clerk: the same checks, lookups and letter, all day. Nobody above could see it." | 20 |
| 5 | **Requirements from what people do, not what they say** | 12 s | "Our factory contribution: requirements from what people do, not what they say. The clerk says the parcel search is slow; loompa sees three systems and one letter retyped." | 29 |
| 6 | **It starts on the desktop:** app icon, screenshots flying to the cloud | 7 s | "With consent, a small app takes screenshots through the day, leaving sensitive screens out." | 14 |
| 7 | **Before (video):** the permit desk today | 10 s | The video's own sound, or a voice-over: "Here's the permit desk today." | – |
| 8 | **From work to apps:** Activity, Ideas, Apps | 12 s | "loompa shows how time is really spent, finds the work that repeats, and builds better apps from the team's own rules." | 21 |
| 9 | **After (video):** the same work with loompa's app | 10 s | The video's own sound, or a voice-over: "And with loompa: one page, checked, letter drafted." | – |
| 10 | **The music makers:** team photos | 7 s | "We're Keith, Ryan, Vishal and Harshit." | 6 |
| 11 | **Doopity doo!** | 5 s | "If your people do it twice, loompa can build it once. Doopity doo!" | 13 |

Slide 8 changes screen every 4 seconds (Activity, Ideas, Apps), so its line works best spoken
steadily over about 12 seconds.

## Recording tips

- **Framing:** each clip becomes a round bubble cropped from the middle of the frame, a little above
  centre. Sit centred with your face in the upper middle. Landscape or portrait both work.
- **Sound:** a quiet room, and close to the mic. Volume is levelled across all clips automatically.
- **Who:** anyone can record any slide. Slide 10 works nicely if each person says their own name; record
  it as one clip, or ask for the tool to be changed to join several.
- **Costumes:** the hats are a good idea.

## Making the video

On bagels-dev:

```sh
# Copy the clips over (from your Mac):
scp 1.mov 2.mov … bagels-dev:code/loompa/pitch/clips/

# Build it:
cd ~/code/loompa && node pitch/tools/make-video.mjs
#   → pitch/out/loompa-pitch.mp4, and a line saying how long it is (and by how much it's over 90 s)

# After changing slides.html, re-render the slides too:
node pitch/tools/make-video.mjs --slides

# New illustrations (needs OPENAI_API_KEY): edit the prompt in tools/art.mjs, then
node pitch/tools/art.mjs factory
```

A slide with no clip yet shows a "Clip N" placeholder bubble and runs for its planned length, so you
can preview the whole video before recording anything.
