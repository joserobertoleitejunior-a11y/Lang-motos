import math
V=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
FACES=[[5,4,7,6],[0,1,2,3],[4,0,3,7],[1,5,6,2],[4,5,1,0],[3,2,6,7]]
import re, os
_cubo=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/js/cubo.js'),encoding='utf-8').read()
ROT=re.search(r"FRASES_CUBO\s*=\s*\[(.*?)\]",_cubo,re.S).group(1)
ROT=[x.strip().strip("'").strip('"') for x in ROT.split(',')]   # ex.: 'SAI DA|CAIXA'
def girar(p,ry,rx):
    x,y,z=p; cy,sy=math.cos(ry),math.sin(ry); x1=x*cy+z*sy; z1=-x*sy+z*cy
    cx,sx=math.cos(rx),math.sin(rx); return (x1,y*cx-z1*sx,y*sx+z1*cx)
rotulos=[]
def cubo(cx,cy,t,ry=0.62,rx=0.4,dist=4.2):
    p3=[girar(v,ry,rx) for v in V]
    pts=[(cx+x*(t*dist)/(z+dist), cy+y*(t*dist)/(z+dist)) for x,y,z in p3]
    fs=[]
    for i,f in enumerate(FACES):
        a,b,c=[pts[k] for k in f[:3]]
        giro=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        fs.append((i,f,giro>0,sum(p3[k][2] for k in f)/4))
    ouro='#e4c97e'; out=[]
    out.append(f'<g fill="none" stroke="#c9a84c" stroke-opacity=".28" stroke-width="{t*0.09:.1f}" stroke-linejoin="round" stroke-linecap="round">')
    for a,b in [(0,1),(1,2),(2,3),(3,0),(4,5),(5,6),(6,7),(7,4),(0,4),(1,5),(2,6),(3,7)]:
        out.append(f'<line x1="{pts[a][0]:.1f}" y1="{pts[a][1]:.1f}" x2="{pts[b][0]:.1f}" y2="{pts[b][1]:.1f}"/>')
    out.append('</g>')
    for i,f,front,z in sorted(fs,key=lambda q:-q[3]):
        poly=' '.join('%.1f,%.1f'%pts[k] for k in f)
        if not front:
            out.append(f'<polygon points="{poly}" fill="none" stroke="#c9a84c" stroke-opacity=".35" stroke-width="{t*0.02:.1f}"/>'); continue
        out.append(f'<polygon points="{poly}" fill="#c9a84c" fill-opacity=".10" stroke="{ouro}" stroke-width="{t*0.035:.1f}" stroke-linejoin="round"/>')
        p0,p1,_,p3_=[pts[k] for k in f]
        a=(p1[0]-p0[0])/100; b=(p1[1]-p0[1])/100; c=(p3_[0]-p0[0])/100; d=(p3_[1]-p0[1])/100
        txt=ROT[i]; linhas=txt.split('|')
        larg=max(len(l) for l in linhas)
        lu=((a*a+b*b)**0.5)*100   # comprimento da aresta de cima (ao longo do texto)
        lv=((c*c+d*d)**0.5)*100   # comprimento da aresta lateral
        area=abs(a*d-b*c)*100*100
        w_ef=area/lv              # largura "de verdade" da face (distância entre as arestas laterais)
        h_ef=area/lu              # altura "de verdade" da face (distância entre as arestas de cima e de baixo)
        # a letra tem que caber nas duas direções (faces de lado e de cima são "achatadas", então vale a menor)
        px=min(0.74*w_ef/(0.46*larg), 0.6*h_ef/(0.96*len(linhas)), 0.5*w_ef)
        cxp=p0[0]+0.5*(p1[0]-p0[0])+0.53*(p3_[0]-p0[0]); cyp=p0[1]+0.5*(p1[1]-p0[1])+0.53*(p3_[1]-p0[1])
        ang=math.degrees(math.atan2(b,a))
        rotulos.append(f'<div class="t cond" style="left:{cxp:.0f}px;top:{cyp:.0f}px;font-size:{px:.0f}px;line-height:.95;text-align:center;transform:translate(-50%,-50%) rotate({ang:.1f}deg)">{'<br>'.join(linhas)}</div>')
    return '\n'.join(out)
def svg(w,h,cx,cy,t):
    rotulos.clear()
    corpo=cubo(cx,cy,t)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="position:absolute;left:0;top:0">{corpo}</svg>'+''.join(rotulos)
css="""*{margin:0;padding:0;box-sizing:border-box}body{background:#080808}
.slide{position:relative;overflow:hidden}
.t{position:absolute;white-space:nowrap;line-height:1}
.rot{font-family:"barlow-condensed",sans-serif;font-weight:700;letter-spacing:.32em;text-transform:uppercase;color:#c9a84c}
.it{font-family:"cormorant-garamond",serif;font-style:italic;font-weight:600;color:#f5f0e8}
.cond{font-family:"barlow-condensed",sans-serif;font-weight:800;text-transform:uppercase;color:#e4c97e}
.mono{font-family:"barlow-condensed",sans-serif;font-weight:600;letter-spacing:.14em;color:#bdb6aa}"""
W,H=1640,624
s1=f'<div class="slide" id="capa" data-canvas-width="1640" data-canvas-height="624" style="width:1640px;height:624px;background:radial-gradient(ellipse at 72% 50%,#1b1810 0%,#0c0b09 45%,#070707 100%)">{svg(W,H,W*0.718,H*0.5,H*0.18)}'
s1+=f'<div class="t rot" style="left:{W*0.185:.0f}px;top:{H*0.2:.0f}px;font-size:{H*0.037:.0f}px">Vibe Coding Process</div>'
s1+=f'<div class="t it" style="left:{W*0.18:.0f}px;top:{H*0.27:.0f}px;font-size:{H*0.2:.0f}px">Sai da caixa.</div>'
s1+=f'<div class="t cond" style="left:{W*0.185:.0f}px;top:{H*0.56:.0f}px;font-size:{H*0.088:.0f}px;letter-spacing:.02em">A IA trabalha. Você vende.</div>'
s1+=f'<div class="t mono" style="left:{W*0.186:.0f}px;top:{H*0.76:.0f}px;font-size:{H*0.031:.0f}px">Soluções com IA para o comércio local</div></div>'
s2=f'<div class="slide" id="perfil" data-canvas-width="1000" data-canvas-height="1000" style="width:1000px;height:1000px;background:radial-gradient(circle at 50% 50%,#17140c 0%,#050505 78%)">{svg(1000,1000,500,506,205)}</div>'
W3,H3=1080,1350
s3=f'<div class="slide" id="post" data-canvas-width="1080" data-canvas-height="1350" style="width:1080px;height:1350px;background:radial-gradient(ellipse at 50% 30%,#1b1810 0%,#0c0b09 50%,#070707 100%)">{svg(W3,H3,W3/2,H3*0.3,W3*0.17)}'
s3+='<div class="t rot" style="left:0;width:1080px;text-align:center;top:776px;font-size:34px">Vibe Coding Process</div>'
s3+='<div class="t it" style="left:0;width:1080px;text-align:center;top:837px;font-size:176px">Sai da caixa.</div>'
s3+='<div class="t cond" style="left:0;width:1080px;text-align:center;top:1046px;font-size:76px;letter-spacing:.02em">A IA trabalha. Você vende.</div>'
s3+='<div class="t mono" style="left:0;width:1080px;text-align:center;top:1181px;font-size:28px">Soluções com IA para o comércio local</div>'
s3+='<div class="t rot" style="left:0;width:1080px;text-align:center;top:1249px;font-size:26px">Itapetininga · SP</div></div>'
html=f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="hz:slide-selector" content=".slide"><title>Marca Vibe Coding Process</title><link rel="stylesheet" href="https://use.typekit.net/rco1mrt.css"><style>{css}</style></head><body>{s1}{s2}{s3}</body></html>'
open('marca-vcp.html','w').write(html); print(len(html))
