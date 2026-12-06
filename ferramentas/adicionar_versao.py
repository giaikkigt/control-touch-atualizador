#!/usr/bin/env python3
"""Coloca uma versão nova de firmware no site do atualizador.

Uso (rode com python3 -I):
  adicionar_versao.py <produto> <versao> [--data AAAA-MM-DD] [--notas arquivo.txt] [--merged arquivo.bin] [--antiga]

  <produto>   nano-35 | nano-43 | gp5-35
  --notas     arquivo de texto, uma novidade por linha (vai para "Notas da versão")
  --merged    em vez de pegar da pasta de build, divide um merged.bin (bootloader, tabela e app)
  --antiga    adiciona a versão sem torná-la a "atual" (para versões anteriores)

Copia os .bin para firmware/<produto>/<versao>/, calcula o SHA-256 de cada um
e atualiza firmware/<produto>/manifest.json. Não grava nada na placa e não publica nada.
"""
import argparse
import datetime
import hashlib
import json
import os
import shutil
import sys

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME = os.path.expanduser("~")
PROJETO = os.path.dirname(SITE)

PRODUTOS = {
    "nano-35": {
        "build": os.path.join(HOME, "jc3248-build"),
        "partes": [
            ("bootloader.bin", "bootloader/bootloader.bin", 0x0),
            ("partition-table.bin", "partition_table/partition-table.bin", 0x8000),
            ("app.bin", "nano_controller.bin", 0x10000),
        ],
    },
    "nano-43": {
        "build": os.path.join(HOME, "ws43-build"),
        "partes": [
            ("bootloader.bin", "bootloader/bootloader.bin", 0x0),
            ("partition-table.bin", "partition_table/partition-table.bin", 0x8000),
            ("app.bin", "nano_controller.bin", 0x10000),
        ],
    },
    "gp5-35": {
        "build": os.path.join(HOME, "gp5bt-build"),
        "partes": [
            ("bootloader.bin", "bootloader/bootloader.bin", 0x0),
            ("partition-table.bin", "partition_table/partition-table.bin", 0x8000),
            ("ota_data_initial.bin", "ota_data_initial.bin", 0xD000),
            ("app.bin", "TonexController.bin", 0x10000),
            ("skins.bin", os.path.join(PROJETO, "TonexOneController-GP5BT/source/skin_images/16bitswapped/skins.bin"), 0x4F2000),
        ],
    },
}


def sha256(caminho):
    h = hashlib.sha256()
    with open(caminho, "rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def dividir_merged(merged, destino):
    """Divide um merged.bin (ESP-IDF, app em 0x10000) em bootloader, tabela e app."""
    dados = open(merged, "rb").read()
    if dados[0] != 0xE9 or dados[0x8000:0x8002] != b"\xaa\x50":
        sys.exit("O arquivo não parece um merged.bin do ESP-IDF (bootloader em 0x0 e tabela em 0x8000).")
    boot = dados[:0x8000].rstrip(b"\xff")
    tabela = dados[0x8000:0x9000].rstrip(b"\xff")
    app = dados[0x10000:].rstrip(b"\xff")
    if not app or app[0] != 0xE9:
        sys.exit("Não achei o app em 0x10000 dentro do merged.bin.")
    partes = []
    for nome, conteudo, end in (("bootloader.bin", boot, 0x0), ("partition-table.bin", tabela, 0x8000), ("app.bin", app, 0x10000)):
        caminho = os.path.join(destino, nome)
        with open(caminho, "wb") as f:
            f.write(conteudo)
        partes.append((nome, caminho, end))
    return partes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("produto", choices=sorted(PRODUTOS))
    ap.add_argument("versao")
    ap.add_argument("--data", default=datetime.date.today().isoformat())
    ap.add_argument("--notas")
    ap.add_argument("--merged")
    ap.add_argument("--antiga", action="store_true")
    a = ap.parse_args()

    prod = PRODUTOS[a.produto]
    pasta_prod = os.path.join(SITE, "firmware", a.produto)
    destino = os.path.join(pasta_prod, a.versao)
    os.makedirs(destino, exist_ok=True)

    if a.merged:
        copiadas = dividir_merged(a.merged, destino)
    else:
        copiadas = []
        for nome, origem, end in prod["partes"]:
            src = origem if os.path.isabs(origem) else os.path.join(prod["build"], origem)
            if not os.path.isfile(src):
                sys.exit("Faltando: " + src)
            dst = os.path.join(destino, nome)
            shutil.copyfile(src, dst)
            copiadas.append((nome, dst, end))

    partes = []
    for nome, caminho, end in copiadas:
        partes.append({
            "arquivo": a.versao + "/" + nome,
            "endereco": "0x%X" % end,
            "tamanho": os.path.getsize(caminho),
            "sha256": sha256(caminho),
        })

    notas = []
    if a.notas:
        with open(a.notas, encoding="utf-8") as f:
            notas = [l.strip().lstrip("-• ").strip() for l in f if l.strip()]

    man_path = os.path.join(pasta_prod, "manifest.json")
    with open(man_path, encoding="utf-8") as f:
        man = json.load(f)

    versoes = [v for v in man.get("versoes", []) if v["versao"] != a.versao]
    versoes.append({"versao": a.versao, "data": a.data, "notas": notas, "partes": partes})
    versoes.sort(key=lambda v: [int(x) if x.isdigit() else x for x in v["versao"].split(".")], reverse=True)
    man["versoes"] = versoes
    if not a.antiga or not man.get("atual"):
        man["atual"] = a.versao

    with open(man_path, "w", encoding="utf-8") as f:
        json.dump(man, f, ensure_ascii=False, indent=2)
        f.write("\n")

    total = sum(p["tamanho"] for p in partes)
    print("%s %s: %d arquivos, %.1f MB -> %s" % (a.produto, a.versao, len(partes), total / 1e6, destino))
    print("Versão atual do site para %s: %s" % (a.produto, man["atual"]))


if __name__ == "__main__":
    main()
