# Pre-release audit

Run it yourself any time:

```bash
node scripts/audit.js
```

253 cards. **5 findings in 1 category** as of 29 Nov 2026, down from 192 in 7
categories at the start of this pass. This file says what was fixed, what is
left, and why what is left is the honest answer rather than an unfinished one.

The audit is mechanical — it checks the data against itself and against the
files on disk. **It cannot tell you whether a claim is true.** Everything under
"Found by looking" below came from reading the cards themselves, which is the
only thing that catches a wrong claim.

---

## What is left: 5 photographs of a different card

| Entry | Indexes | Shows |
|---|---|---|
| Toy Story (franchise) | #1 | #31 Woody |
| Elsa | #5 | #98 |
| Captain Kirk | #2 | #33 |
| Anna | #1 | #146 |
| Olaf | #14 | #116 |

Each entry says so on its own page. These five were searched for repeatedly and
no photograph of the right card could be found: nobody sells SkyBox Toy Story #1
singly, the low numbers of the 2014 Topps Frozen Activity set never appear in
listings at all, and Leaf Star Trek #2 turns up only as an autographed copy.
They stay disclosed rather than quietly showing the wrong card.

---

## Fixed in this pass

**31 photographs showed a different card than the entry indexed; 26 now show the
right one.** Each replacement was found on eBay, cropped, and the entry's prose
rewritten to describe what is actually on the page — because a corrected
photograph above a paragraph describing the old one is not a fix.

**Seven graded ladders ran backwards** — a PSA 6 priced above a PSA 7, a PSA 3
above a PSA 5. Every offending rung rested on one or two sales. A ladder only
runs one way, so those rungs were removed and the method page states the rule.

**24 entries opened with an unsourced price range** left stranded above the
measured one, so Megatron read "$15 – $50 raw" and then "$95 – $425" in the same
breath. The audit now fails on any that come back.

**23 entries named a set but no card.** Each now says which card, or says plainly
why it cannot: menko and the packed-in Metal Gear card carry no numbers, playing
decks carry suits and ranks, and Alpha, the SWCCG Premiere set and MECCG print no
collector numbers at all.

**The DCEU row was Superman twice over** — his character, his 1940 set, and the
card that belongs to Lex Luthor. It now stands on Cryptozoic's 2019 CZX #25,
Henry Cavill in the Senate hearing, which is the film universe's own first card.

**The gallery loaded 800px images into 300px tiles.** 480px thumbnails are
written beside each card now: 44MB of images became 14MB in the grid.

**All three tabs were not reachable on a phone.** The row ran off the screen edge
with no hint it scrolled, so Media and Trading Card Games — 120 entries between
them — were never found. Each tab carries a short label as well as a full one.

---

## Found by looking, not by the audit

These are the corrections the mechanical pass could never have made. Each came
from reading a card's own front.

- **Wonder Woman is Foldee #33, not #12.** The card pairing her with Babe Ruth is
  #12 of the 1968 A&BC reissue sold in Britain, which renumbered the set. The
  1966 Topps card prints "No. 33 IN A SERIES OF 44" on its own front panel.
- **The Turtles were naming base cards when their stickers come first.** The 1989
  Topps set holds two numbered runs, and the stickers are the character cards:
  1 Raphael, 2 Michaelangelo, 3 Donatello, 4 Leonardo, 5 Shredder. Donatello's
  entry already used his sticker; the other four named base cards at #21–#25.
  Every price was re-measured on the sticker.
- **Sonic sticker #2 is "Sonic Sneakers!"** — a picture of shoes. Robotnik's entry
  gave him that card for months.
- **Gum, Inc. #7 does name Minnie**, exactly as the entry claimed: "BAD STEW
  MICKEY!" on the left, "STEW BAD MINNIE!" on the right.
- **Leaf Star Trek #1 shows Spock**, not Kirk — so both Star Trek entries stood.
- **Dragon Ball Carddass No. 1 is Son Goku**, and Spark of Rebellion's Vader
  leader is 010/252, and SpongeBob is AA-001. All three read off the cards.

And one I introduced and then caught: the rewritten TMNT description credited the
1990 feature film for a set that shipped in 1989 — the very error its own note
was flagging.

---

## What this collection still does not know

Not findings, and not fixable by more searching. They are written into the
entries themselves and summarised on [the method page](https://joemunnshk.github.io/FRC/method).

- **A set's title character indexed at anything but card #1** is now an audit
  check of its own, because that pattern is the tell for a number nobody
  verified. It found thirteen: Anpanman, Shrek and Mega Man were wrong, and the
  other ten were right but had never said why.
- **Entries carry a "Still unresolved" note** — a card number that may not be
  the lowest, a date resting on one source, a claim no reachable checklist could
  settle.
- **28 entries publish no price.** Either sellers never cite a card number for
  that set, or the card could not be isolated from its siblings. A figure for the
  wrong card is worse than no figure.
- **29 price bands rest on fewer than six sales** and say so on the page.
- **Eight certified copies record a grade with no certificate number**, because
  the label could not be read from the photograph. A lookup that leads nowhere is
  worse than no lookup.
- **Knuckles, Shadow and Amy Rose** have no established card number in the 1994
  Panini Sonic album or the Sonic X set.

The sensible assumption is that some entries still name the wrong card. More than
half of them did when this pass started.
