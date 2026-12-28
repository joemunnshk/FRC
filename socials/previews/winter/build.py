"""Build the winter run from reviewed copy and local scans. No publishing."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

here = Path(__file__).resolve().parent
root = here.parents[2]
data = root / 'apps/web/src/data'
cards = {c['id']: c for c in json.loads((data/'cards.json').read_text())}
details = json.loads((data/'card-details.json').read_text())
fonts = root / 'socials/fonts'
occasions = json.loads((here/'occasions.json').read_text())
cta = 'Learn about more rookies at FictionalRookieCards.com'


def photo(key, angle):
    with Image.open(root/'apps/web/public/cards'/cards[key]['image']) as im:
        return im.convert('RGB').rotate(int(angle), expand=True)


def frame(dest, n, name, title, tag, pics, closing):
    image = Image.new('RGB', (1080,1920), '#101012')
    draw = ImageDraw.Draw(image)
    def label(y, text, size, serif=False):
        face = 'InstrumentSerif-Regular.ttf' if serif else 'SpaceMono-Bold.ttf'
        while size > 18:
            font = ImageFont.truetype(fonts/face, size)
            if draw.textlength(text,font=font) <= 930:
                break
            size -= 2
        draw.text((540,y),text,font=font,anchor='mm',fill='#fff8eb' if serif else '#ffbd56')
    label(174,'FICTIONAL ROOKIE CARDS   /   '+name.upper(),34)
    label(310,title,96,True)
    for i,p in enumerate(pics):
        pair = len(pics)==2
        box = (445,770) if pair else (860,680) if closing else (930,910)
        pic = ImageOps.contain(p,box,Image.Resampling.LANCZOS)
        x = 300+i*480 if pair else 540
        image.paste(pic,(x-pic.width//2,(765 if closing else 855)-pic.height//2))
    label(1180 if closing else 1370,tag,36)
    image.save(dest/f'{n}.png')


def build(row):
    key, angle, other, rotation, event, tag, alt, title, lead, fact, payoff = row
    card = cards[key]
    assert 'rookies' in card['categories'] and not card.get('estimatedYear') and card.get('noteKind')!='open'
    dest = here/key
    dest.mkdir(exist_ok=True)
    name = card['character']
    front = photo(key, angle)
    if other == 'back':
        with Image.open(root/'apps/web/public/cards'/card['extraImages'][-1]['file']) as im:
            second = im.convert('RGB').rotate(int(rotation),expand=True)
    else:
        second = photo(other,rotation)
    detail = ImageOps.fit(front,(min(front.width,front.height),)*2,centering=(.5,.55))
    scenes = [(name,tag,[front]),(title,tag,[detail]),(alt,tag if other=='back' else str(cards[other]['year']),[second]),
              ('Front and back' if other=='back' else 'The comparison',alt,[front,second]),('Our rookie pick',tag,[front])]
    if other == key:
        scenes[2:4] = [('Rocky II',alt,[front.crop((0,int(front.height*.2),front.width,int(front.height*.56)))]),
                        ('First in the set',tag,[front])]
    if key=='star-wars-1977-topps':
        scenes[2:4] = [('PSA 10 sale', 'HERITAGE AUCTIONS  /  MAY 2026', [detail]),
                       ('$687,500', 'PSA 10 SALE  /  EXAMPLE SHOWN IS PSA 6', [front])]
    shots = []
    for n,(heading,footer,pics) in enumerate(scenes):
        frame(dest,n,name,heading,footer,pics,n==4)
        shots.append(dict(file=f'{n}.png',sentence=[0,1,2,2,3][n],fraction=.52 if n==3 else 0,motion='still'))
    body = ' '.join([lead,fact,payoff])
    url = f'https://fictionalrookiecards.com/cards/{key}/'
    sources = details[key]['sources'][:3]
    if key=='star-wars-1977-topps':
        sources.append(dict(label='Heritage Auctions, May 2026',url='https://entertainment.ha.com/itm/memorabilia/trading-cards/1977-topps-star-wars-series-1-1-luke-skywalker-psa-10-rookie/a/7486-98001.s'))
    if other!='back':
        sources += [s for s in details[other]['sources'][:1] if s not in sources]
    script = body+' '+cta
    tweet = body if len(body)<=255 else lead+' '+payoff
    assert len(tweet)<=255 and len(script.split())<=65 and len(title)<=100 and sources
    copy = dict(x=dict(text=tweet+'\n\n'+url),instagram=dict(caption=lead+'\n\n'+fact+' '+payoff+'\n\nFull record and sources at FictionalRookieCards.com'),
                youtubeShorts=dict(title=title,voice='en-GB-OliverNeural',voiceRate='+4%',karaoke=True,script=script,
                description=script+'\n'+url+'\n\nSources\n'+'\n'.join(s['url'] for s in sources)))
    if key in occasions:
        caption = occasions[key]
        assert len(caption)+25 <= 280
        copy['x']['text'] = caption+'\n\n'+url
        copy['instagram']['caption'] = caption + '\n\nFull record and sources at FictionalRookieCards.com'
    copy['youtubeShorts']['shots']=shots
    brief = dict(card=dict(card,imagePath=str(root/'apps/web/public/cards'/card['image']),extraImages=[],cardUrl=url),sources=sources,event=event)
    for file,obj in [('brief',brief),('copy',copy)]:
        (dest/(file+'.json')).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
    print(dest,flush=True)


if __name__=='__main__':
    for line in (here/'stories.txt').read_text().splitlines():
        row=line.split('|')
        if not sys.argv[1:] or row[0] in sys.argv[1:]:
            build(row)
