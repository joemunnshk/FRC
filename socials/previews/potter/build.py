"""Build the three local Potter Short storyboards with Pillow.

Use the FRC socials font directory and the credited Non-Sports PhD scans
(card-2, card-7, pack-front and pack-back JPGs) beside this script.
Run render-short.mjs on each resulting character folder for the MP4.
"""
from pathlib import Path
import json
import sys
from urllib.request import urlopen
from PIL import Image,ImageOps,ImageDraw,ImageFont
out=Path(__file__).resolve().parent
root=out.parents[2]
data=root/'apps/web/src/data'
cards={c['id']:c for c in json.loads((data/'cards.json').read_text())}
details=json.loads((data/'card-details.json').read_text())
src='https://nonsportsphd.com/articles/topps-adventures-of-harry-potter-prototype-cards-1999'
def scan(name):
 return Image.open(root/'apps/web/public/cards'/name).convert('RGB')
def proto(name):
 return Image.open(out/(name+'.jpg')).convert('RGB')
def front(n):
 im=proto('card-'+str(n))
 return im.crop((0,0,492,im.height))
def label(y,text,sz,font='SpaceMono-Bold',color='#ffbd56'):
 while True:
  f=ImageFont.truetype(root/'socials/fonts'/(font+'.ttf'),sz)
  if draw.textlength(text,font=f)<930:break
  sz-=2
 draw.text((540,y),text,font=f,fill=color,anchor='mm')
def put(im,x,y,w,h):
 pic=ImageOps.contain(im,(w,h),Image.Resampling.LANCZOS)
 frame.paste(pic,(x-pic.width//2,y-pic.height//2))
back=scan('mystery-at-hogwarts-2000-back.jpg')
pack=proto('pack-front')
barcode=proto('pack-back')
for slug,lines,beats,booster_line in [
('harry-potter',[
"Harry Potter's|first licensed card|came in Mattel's|board game|in 2000.",
"Topps printed|prototypes in 1999.",
"Their pitch|to Warner Brothers|failed."],
[(0,0,'Mystery at Hogwarts','main'),(0,.63,'Mattel  /  2000',back),(1,0,'Topps  /  1999',front(2)),(2,0,'The licensing pitch',pack),(2,.58,'Topps lost the pitch',[front(2),pack])],
"For booster packs,|we pick|number four,|Dragon's Escape.|It's Harry's|lowest numbered appearance|in the 2001 set.|If you prefer|Harry on his own,|we'd go for|the number eight|holo."),
('hermione-granger',[
"Hermione Granger's|first licensed card|came in Mattel's|Mystery at Hogwarts.",
"That was|in 2000.",
"Spot Norbert|in the crate|on this|1999 Topps prototype.",
"Topps pitched it|to Warner Brothers|but never got|the licence."],
[(0,0,'Hermione Granger','main'),(0,.58,'Mystery at Hogwarts',back),(1,0,'Mattel  /  2000','main'),(2,0,'Topps  /  1999',front(7)),(2,.5,'Prototype #7',front(7).crop((178,350,492,615))),(3,0,'The licensing pitch',pack),(3,.54,'1999   /   2000',[front(7),'main'])],
"For booster packs,|we pick|Dragon's Escape,|number four.|It's Hermione's|lowest numbered appearance|in the 2001 set.|For Hermione alone,|we'd pick|the number nine|holo."),
('ron-weasley',[
"Ron Weasley's|first licensed card|came in Mattel's|Mystery at Hogwarts.",
"That was|in 2000.",
"See the zeros|on this|1999 Topps wrapper?",
"Ron appears|on prototype|number seven.",
"Topps pitched it|but never got|the licence."],
[(0,0,'Ron Weasley','main'),(0,.57,'Mystery at Hogwarts',back),(1,0,'Mattel  /  2000','main'),(2,0,'Topps  /  1999',barcode),(2,.47,'All zeros',barcode.crop((250,455,478,820)).rotate(-90,expand=True)),(3,0,'Prototype #7',front(7)),(4,0,'The licensing pitch',pack)],
"Our booster pick|is number eleven,|Human Chess Game.|It's Ron's|lowest numbered appearance|in the 2001 set.|For Ron alone,|we'd pick|the number seventeen|holo.")]:
 if len(sys.argv)>1 and slug not in sys.argv[1:]: continue
 id=slug+'-2000-mystery-at-hogwarts'
 c=cards[id]; main=scan(c['image']);dest=out/slug;dest.mkdir(exist_ok=True)
 c['imagePath']=str(root/'apps/web/public/cards'/c['image'])
 c['extraImages']=[]
 c['cardUrl']='https://fictionalrookiecards.com/cards/'+id+'/'
 standard=cards[slug+'-2001-wotc']
 tcg=scan(standard['image']).rotate(90,expand=True)
 title=standard['setInfo'].split('‘',1)[1].rsplit('’',1)[0]
 number=standard['setInfo'].split('#')[1].split()[0]
 start=len(lines)
 lines.extend(booster_line.replace('.|','.\n').splitlines())
 lines.append('See more|rookies at|FictionalRookieCards.com')
 artwork=tcg.crop((int(tcg.width*.43),0,tcg.width,tcg.height))
 pick=number.split('/')[0]
 solo={'harry-potter':8,'hermione-granger':9,'ron-weasley':17}[slug]
 credit=''
 if slug=='harry-potter':
  slab=scan('harry-potter-2001-wotc-psa.jpg')
  w,h=slab.size
  holo=slab.crop((int(w*.20),int(h*.29),int(w*.8),int(h*.9))).rotate(-90,expand=True)
 else:
  credit={
   9:'https://i.ebayimg.com/images/g/42kAAOSwi-1kzbdB/s-l1200.jpg',
   17:'https://i.ebayimg.com/images/g/BDYAAeSw1bBpQHkz/s-l1200.webp',
  }[solo]
  photo=out/f'solo-{solo}{Path(credit).suffix}'
  if not photo.exists():
   with urlopen(credit, timeout=15) as response:
    photo.write_bytes(response.read())
  holo=Image.open(photo).convert('RGB')
 beats.extend([(start,0,f'Our booster pick  /  #{pick}',tcg),
               (start,.55,title,artwork),
               (start+1,0,f'Lowest number  /  #{pick}',tcg),
               (start+2,0,f'Solo alternative  /  #{solo}',holo)])
 if slug=='harry-potter':
  beats.append((start+2,.57,'Solo alternative  /  #8',slab))
 beats.append((start+3,0,'2001 booster packs',[tcg,holo]))
 shots=[]
 for i,(n,frac,title,pics) in enumerate(beats):
  frame=Image.new('RGB',(1080,1920),'#101012')
  draw=ImageDraw.Draw(frame)
  label(180,'FICTIONAL ROOKIE CARDS   /   '+c['character'].upper(),34)
  label(310,title,96,'InstrumentSerif-Regular','#fff8eb')
  if not isinstance(pics,list):pics=[pics]
  source='Topps scans via Non-Sports PhD' if ((1 if slug=='harry-potter' else 2)<=n<start) else ''
  for k,p in enumerate(pics):
   if p=='main':p=main
   elif p=='detail':p=ImageOps.fit(main,(890,900),centering=(.5,.48))
   if start<=n<=start+1:put(p,540,865,940,900)
   elif len(pics)==1:put(p,540,900,940,990)
   else:put(p,300+480*k,890,445,770)
  if start<=n<=start+1:
   label(1370,'WIZARDS OF THE COAST   /   #'+number,36)
  if n==start+3 and len(pics)==2:
   for x,caption in [(300,f'#{pick}  OUR PICK'),(780,f'#{solo}  SOLO OPTION')]:
    font=ImageFont.truetype(root/'socials/fonts/SpaceMono-Bold.ttf',34)
    draw.text((x,1140),caption,font=font,anchor='mm',fill='#ffbd56')
  if source:label(1680,source,34)
  file=str(i)+'.png'
  frame.save(dest/file)
  shots.append(dict(file=file,sentence=n,fraction=frac,motion='still'))
 sources=details[id]['sources']+[dict(label='Non-Sports PhD, Topps licensing pitch and scans',url=src)]
 sources+=details[standard['id']]['sources']
 if slug=='harry-potter':
  sources.append(dict(label='Non-Sports PhD, collector preference for #8',url='https://nonsportsphd.com/articles/first-harry-potter-cards-2000-2001'))
 if credit: sources.append(dict(label='eBay, holo photo',url=credit))
 (dest/'brief.json').write_text(json.dumps(dict(card=c,standardCard=standard,sources=sources),indent=2))
 phrases=[phrase for line in lines for phrase in line.split('|')]
 phrases[-1]='Fictional Rookie Cards dot com'
 script=' '.join(line.replace('|',' ') for line in lines)
 (dest/'copy.json').write_text(json.dumps(dict(youtubeShorts=dict(karaoke=True,captionPhrases=phrases,title=lines[0].replace('|',' '),script=script,voice='en-GB-OliverNeural',voiceRate='+4%',shots=shots,description=script+'\n'+c['cardUrl']+'\nBooster pack: https://fictionalrookiecards.com/cards/'+standard['id']+'/'+('\nTopps research and scans via Non-Sports PhD: '+src)+('\nHolo photo via eBay: '+credit if credit else ''))),indent=2))
 print(slug,len(script.split()))
