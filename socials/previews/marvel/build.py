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
    if name not in ('Venom','Cable'):
        sources.append(dict(label='Screen release',url=screen))
    desc=' '.join(lines[:-1])+'\n\nLearn about more rookies at FictionalRookieCards.com\n'+url+'\n\nSources\n'+'\n'.join(s['url'] for s in sources)
    copy=dict(x=dict(text=x),instagram=dict(caption=intro+'\n\nFull card record and sources at FictionalRookieCards.com'),youtubeShorts=dict(title=title,description=desc,voice='en-GB-OliverNeural',voiceRate='+4%',script=script,captionPhrases=phrases,shots=shots))
    brief=dict(card=dict(card,imagePath=str(root/'apps/web/public/cards'/card['image']),extraImages=[],cardUrl=url),sources=sources)
    for file,obj in [('brief',brief),('copy',copy)]:
        (dest/(file+'.json')).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
    print(name,len(script.split()),len(shots),flush=True)


build('god-emperor-doom-2020-panini-marvel-80-years-c34',
      "Why the Brazilian God Emperor Doom card is his rookie",
      "God Emperor Doom’s Brazilian card came out three months before the Italian one. Panini released the set in Brazil in June 2020 and in Italy in September. That makes the Brazilian card his rookie.\n\nDoom came as a trading card alongside four stickers.", [
    ("God Emperor Doom’s|Brazilian card|came out|three months before|the Italian one.",[('God Emperor Doom',0,'PANINI BRASIL   /   2020'),('Brazil came first',(0,.06,.17,.94,.79),'JUNE   /   SEPTEMBER')]),
    ("Panini released|Marvel 80 Years|in Brazil|in June 2020.",[('Brazil',1,'JUNE 2020   /   MARVEL 80 YEARS')]),
    ("The Italian edition|followed in September.",[('Release dates',0,'BRAZIL   JUN 2020   /   ITALY   SEP 2020')]),
    ("That’s why we count|the Brazilian copy|as his rookie.",[('The Brazilian rookie',[0,1],'PANINI   /   JUNE 2020')]),
    ("Each pack held|four stickers|and one card.",[('Inside the pack',(0,.12,.08,.88,.73),'4 STICKERS   +   1 CARD')]),
    ("Doom was|the trading card.",[('God Emperor Doom',0,'MARVEL 80 YEARS')]),
    ("The back reads|Made in Brazil|along the bottom.",[('The reverse',1,'PANINI BRASIL'),('Made in Brazil',(1,.07,.78,.93,.94),'BRAZIL   /   JUNE 2020')])])

build('mcu-1966-donruss-ironman',"Where is Iron Man on his first card?",
      "Before Robert Downey Jr. played Doom, he played Iron Man. Finding Iron Man on his 1966 card takes a second. Look between the blue figure's legs.\n\nDonruss gave him 11 cards in 1966, numbered 12 through 22. The tiny red and gold figure on #12 gets our pick.", [
    ("Iron Man's|first card|came out|forty-two years|before|Robert Downey Junior|played him.",[('Iron Man',0,'DONRUSS   /   #12'),('Before the film',1,'1966   /   2008')]),
    ("That huge|blue figure|takes up nearly|the whole picture.",[('Get the lead out!',(1,.04,.04,.95,.72),'MARVEL SUPER HEROES')]),
    ("Look between|his legs.",[('Look lower',(1,0,.51,1,.95),'DONRUSS   /   1966')]),
    ("There's Iron Man,|in red and gold.",[('Iron Man',(1,.15,.68,.81,.9),'CARD #12')]),
    ("Donruss gave|each of six|heroes eleven cards.",[('Six heroes',2,'66 CARDS   /   11 EACH')]),
    ("The bottom line|tells you exactly|where his run starts|and ends.",[('Read the small print',1,'IRON MAN   /   1966')]),
    ("Twelve through|twenty two.",[('The Iron Man run',(1,.01,.87,.99,.99),'#12 THROUGH #22')])])

build('gambit-1990-impel-marvel-universe-139',"Gambit’s first X-Men card came a year before his solo debut",
      "Channing Tatum plays Gambit in Avengers: Doomsday. On his first trading card, Gambit shares the frame with Jubilee and Strong Guy.\n\nWe count the 1990 X-Men team picture (#139) as his rookie. His first solo card came a year later on Impel #17.", [
    ("Gambit appeared|on an X-Men card|a year before|he had one|of his own.",[('Gambit',0,'IMPEL   /   1990   /   #139'),('First appearance',(0,.345,.16,.61,.45),'X-MEN   /   1990')]),
    ("Channing Tatum|plays Gambit|in Avengers Doomsday.",[('Avengers: Doomsday',(0,.18,.12,.78,.64),'CHANNING TATUM   /   GAMBIT')]),
    ("Back in 1990,|Gambit shared|the X-Men team picture|with Jubilee|and Strong Guy.",[('Team Pictures',0,'MARVEL UNIVERSE   /   SERIES I'),('X-Men',(0,.06,.18,.94,.86),'IMPEL   /   #139')]),
    ("We count that card,|number 139,|as his rookie.",[('Gambit’s rookie',0,'1990   /   #139')]),
    ("His first solo card|came a year later,|on number seventeen|in Impel’s|second series.",[('First solo card',1,'IMPEL   /   1991   /   #17'),('Team and solo',[0,1],'1990   /   1991')])],rotate=90,other='gambit-1991-impel-marvel-universe-ii-17')

build('venom-1988-comicimages',"Venom's first sticker and the card that reused his grin",
      "Venom went from #50 to #3 with the same grin.\n\nComic Images put him on the last sticker in its 1988 Spider-Man set. The 1989 Todd McFarlane card uses the same artwork. Compare the eyes and the teeth.", [
    ("Venom's first card|was a sticker|from 1988.",[('Venom',0,'COMIC IMAGES   /   1988')]),
    ("See the fifty|in the corner?",[('Number 50',(0,0,0,.55,.41),'WORLD OF SPIDER-MAN')]),
    ("Comic Images|put him last|in a set|of fifty stickers.",[('End of the set',0,'#50   /   50')]),
    ("A year later,|he turned up|on card number three.",[('Todd McFarlane',1,'COMIC IMAGES   /   1989')]),
    ("Look at|the eyes,|then the teeth.",[('1988',(0,.13,.25,.97,.87),'STICKER   /   #50'),('1989',(1,.04,.16,.98,.86),'CARD   /   #3')]),
    ("Same grin,|same drawing,|two different releases.",[('A year apart',[0,1],'1988   /   1989')])],other='venom-1989-comic-images')

build('cable-1990-impel-marvel-universe-142',"Cable's first card hides his name on the back",
      "Cable leads the New Mutants on his first card, but the team gets the title.\n\nHe's in the middle of Impel's 1990 team picture #142. His name takes the top spot on Series II #15 in 1991.", [
    ("Cable's first card|has a team name|on the front.",[('Cable',0,'IMPEL   /   1990   /   #142')]),
    ("It's the|New Mutants,|from 1990.",[('New Mutants',(0,.14,.16,.86,.84),'MARVEL UNIVERSE   /   SERIES I')]),
    ("Look for|the white hair|right in the middle.",[('The team leader',(0,.3,.25,.65,.66),'CABLE   /   #142')]),
    ("That same year,|Cable made|his comics debut|in New Mutants|number eighty seven.",[('New Mutants #87',0,'COMIC AND CARD   /   1990')]),
    ("A year later,|Impel put him|on his own|on number fifteen.",[('Series II',1,'IMPEL   /   1991   /   #15'),('Team and solo',[0,1],'1990   /   1991')])],rotate=-90,other='cable-1991-impel-marvel-universe-15')

build('thor-1966-donruss',"Thor's first card was a joke about soap",
      "Chris Hemsworth plays Thor in Avengers: Doomsday. On Thor's first card, he's looking for the soap.\n\nDonruss rewrote comic panels for its 1966 Marvel set. The last 11 cards belong to Thor, starting with #56.", [
    ("Thor's first card|is about soap.",[('Thor',0,'DONRUSS   /   1966   /   #56')]),
    ("In Avengers Doomsday,|Chris Hemsworth|plays the god|of thunder.",[('Avengers: Doomsday',(2,.55,0,1,1),'CHRIS HEMSWORTH   /   THOR')]),
    ("Back in 1966,|Donruss gave him|a different problem.",[('Marvel Super Heroes',0,'CARD #56')]),
    ("Read the|speech bubble.",[('Where’s the soap?',2,'1966   /   DONRUSS')]),
    ("Donruss took|comic panels|and swapped|the dialogue|for jokes.",[('The punchline',(2,0,0,1,.53),'MARVEL SUPER HEROES')]),
    ("The last eleven|cards in the set|belong to Thor.",[('The reverse',1,'66 CARDS')]),
    ("His run starts|at number|fifty six.",[('The Thor run',(0,.15,.80,.85,.92),'#56 THROUGH #66')])])

build('severus-snape-2000-mystery-at-hogwarts',"Snape's first card was a Potions question",
      "Before the HBO series, before the first film, Snape was already watching Harry brew a potion.\n\nHis 2000 Mystery at Hogwarts card let you see another player's character cards. Our booster pick is Professor Snape #16 from 2001.", [
    ("Professor Snape's|first card|came with a|Potions question.",[('Severus Snape',0,'MATTEL   /   2000')]),
    ("Before the|HBO series,|even before|the first film,|Mattel drew him|like this.",[('Harry Potter',(0,.04,.12,.72,.66),'MYSTERY AT HOGWARTS'),('Potions class',(0,.01,.40,.94,.82),'2000   /   MATTEL')]),
    ("Get the|answer right|and another player|had to show you|their character cards.",[('The reward',0,'MYSTERY AT HOGWARTS'),('Read the scroll',(0,.02,.79,.98,1),'GAME RULE')]),
    ("A year later,|Snape got his own|booster pack card.",[('Professor Snape',1,'WIZARDS OF THE COAST   /   2001')]),
    ("Look for|number sixteen|in the original set.",[('Board game and booster',[0,1],'2000   /   2001   #16')])],other='severus-snape-2001-wotc')
