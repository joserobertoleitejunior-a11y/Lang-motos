"""Monta kit.html (página única com prévias das imagens embutidas) a partir de kit.template.html.

Uso (de qualquer pasta):  python3 marca/kit/montar.py
Precisa do Pillow (pip install pillow). As imagens vêm de marca/*.png (geradas por ferramentas/gerar-marca.mjs).
"""
import base64
import io
import os
import re

from PIL import Image

aqui = os.path.dirname(os.path.abspath(__file__))
marca = os.path.join(aqui, '..')

# marcador no modelo -> (arquivo, largura da prévia, qualidade JPEG)
IMAGENS = {
    'IMG_PERFIL': ('perfil-cubo.png', 420, 76),
    'IMG_PERFIL2': ('perfil-cubo-limpo.png', 420, 76),
    'IMG_POST': ('post-fixado-apresentacao.png', 420, 76),
    'IMG_CAPA': ('capa-facebook.png', 820, 76),
    'D_PROJETOS': ('destaque-projetos.png', 140, 70),
    'D_ARCADE': ('destaque-arcade.png', 140, 70),
    'D_CACABUGS': ('destaque-caca-bugs.png', 140, 70),
    'D_CONTATO': ('destaque-contato.png', 140, 70),
}


def previa(arquivo, largura, qualidade):
    im = Image.open(os.path.join(marca, arquivo)).convert('RGB')
    im = im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=qualidade, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


html = open(os.path.join(aqui, 'kit.template.html'), encoding='utf-8').read()
for chave, (arquivo, largura, qualidade) in IMAGENS.items():
    html = html.replace('{{' + chave + '}}', previa(arquivo, largura, qualidade))
sobrou = re.findall(r'\{\{[A-Z_0-9]+\}\}', html)
assert not sobrou, f'marcadores sem imagem: {sobrou}'
saida = os.path.join(aqui, 'kit.html')
open(saida, 'w', encoding='utf-8').write(html)
print('kit.html:', len(html) // 1024, 'KB')
