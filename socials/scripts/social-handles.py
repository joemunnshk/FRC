"""Closing contact strip. The account names are visual only."""
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont


def logo(platform):
    # Draw at 4x the output size for antialiased edges.
    icon = Image.new("RGBA", (240, 240))
    draw = ImageDraw.Draw(icon)
    if platform == "x":
        draw.polygon([(186, 8), (220, 8), (145, 94), (233, 232),
                      (164, 232), (110, 150), (38, 232), (4, 232),
                      (95, 129), (12, 8), (83, 8), (131, 75)], fill="white")
        draw.polygon([(52, 29), (72, 29), (194, 212), (175, 212)], fill=(0, 0, 0, 0))
    else:
        # Warm lower-left corner and a violet top on the camera badge.
        stops = [(255, 219, 93), (255, 85, 39), (224, 15, 110), (161, 31, 184), (77, 89, 222)]
        mask = Image.new("L", icon.size)
        ImageDraw.Draw(mask).rounded_rectangle((3, 3, 236, 236), 65, fill=255)
        for y in range(240):
            for x in range(240):
                t = min(3.999, ((x-46)**2+(y-248)**2)**0.5 / 72)
                i = int(t)
                icon.putpixel((x,y), tuple(round(a+(b-a)*(t-i)) for a,b in zip(stops[i],stops[i+1])))
        icon.putalpha(mask)
        draw.rounded_rectangle((31, 31, 208, 208), 51, outline="white", width=16)
        draw.ellipse((74, 74, 165, 165), outline="white", width=16)
        draw.ellipse((157, 58, 179, 80), fill="white")
    return icon.resize((54, 54), Image.Resampling.LANCZOS)


output, twitter, instagram = sys.argv[1:]
fonts = Path(__file__).resolve().parents[1] / "fonts"
strip = Image.new("RGBA", (1080, 170))
draw = ImageDraw.Draw(strip)
font = ImageFont.truetype(fonts / "Inter.ttf", 46)
font.set_variation_by_axes([14, 700])
rows = [("x", twitter), ("instagram", instagram)]
width = max(font.getlength(account) for _, account in rows) + 78
if width > 915:
    raise ValueError("Social handles exceed the closing screen safe area")
x = round((1080-width)/2)
draw.rounded_rectangle((x-28, 3, 1080-x+28, 167), 20, fill="#101012")
for y, (platform, account) in zip([49, 119], rows):
    strip.alpha_composite(logo(platform), (x, y-27))
    draw.text((x+78, y), account, font=font, anchor="lm", fill="#fff8eb")
strip.save(output)
