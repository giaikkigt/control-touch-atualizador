# Control Touch · Atualizador USB

Site estático para atualizar as telas Control Touch pelo navegador (Chrome/Edge, via Web Serial).
**Só atualiza:** grava o programa a partir de 0x10000 (mais `skins.bin` na GP) e nunca apaga a memória.
Bootloader, tabela de partições e as áreas de ajustes (nvs, otadata, phy) não são tocados.
Se a tabela de partições da tela for diferente da versão escolhida (por exemplo uma tela GP aberta na página Nano), o botão fica bloqueado.

## Estrutura
- `index.html`: escolha da tela
- `atualizar.html?p=<produto>` + `assets/updater.js`: a página de atualização
- `firmware/<produto>/manifest.json` + `firmware/<produto>/<versão>/*.bin`
- `assets/vendor/esptool-js-0.7.1.js`: biblioteca da Espressif (Apache-2.0, licença ao lado)

Produtos: `nano-35` (JC3248W535) e `gp5-35` (JC3248W535 com GP-5). A tela 4,3" (`nano-43`) saiu do site em 06/12/2026; os arquivos dela ficaram em `_material/fora-do-site/`.

## Publicar uma versão nova
1. Compile normalmente (`build_giliar.sh`, `build_giliar43.sh`, `gp5bt_compilar.sh`).
2. Escreva as novidades em um .txt (uma por linha).
3. Rode:
   ```
   python3 -I ferramentas/adicionar_versao.py nano-35 1.3 --notas novidades.txt
   ```
   Isso copia os .bin da pasta de build, calcula SHA-256 e marca a versão como a mais recente.
   Use `--antiga` para incluir uma versão anterior sem torná-la a atual, ou `--merged arquivo.bin` para dividir um merged.bin.
4. Envie a pasta para o GitHub (GitHub Pages serve tudo como está).

## Licenças
O firmware Nano deriva do nano-cortex-controller (MIT) e o GP deriva do TonexOneController (Apache-2.0); mantenha os avisos de licença no repositório publicado.
