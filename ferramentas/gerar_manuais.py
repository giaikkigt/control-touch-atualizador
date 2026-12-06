#!/usr/bin/env python3
"""Gera os manuais em PDF (manuais/*.pdf) a partir de manuais-fonte/*.html, usando o Chrome.

Uso: python3 -I ferramentas/gerar_manuais.py [nano-35 nano-43 gp-35]
Monta tudo numa pasta temporária (o Chrome não lida bem com o nome do HD) e copia os PDFs para manuais/.
"""
import os
import shutil
import subprocess
import sys
import tempfile

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTE = os.path.join(SITE, "manuais-fonte")
SAIDA = os.path.join(SITE, "manuais")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

CON_35 = """<p>Na parte de trás fica uma porta <b>USB-C</b>. Ela serve para as duas coisas:</p>
<ul><li><b>Energia:</b> 5 V de qualquer carregador USB de celular ou da USB do computador.</li>
<li><b>Atualização:</b> ligada no computador, é por ela que você atualiza a tela (capítulo 12).</li></ul>"""
CON_43 = """<p>Use a porta <b>USB-C marcada USB</b>. Ela serve para as duas coisas:</p>
<ul><li><b>Energia:</b> 5 V de qualquer carregador USB de celular ou da USB do computador.</li>
<li><b>Atualização:</b> ligada no computador, é por ela que você atualiza a tela (capítulo 12).</li></ul>"""

MANUAIS = {
    "nano-35": dict(fonte="nano.html", pdf="manual-control-touch-nano-3.5.pdf", subs={
        "TAMANHO": '3,5"', "VERSAO": "1.3", "CLS": "p35", "T": "telas/35",
        "FOTO": "fotos/pedalboard-nano-35.png", "CONEXOES": CON_35,
        "ESPEC": "<tr><td>Tela</td><td>3,5\" sensível ao toque, 480 × 320</td></tr>"
                 "<tr><td>Placa</td><td>Guition JC3248W535 (ESP32-S3, 16 MB)</td></tr>"
                 "<tr><td>Alimentação</td><td>5 V pela USB-C</td></tr>",
    }),
    "nano-43": dict(fonte="nano.html", pdf="manual-control-touch-nano-4.3.pdf", subs={
        "TAMANHO": '4,3"', "VERSAO": "1.3", "CLS": "p43", "T": "telas/43",
        "FOTO": "fotos/banner-logo-telas.png", "CONEXOES": CON_43,
        "ESPEC": "<tr><td>Tela</td><td>4,3\" sensível ao toque, 800 × 480</td></tr>"
                 "<tr><td>Placa</td><td>Waveshare ESP32-S3-Touch-LCD-4.3 (16 MB)</td></tr>"
                 "<tr><td>Alimentação</td><td>5 V pela USB-C marcada USB</td></tr>",
    }),
    "gp-35": dict(fonte="gp.html", pdf="manual-control-touch-gp-3.5.pdf", subs={
        "VERSAO": "1.2", "T": "telas/gp", "FOTO": "fotos/pedalboard-gp5-35.png",
    }),
}


def main():
    alvos = sys.argv[1:] or ["nano-35", "gp-35"]  # nano-43 saiu do site
    os.makedirs(SAIDA, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="manuais-") as tmp:
        shutil.copy(os.path.join(FONTE, "manual.css"), tmp)
        os.makedirs(os.path.join(tmp, "assets"))
        for f in ("logo.png", "logo-gp.png"):
            shutil.copy(os.path.join(SITE, "assets", f), os.path.join(tmp, "assets"))
        shutil.copytree(os.path.join(SITE, "_material", "telas"), os.path.join(tmp, "telas"))
        shutil.copytree(os.path.join(SITE, "_material", "fotos"), os.path.join(tmp, "fotos"))
        for alvo in alvos:
            m = MANUAIS[alvo]
            html = open(os.path.join(FONTE, m["fonte"]), encoding="utf-8").read()
            html = html.replace("../assets/", "assets/")
            for k, v in m["subs"].items():
                html = html.replace("{{%s}}" % k, v)
            if "{{" in html:
                sys.exit("Faltou preencher algo em " + alvo + ": " + html[html.index("{{"):][:40])
            pagina = os.path.join(tmp, alvo + ".html")
            open(pagina, "w", encoding="utf-8").write(html)
            pdf = os.path.join(tmp, m["pdf"])
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                            "--allow-file-access-from-files", "--print-to-pdf=" + pdf, "file://" + pagina],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
            shutil.copy(pdf, os.path.join(SAIDA, m["pdf"]))
            print("ok", m["pdf"], os.path.getsize(pdf) // 1024, "KB")


if __name__ == "__main__":
    main()
