"""Generate static, scan-based storyboards and channel copy for reviewed Marvel entries."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

out = Path(__file__).resolve().parent
root = out.parents[2]
data = root / 'apps/web/src/data'
cards = {c['id']: c for c in json.loads((data/'cards.json').read_text())}
details = json.loads((data/'card-details.json').read_text())
fonts = root / 'socials/fonts'


def scan(name):
    return Image.open(root/'apps/web/public/cards'/name).convert('RGB')


def label(draw, y, text, size, display=False):
    file = 'InstrumentSerif-Regular.ttf' if display else 'SpaceMono-Bold.ttf'
    while size > 18:
        font = ImageFont.truetype(fonts/file, size)
        if draw.textlength(text, font=font) <= 930:
            break
        size -= 2
    draw.text((540, y), text, font=font, anchor='mm', fill='#fff8eb' if display else '#ffbd56')


def build(key, title, intro, scenes, *, rotate=0, other=None):
    card = cards[key]
    name = card['character']
    if sys.argv[1:] and name not in sys.argv[1:]:
        return
    assert 'rookies' in card['categories'] and card.get('noteKind') != 'open'
    dest = out/key
    dest.mkdir(exist_ok=True)
    main = scan(card['image']).rotate(rotate, expand=True)
    images = [main] + [scan(e['file']) for e in card.get('extraImages', [])]
    if other:
        images.append(scan(cards[other]['image']))
    screen = ('https://press.wbd.com/us/media-release/hbo-original-series-harry-potter-and-philosophers-stone-debut-around-world-christmas'
              if name=='Severus Snape' else 'https://movies.disney.com/avengers-doomsday')
    if name == 'Thor':
        images.append(main.crop((135,285,670,934)).rotate(-90,expand=True))
    if name == 'Severus Snape':
        images[1] = images[1].rotate(90,expand=True)
    phrases, lines, shots = [], [], []
    scenes.append(('Learn about more|rookies at|FictionalRookieCards.com', [('First licensed card',0,str(card['year']))]))
    for n,(line, frames) in enumerate(scenes):
        phrases.extend(line.split('|'))
        lines.append(line.replace('|',' '))
        for j,(heading,ref,footer) in enumerate(frames):
            image = Image.new('RGB',(1080,1920),'#101012')
            draw = ImageDraw.Draw(image)
            label(draw,174,'FICTIONAL ROOKIE CARDS   /   '+name.upper(),34)
            label(draw,305,heading,100,True)
            refs = ref if isinstance(ref,list) else [ref]
            for k,r in enumerate(refs):
                if isinstance(r,tuple):
                    index,*box = r
                    pic = images[index]
                    pic = pic.crop(tuple(round(a*b) for a,b in zip(box,pic.size*2)))
                else:
                    pic = images[r]
                pair = len(refs)==2
                pic = ImageOps.contain(pic,(441,760) if pair else (920,907),Image.Resampling.LANCZOS)
                x = 300+k*480 if pair else 540
                image.paste(pic,(x-pic.width//2,858-pic.height//2))
            label(draw,1375 if n<len(scenes)-1 else 1180,footer,38)
            if n==len(scenes)-1:
                # Reserve the bottom of the shot for handles and the domain.
                image.paste('#101012',(0,380,1080,1420))
                pic=ImageOps.contain(main,(850,695),Image.Resampling.LANCZOS)
                image.paste(pic,(540-pic.width//2,765-pic.height//2))
                label(draw,1190,footer,38)
            file=f'{len(shots)}.png'
            image.save(dest/file)
            shots.append(dict(file=file,sentence=n,fraction=j/len(frames),motion='still'))
    phrases[-1]='Fictional Rookie Cards dot com'
    url=f'https://fictionalrookiecards.com/cards/{key}/'
    x=intro+'\n\n'+url
    assert len(intro)+25 <= 280
    script=' '.join(lines)
    assert len(script.split())<=72
    sources=details[key]['sources'][:2]
    if 'Avengers' in script or 'HBO' in script:
        sources.append(dict(label='Screen release',url=screen))
    desc=' '.join(lines[:-1])+'\n\nLearn about more rookies at FictionalRookieCards.com\n'+url+'\n\nSources\n'+'\n'.join(s['url'] for s in sources)
    copy=dict(x=dict(text=x),instagram=dict(caption=intro+'\n\nFull card record and sources at FictionalRookieCards.com'),youtubeShorts=dict(title=title,description=desc,voice='en-GB-OliverNeural',voiceRate='+4%',script=script,captionPhrases=phrases,shots=shots))
    brief=dict(card=dict(card,imagePath=str(root/'apps/web/public/cards'/card['image']),extraImages=[],cardUrl=url),sources=sources)
    for file,obj in [('brief',brief),('copy',copy)]:
        (dest/(file+'.json')).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
    print(name,len(script.split()),len(shots),flush=True)


build('god-emperor-doom-2020-panini-marvel-80-years-c34',
      "Why the Brazilian God Emperor Doom card is his rookie",
      "Panini released Marvel 80 Years in Brazil in June 2020. The Italian edition of the same set followed in September. That three-month gap makes the Brazilian edition God Emperor Doom’s rookie.\n\nHe came as the trading card in a pack with four stickers.", [
    ("God Emperor Doom|appeared in Panini’s|Marvel 80 Years set|in Brazil|in June 2020.",[('God Emperor Doom',0,'PANINI BRASIL   /   2020'),('Brazil came first',(0,.06,.17,.94,.79),'MARVEL 80 YEARS')]),
    ("The Italian edition|of the same set|followed in September.",[('Release dates',[0,1],'BRAZIL   JUN 2020   /   ITALY   SEP 2020')]),
    ("That three-month lead|makes the Brazilian card|our rookie pick.",[('The Brazilian rookie',0,'PANINI BRASIL   /   JUNE 2020')]),
    ("Doom was|the trading card|packed alongside|four stickers.",[('Inside the pack',0,'4 STICKERS   +   1 CARD')]),
    ("The back reads|Made in Brazil|along the bottom.",[('The reverse',1,'PANINI BRASIL'),('Made in Brazil',(1,.07,.78,.93,.94),'BRAZIL   /   JUNE 2020')])])

build('mcu-1966-donruss-ironman',"Iron Man’s rookie card predates the MCU by 42 years",
      "Iron Man launched the MCU in 2008. His rookie card came out 42 years earlier.\n\nDonruss split its 1966 Marvel set into six runs of 11 cards. Iron Man’s starts at #12 and ends at #22.", [
    ("Iron Man’s|rookie card|came out|forty-two years|before he launched|the Marvel|Cinematic Universe.",[('Iron Man',0,'DONRUSS   /   1966   /   #12'),('Before the film',1,'1966   /   2008')]),
    ("In 1966,|Donruss gave|six Marvel heroes|eleven cards each.",[('Marvel Super Heroes',2,'66 CARDS   /   6 HEROES'),('Iron Man',(1,.15,.68,.81,.9),'DONRUSS   /   1966')]),
    ("Iron Man’s run|starts at|number twelve.",[('First in the run',0,'IRON MAN   /   #12')]),
    ("Donruss printed|the whole range|along the bottom|of his rookie.",[('The printed range',(1,.01,.87,.99,.99),'#12 THROUGH #22')])])

build('gambit-1990-impel-marvel-universe-139',"Gambit’s first X-Men card came a year before his solo debut",
      "On his first trading card, Gambit shares the frame with Jubilee and Strong Guy.\n\nWe count the 1990 X-Men team picture (#139) as his rookie. His first solo card came a year later on Impel #17.", [
    ("Gambit appeared|on an X-Men card|a year before|he had one|of his own.",[('Gambit',0,'IMPEL   /   1990   /   #139'),('First appearance',(0,.345,.16,.61,.45),'X-MEN   /   1990')]),
    ("Back in 1990,|Gambit shared|the X-Men team picture|with Jubilee|and Strong Guy.",[('Team Pictures',0,'MARVEL UNIVERSE   /   SERIES I'),('X-Men',(0,.06,.18,.94,.86),'IMPEL   /   #139')]),
    ("We count|the team card|as his rookie.",[('Gambit’s rookie',0,'1990   /   #139')]),
    ("His first solo card|followed in 1991,|in Impel’s|second series.",[('First solo card',1,'IMPEL   /   1991   /   #17'),('Team and solo',[0,1],'1990   /   1991')])],rotate=90,other='gambit-1991-impel-marvel-universe-ii-17')

build('venom-1988-comicimages',"Venom's first sticker and the card that reused his grin",
      "Venom went from #50 to #3 with the same grin.\n\nComic Images put him on the last sticker in its 1988 Spider-Man set. The 1989 Todd McFarlane card uses the same artwork.", [
    ("Venom's first card|was a sticker|from 1988.",[('Venom',0,'COMIC IMAGES   /   1988')]),
    ("Comic Images|put him last|in its Spider-Man|sticker set.",[('World of Spider-Man',(0,0,0,.55,.41),'STICKER   /   #50 OF 50')]),
    ("A year later,|Comic Images|used the same artwork|for a trading card|in its Todd McFarlane set.",[('Todd McFarlane',1,'COMIC IMAGES   /   1989'),('A year apart',[0,1],'1988 STICKER   /   1989 CARD')])],other='venom-1989-comic-images')

build('cable-1990-impel-marvel-universe-142',"Cable's first card hides his name on the back",
      "Cable leads the New Mutants on his first card, but the team gets the title.\n\nHe's in the middle of Impel's 1990 team picture #142. His name takes the top spot on Series II #15 in 1991.", [
    ("Cable's first card|has a team name|on the front.",[('Cable',0,'IMPEL   /   1990   /   #142')]),
    ("It's the|New Mutants,|from 1990.",[('New Mutants',(0,.14,.16,.86,.84),'MARVEL UNIVERSE   /   SERIES I')]),
    ("That same year,|Cable made|his comics debut|in New Mutants|number eighty seven.",[('New Mutants #87',0,'COMIC AND CARD   /   1990')]),
    ("His first solo card|followed in 1991.",[('Series II',1,'IMPEL   /   1991   /   #15'),('Team and solo',[0,1],'1990   /   1991')])],rotate=-90,other='cable-1991-impel-marvel-universe-15')

build('thor-1966-donruss',"Thor's first card was a joke about soap",
      "Thor’s first trading card has him looking for soap. Donruss replaced the original comic dialogue with jokes for its 1966 Marvel set.\n\nThor closes the set with 11 cards, starting at #56.", [
    ("Thor’s first card|is about soap.",[('Thor',0,'DONRUSS   /   1966   /   #56')]),
    ("In 1966,|Donruss took|Marvel comic panels|and rewrote|the dialogue|as jokes.",[('Marvel Super Heroes',2,'DONRUSS   /   1966'),('Where’s the soap?',(2,0,0,1,.53),'CARD #56')]),
    ("The last eleven|cards in the set|belong to Thor.",[('The reverse',1,'66 CARDS')]),
    ("His run starts|at number|fifty six.",[('The Thor run',(0,.15,.80,.85,.92),'#56 THROUGH #66')])])

build('severus-snape-2000-mystery-at-hogwarts',"Snape’s first card never mentions his name",
      "Snape’s name is missing from his first card. He’s teaching Harry Potions in Mattel’s Mystery at Hogwarts, a year before the first film.\n\nFor booster packs, our pick is Professor Snape #16 from 2001.", [
    ("Professor Snape’s|first card|doesn’t mention|his name.",[('Severus Snape',0,'MATTEL   /   2000')]),
    ("He’s the teacher|watching Harry|in Potions class.",[('Potions class',(0,.04,.12,.72,.66),'MYSTERY AT HOGWARTS')]),
    ("Mattel based|the artwork|on the books.",[('Before the films',(0,.01,.40,.94,.82),'MATTEL   /   2000')]),
    ("The board game|came out in 2000,|a year before|the first film.",[('Mystery at Hogwarts',0,'BOARD GAME   /   2000')]),
    ("For booster packs,|our pick is|Professor Snape|from 2001.",[('Professor Snape',1,'WIZARDS OF THE COAST   /   #16'),('Board game and booster',[0,1],'2000   /   2001')])],other='severus-snape-2001-wotc')
